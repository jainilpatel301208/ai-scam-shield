import asyncio
import base64
from dataclasses import dataclass
from pathlib import Path
import re
import shutil
import tempfile

from fastapi import HTTPException, UploadFile, status
import httpx

from config import settings
from models.schemas import (
    DetailedRuleFlag,
    ResponseLanguage,
    RuleFlag,
    UnifiedAnalysisResponse,
    VoiceDetailsSummary,
)
from services.llm_service import llm_service
from services.message_rule_engine import analyze_message_rules
from services.risk_scoring import build_unified_response
from utils.language_detector import DetectedLanguage, detect_input_language

MAX_AUDIO_BYTES = 25 * 1024 * 1024  # 25 MB Whisper standard limit

ALLOWED_AUDIO_EXTENSIONS = frozenset({
    ".mp3",
    ".wav",
    ".m4a",
    ".ogg",
    ".opus",
    ".webm",
    ".aac",
    ".flac",
    ".mp4",
})

MIME_BY_EXTENSION = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".mp4": "audio/mp4",
    ".ogg": "audio/ogg",
    ".opus": "audio/ogg",
    ".webm": "audio/webm",
    ".aac": "audio/aac",
    ".flac": "audio/flac",
}

ALLOWED_AUDIO_MIME_PREFIXES = ("audio/", "video/webm", "video/mp4", "application/ogg")

# Marathi-specific words in Devanagari to distinguish Marathi from Hindi when present
MARATHI_MARKERS_RE = re.compile(
    r"(?:तुमचा|तुमचे|तुमची|माझे|बोलतोय|बोलत\s+आहे|करायचं|सांगू\s+नका|ठेवू\s+नका|पोलीस|अटक|सायबर\s+सेल|खाते\s+बंद)"
)


@dataclass(frozen=True)
class VoiceTranscriptResult:
    """Result returned by Whisper/audio transcription."""

    transcript: str
    engine: str


@dataclass(frozen=True)
class VoicePatternRule:
    """Social-engineering rule definition for call transcripts."""

    name: str
    severity: str
    severity_weight: int
    short_reason: str
    patterns: tuple[re.Pattern[str], ...]


VOICE_SOCIAL_ENGINEERING_RULES: tuple[VoicePatternRule, ...] = (
    VoicePatternRule(
        name="fake_authority",
        severity="high",
        severity_weight=22,
        short_reason="Caller claims to represent police, CBI, TRAI, customs, or a bank fraud desk.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"cbi|ncb|narcotics|ed\b|enforcement directorate|trai|cyber\s*crime|cyber\s*cell|"
                r"crime branch|mumbai police|delhi police|police station|police officer|"
                r"customs department|income tax officer|reserve bank|rbi\s+(?:officer|department)|"
                r"magistrate|supreme court|high court|bank\s+(?:manager|fraud\s+department)|"
                r"fedex\s+(?:security|officer)|aadhaar\s+(?:department|officer)"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:सीबीआई|नारकोटिक्स|साइबर\s*(?:क्राइम|सेल)|पुलिस\s*(?:अधिकारी|थाना)|कस्टम\s*विभाग|रिजर्व\s*बैंक|पोलीस|सायबर\s*सेल)"
            ),
        ),
    ),
    VoicePatternRule(
        name="threat_of_arrest",
        severity="critical",
        severity_weight=30,
        short_reason="Threatens digital arrest, an arrest warrant, FIR, or immediate police custody.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"digital\s+arrest|house\s+arrest|arrest\s+warrant|non[- ]bailable\s+warrant|"
                r"under\s+arrest|going\s+to\s+arrest|police\s+custody|will\s+be\s+arrested|"
                r"fir\s+(?:has\s+been\s+)?(?:filed|registered)|money\s+laundering|"
                r"freeze\s+(?:all\s+)?(?:your\s+)?(?:bank\s+)?accounts?|girftari|warrant\s+jari"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:डिजिटल\s+अरेस्ट|गिरफ्तारी|अटक\s*वारंट|अटक|वारंट\s+जारी|एफआईआर|जेल\s+हो\s+सकती|खाते\s+फ्रीज|गुन्हा\s+दाखल)"
            ),
        ),
    ),
    VoicePatternRule(
        name="stay_on_call_pressure",
        severity="high",
        severity_weight=24,
        short_reason="Pressures you to stay on the call/video or keep your camera on without hanging up.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"stay\s+on\s+(?:the\s+)?(?:call|line|video)|do\s+not\s+(?:disconnect|hang\s+up|cut\s+the\s+call|leave\s+the\s+call)|"
                r"don't\s+(?:disconnect|hang\s+up|cut\s+the\s+call)|keep\s+(?:your\s+)?(?:camera|video)\s+on|"
                r"line\s+par\s+raho|call\s+mat\s+(?:katna|kaatna)|phone\s+mat\s+rakhna|video\s+on\s+rakho"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:कॉल\s+मत\s+काटना|फोन\s+(?:मत\s+रखना|बंद\s+मत\s+करना)|लाइन\s+पर\s+रहो|कैमरा\s+चालू\s+रखो|कॉलवर\s+राहा|फोन\s+ठेवू\s+नका)"
            ),
        ),
    ),
    VoicePatternRule(
        name="remote_access_app_request",
        severity="critical",
        severity_weight=32,
        short_reason="Asks you to install AnyDesk, TeamViewer, or share screen access to your device.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"anydesk|team\s*viewer|quicksupport|rustdesk|ultraviewer|ammyy|"
                r"screen\s*shar(?:e|ing)|share\s+your\s+screen|remote\s+(?:access|desktop|support)\s+app|"
                r"9[- ]digit\s+(?:code|id)|anydesk\s+(?:code|id|number)"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(r"(?:एनीडेस्क|टीमव्यूअर|स्क्रीन\s+शेयर|रिमोट\s+एक्सेस)"),
        ),
    ),
    VoicePatternRule(
        name="secrecy_demand",
        severity="high",
        severity_weight=26,
        short_reason="Demands secrecy and tells you not to inform family, friends, or bank staff.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"(?:do\s+not|don't|never)\s+(?:tell|inform|talk\s+to|call)\s+(?:anyone|anybody|your\s+family|family|friends|anyone\s+at\s+home)|"
                r"keep\s+(?:this|it)\s+(?:secret|confidential)|secret\s+investigation|"
                r"national\s+security|lock\s+(?:your|the)\s+door|go\s+to\s+a\s+(?:quiet|private|separate)\s+room|"
                r"kisi\s+ko\s+mat\s+batana|ghar\s+walon\s+ko\s+mat\s+batana"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:किसी\s+को\s+मत\s+बताना|घर\s+वालों\s+को\s+मत\s+बताना|गुप्त\s+जांच|कोणालाही\s+सांगू\s+नका|घरात\s+कोणाला\s+सांगू\s+नका)"
            ),
        ),
    ),
)


