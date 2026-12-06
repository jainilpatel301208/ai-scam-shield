import asyncio
from fastapi import APIRouter, File, Form, UploadFile

from models.schemas import (
    DetailedRuleFlag,
    EmailAnalyzeRequest,
    LLMScamAssessment,
    MessageAnalyzeRequest,
    QrPayloadAnalyzeRequest,
    ResponseLanguage,
    RuleFlag,
    ScamKnowledgeAdvisory,
    ScannedUrlItem,
    UnifiedAnalysisResponse,
    UrlAnalyzeRequest,
)
from services.email_analyzer import analyze_email
from services.image_ocr import extract_text_from_upload
from services.knowledge_base import list_scam_knowledge
from services.llm_service import llm_service
from services.message_rule_engine import analyze_message_rules
from services.qr_analyzer import analyze_qr_payload, decode_qr_from_upload
from services.risk_scoring import build_unified_response
from services.url_analyzer import analyze_url
from services.voice_analyzer import analyze_voice_recording
from utils.language_detector import detect_input_language
from utils.text_patterns import URL_CANDIDATE_RE, _normalize_candidate

router = APIRouter(prefix="/api/analyze", tags=["Analyze"])
MAX_SCREENSHOT_URLS = 5


@router.post("/message", response_model=UnifiedAnalysisResponse)
async def analyze_message(payload: MessageAnalyzeRequest) -> UnifiedAnalysisResponse:
    """Analyze an SMS/chat message (EN/HI/Hinglish) and return a unified 0-100 risk assessment."""
    rule_result = analyze_message_rules(message=payload.message, sender=payload.sender)
    combined = f"Sender: {payload.sender}\n{payload.message}" if payload.sender else payload.message
    detected_lang = detect_input_language(payload.message)
    ai_assessment = await llm_service.assess(
        channel="message",
        content=combined,
        flags=rule_result.triggered_flags,
        raw_score=rule_result.raw_score,
        target_language=payload.language,
        detected_language=detected_lang,
    )
    return build_unified_response(
        channel="message",
        content=combined,
        flags=rule_result.triggered_flags,
        raw_score=rule_result.raw_score,
        llm_assessment=ai_assessment,
        detected_language=detected_lang,
        response_language=payload.language,
    )


@router.post("/url", response_model=UnifiedAnalysisResponse)
async def analyze_website_url(payload: UrlAnalyzeRequest) -> UnifiedAnalysisResponse:
    """Inspect a URL and return a unified 0-100 risk assessment."""
    url_result = await analyze_url(payload.url)
    ai_assessment = await llm_service.assess(
        channel="url",
        content=url_result.url,
        flags=url_result.triggered_flags,
        raw_score=url_result.raw_score,
        target_language=payload.language,
        detected_language="en",
    )
    return build_unified_response(
        channel="url",
        content=url_result.url,
        flags=url_result.triggered_flags,
        raw_score=url_result.raw_score,
        llm_assessment=ai_assessment,
        url=url_result.url,
        url_hostname=url_result.hostname,
        url_checks=url_result.checks,
        community_report=url_result.community_report,
        detected_language="en",
        response_language=payload.language,
    )


@router.post("/email", response_model=UnifiedAnalysisResponse)
async def analyze_email_message(payload: EmailAnalyzeRequest) -> UnifiedAnalysisResponse:
    """Parse raw email/headers and return a unified 0-100 risk assessment."""
    email_result = analyze_email(payload)
    summary_text = (
        payload.raw_email
        or f"From: {payload.sender or ''}\nSubject: {payload.subject or ''}\n\n{payload.body or ''}"
    )
    detected_lang = detect_input_language(summary_text)
    ai_assessment = await llm_service.assess(
        channel="email",
        content=summary_text,
        flags=email_result.triggered_flags,
        raw_score=email_result.raw_score,
        target_language=payload.language,
        detected_language=detected_lang,
    )
    return build_unified_response(
        channel="email",
        content=summary_text,
        flags=email_result.triggered_flags,
        raw_score=email_result.raw_score,
        llm_assessment=ai_assessment,
        parsed_email=email_result.parsed_email,
        detected_language=detected_lang,
        response_language=payload.language,
    )


def _extract_unique_urls(text: str) -> list[str]:
    """Extract normalized unique URLs from OCR text up to MAX_SCREENSHOT_URLS."""
    urls: list[str] = []
    seen: set[str] = set()
    for match in URL_CANDIDATE_RE.finditer(text):
        normalized = _normalize_candidate(match.group(1))
        key = normalized.lower()
        if key not in seen:
            seen.add(key)
            urls.append(normalized)
            if len(urls) >= MAX_SCREENSHOT_URLS:
                break
    return urls