def _detect_voice_language(text: str, language_hint: str) -> DetectedLanguage:
    if language_hint == "mr":
        return "mr"
    if MARATHI_MARKERS_RE.search(text):
        return "mr"
    return detect_input_language(text)


async def _transcribe_openai_whisper(
    file_path: Path,
    filename: str,
    mime_type: str,
    language_hint: str,
) -> VoiceTranscriptResult:
    """Transcribe audio via OpenAI Whisper API (supports English, Hindi, and Marathi)."""
    data_fields: dict[str, str] = {"model": "whisper-1"}
    if language_hint in {"en", "hi", "mr"}:
        data_fields["language"] = language_hint

    async with httpx.AsyncClient(timeout=30.0) as client:
        with file_path.open("rb") as audio_handle:
            files = {"file": (filename, audio_handle, mime_type)}
            resp = await client.post(
                "https://api.openai.com/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                data=data_fields,
                files=files,
            )

    if resp.status_code >= 400:
        raise RuntimeError(f"OpenAI Whisper HTTP {resp.status_code}")
    payload = resp.json()
    return VoiceTranscriptResult(
        transcript=(payload.get("text") or "").strip(),
        engine="whisper-1 (openai)",
    )


async def _transcribe_local_whisper_cli(
    file_path: Path,
    language_hint: str,
) -> VoiceTranscriptResult:
    """Transcribe using local whisper CLI if installed on PATH."""
    whisper_bin = shutil.which("whisper")
    if not whisper_bin:
        raise FileNotFoundError("whisper CLI not installed")

    with tempfile.TemporaryDirectory() as out_dir:
        cmd = [
            whisper_bin,
            str(file_path),
            "--model",
            "small",
            "--output_format",
            "txt",
            "--output_dir",
            out_dir,
        ]
        if language_hint in {"en", "hi", "mr"}:
            lang_name = {"en": "English", "hi": "Hindi", "mr": "Marathi"}[language_hint]
            cmd.extend(["--language", lang_name])

        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            await asyncio.wait_for(proc.communicate(), timeout=60.0)
        except asyncio.TimeoutError as exc:
            proc.kill()
            raise TimeoutError("Local Whisper transcription timed out") from exc

        if proc.returncode != 0:
            raise RuntimeError(f"Local whisper exited with {proc.returncode}")

        txt_file = Path(out_dir) / f"{file_path.stem}.txt"
        transcript = txt_file.read_text(encoding="utf-8", errors="ignore").strip() if txt_file.exists() else ""
        return VoiceTranscriptResult(transcript=transcript, engine="whisper (local)")