@router.post("/image", response_model=UnifiedAnalysisResponse)
async def analyze_screenshot_image(
    file: UploadFile = File(...),
    language: ResponseLanguage = Form(default="en"),
) -> UnifiedAnalysisResponse:
    """Run OCR (eng+hin+mar) on an uploaded image, scan text + URLs, and delete image immediately."""
    ocr_result = await extract_text_from_upload(file)
    extracted_text = ocr_result.text.strip()

    if not extracted_text:
        empty_explanation = (
            "अपलोड किए गए स्क्रीनशॉट में कोई पठनीय टेक्स्ट या लिंक नहीं मिला। यदि छवि में स्टाइलिश टेक्स्ट है, तो संदेश या लिंक सीधे पेस्ट करके जांचें।"
            if language == "hi"
            else (
                "No readable text or website links were detected in the uploaded screenshot. "
                "If the image contains stylized text, try pasting the message or URL directly."
            )
        )
        empty_actions = (
            [
                "संदेश या लिंक को सीधे Message या URL टैब में पेस्ट करके गहन जांच करें।",
                "अनजान स्क्रीनशॉट के आधार पर कभी भी ओटीपी, पिन या भुगतान विवरण साझा न करें।",
            ]
            if language == "hi"
            else [
                "If this screenshot shows a chat or website, paste the text or link directly into the Message or URL tab for deeper inspection.",
                "Never share OTPs, PINs, or payment details based on unsolicited screenshots.",
            ]
        )
        empty_assessment = LLMScamAssessment(
            scam_type="safe",
            confidence=75,
            explanation=empty_explanation,
            red_flags=[],
            recommended_actions=empty_actions,
            provider="ocr-empty",
            used_fallback=True,
        )
        return build_unified_response(
            channel="screenshot",
            content="",
            flags=[],
            raw_score=0,
            llm_assessment=empty_assessment,
            ocr_text="",
            ocr_engine=ocr_result.engine,
            extracted_urls=[],
            scanned_urls=[],
            detected_language="en",
            response_language=language,
        )

    detected_lang = detect_input_language(extracted_text)
    msg_result = analyze_message_rules(message=extracted_text)
    extracted_urls = _extract_unique_urls(extracted_text)
    url_results = (
        await asyncio.gather(*(analyze_url(url) for url in extracted_urls))
        if extracted_urls
        else []
    )

    combined_flags: list[RuleFlag | DetailedRuleFlag] = list(msg_result.triggered_flags)
    seen_flag_keys = {(f.name, f.matched_text.lower()) for f in combined_flags}

    scanned_url_items: list[ScannedUrlItem] = []
    for url_res in url_results:
        scanned_url_items.append(
            ScannedUrlItem(
                url=url_res.url,
                hostname=url_res.hostname,
                raw_score=url_res.raw_score,
                flag_names=[f.name for f in url_res.triggered_flags],
                checks=url_res.checks,
            )
        )
        for u_flag in url_res.triggered_flags:
            key = (u_flag.name, u_flag.matched_text.lower())
            if key not in seen_flag_keys:
                seen_flag_keys.add(key)
                combined_flags.append(u_flag)

    combined_raw_score = sum(flag.severity_weight for flag in combined_flags)

    ai_assessment = await llm_service.assess(
        channel="screenshot",
        content=extracted_text,
        flags=combined_flags,
        raw_score=combined_raw_score,
        target_language=language,
        detected_language=detected_lang,
    )

    primary_url_res = max(url_results, key=lambda r: r.raw_score, default=None)

    return build_unified_response(
        channel="screenshot",
        content=extracted_text,
        flags=combined_flags,
        raw_score=combined_raw_score,
        llm_assessment=ai_assessment,
        url=primary_url_res.url if primary_url_res else None,
        url_hostname=primary_url_res.hostname if primary_url_res else None,
        url_checks=primary_url_res.checks if primary_url_res else None,
        ocr_text=extracted_text,
        ocr_engine=ocr_result.engine,
        extracted_urls=extracted_urls,
        scanned_urls=scanned_url_items,
        detected_language=detected_lang,
        response_language=language,
    )


@router.post("/qr", response_model=UnifiedAnalysisResponse)
async def analyze_qr_image(
    file: UploadFile = File(...),
    expecting_to_receive: bool = Form(default=False),
    language: ResponseLanguage = Form(default="en"),
) -> UnifiedAnalysisResponse:
    """Decode a QR image, delete the file, and analyze UPI, URL, or plain-text payload."""
    decoded = await decode_qr_from_upload(file)
    return await analyze_qr_payload(
        payload=decoded,
        source="image_upload",
        expecting_to_receive=expecting_to_receive,
        language=language,
    )


@router.post("/qr/payload", response_model=UnifiedAnalysisResponse)
async def analyze_qr_decoded_payload(payload: QrPayloadAnalyzeRequest) -> UnifiedAnalysisResponse:
    """Analyze a QR payload decoded client-side (e.g. via live webcam)."""
    return await analyze_qr_payload(
        payload=payload.payload,
        source="webcam",
        expecting_to_receive=payload.expecting_to_receive,
        language=payload.language,
    )


@router.post("/voice", response_model=UnifiedAnalysisResponse)
async def analyze_voice_call(
    file: UploadFile = File(...),
    language_hint: str = Form(default="auto"),
    language: ResponseLanguage = Form(default="en"),
) -> UnifiedAnalysisResponse:
    """Transcribe an audio recording/voice note and detect call social-engineering patterns."""
    return await analyze_voice_recording(
        file=file,
        language_hint=language_hint,
        response_language=language,
    )


@router.get("/knowledge-base", response_model=list[ScamKnowledgeAdvisory])
async def get_scam_knowledge_base(language: ResponseLanguage = "en") -> list[ScamKnowledgeAdvisory]:
    """Return all India-specific scam guides from the knowledge base."""
    return list_scam_knowledge(language=language)