async def _transcribe_gemini_audio(
    file_bytes: bytes,
    mime_type: str,
) -> VoiceTranscriptResult:
    """Fallback audio transcription via Gemini multimodal audio understanding."""
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
    encoded = base64.b64encode(file_bytes).decode("ascii")
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Transcribe this phone call or voice note verbatim in its spoken language "
                            "(English, Hindi, Marathi, or Hinglish). Output ONLY the transcript text with no commentary."
                        )
                    },
                    {"inlineData": {"mimeType": mime_type, "data": encoded}},
                ],
            }
        ],
        "generationConfig": {"temperature": 0.0},
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(
            endpoint,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": settings.gemini_api_key,
            },
            json=payload,
        )

    if resp.status_code >= 400:
        raise RuntimeError(f"Gemini audio HTTP {resp.status_code}")

    data = resp.json()
    candidates = data.get("candidates") or []
    parts = candidates[0].get("content", {}).get("parts") or [] if candidates else []
    transcript = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    return VoiceTranscriptResult(transcript=transcript, engine="gemini-audio")


async def transcribe_uploaded_audio(
    file: UploadFile,
    language_hint: str = "auto",
) -> VoiceTranscriptResult:
    """Validate uploaded audio, transcribe via Whisper/fallback, and delete temp file immediately."""
    content_type = (file.content_type or "").lower().strip()
    ext = Path(file.filename or "").suffix.lower()

    if ext and ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported audio format. Upload MP3, WAV, M4A, OGG, WEBM, AAC, or FLAC.",
        )

    if content_type and not any(content_type.startswith(p) for p in ALLOWED_AUDIO_MIME_PREFIXES):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported audio MIME type. Upload a valid voice note or call recording.",
        )

    raw_bytes = await file.read(MAX_AUDIO_BYTES + 1)
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded audio file is empty.",
        )

    if len(raw_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Audio file exceeds the 25 MB size limit.",
        )

    suffix = ext if ext in ALLOWED_AUDIO_EXTENSIONS else ".mp3"
    mime_type = content_type if content_type.startswith("audio/") else MIME_BY_EXTENSION.get(suffix, "audio/mpeg")
    filename = file.filename or f"voice_note{suffix}"
    temp_path: Path | None = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw_bytes)
            temp_path = Path(tmp.name)

        if settings.openai_api_key.strip():
            try:
                return await _transcribe_openai_whisper(temp_path, filename, mime_type, language_hint)
            except Exception:
                pass

        if shutil.which("whisper"):
            try:
                return await _transcribe_local_whisper_cli(temp_path, language_hint)
            except Exception:
                pass

        if settings.gemini_api_key.strip():
            try:
                return await _transcribe_gemini_audio(raw_bytes, mime_type)
            except Exception:
                pass

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Whisper transcription is not available on this server. "
                "Configure OPENAI_API_KEY (Whisper API) or install the local 'whisper' CLI."
            ),
        )
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


def evaluate_voice_social_engineering(transcript: str) -> list[DetailedRuleFlag]:
    """Detect call-specific social-engineering patterns in a transcribed recording."""
    flags: list[DetailedRuleFlag] = []

    for rule in VOICE_SOCIAL_ENGINEERING_RULES:
        seen_lower: set[str] = set()
        matches: list[str] = []
        for pattern in rule.patterns:
            for match in pattern.finditer(transcript):
                snippet = " ".join(match.group(0).split())
                if snippet.lower() not in seen_lower:
                    seen_lower.add(snippet.lower())
                    matches.append(snippet)

        if matches:
            flags.append(
                DetailedRuleFlag(
                    name=rule.name,
                    matched_text=", ".join(matches),
                    severity=rule.severity,  # type: ignore[arg-type]
                    severity_weight=rule.severity_weight,
                    short_reason=rule.short_reason,
                )
            )

    return flags


async def analyze_voice_recording(
    file: UploadFile,
    language_hint: str = "auto",
    response_language: ResponseLanguage = "en",
) -> UnifiedAnalysisResponse:
    """Transcribe an uploaded call recording and analyze social-engineering + message patterns."""
    transcription = await transcribe_uploaded_audio(file, language_hint=language_hint)
    transcript = transcription.transcript.strip()

    if not transcript:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No spoken words could be transcribed from the uploaded audio recording.",
        )

    detected_lang = _detect_voice_language(transcript, language_hint)
    voice_flags = evaluate_voice_social_engineering(transcript)
    msg_result = analyze_message_rules(message=transcript)

    combined_flags: list[RuleFlag | DetailedRuleFlag] = list(voice_flags)
    seen_names = {f.name for f in combined_flags}
    for m_flag in msg_result.triggered_flags:
        if m_flag.name not in seen_names:
            seen_names.add(m_flag.name)
            combined_flags.append(m_flag)

    combined_raw_score = sum(f.severity_weight for f in combined_flags)

    ai_assessment = await llm_service.assess(
        channel="voice",
        content=transcript,
        flags=combined_flags,
        raw_score=combined_raw_score,
        target_language=response_language,
        detected_language=detected_lang,
    )

    return build_unified_response(
        channel="voice",
        content=transcript,
        flags=combined_flags,
        raw_score=combined_raw_score,
        llm_assessment=ai_assessment,
        detected_language=detected_lang,
        response_language=response_language,
        voice_details=VoiceDetailsSummary(
            transcript=transcript,
            transcription_engine=transcription.engine,
            language_hint=language_hint,
        ),
    )
