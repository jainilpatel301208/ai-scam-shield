import asyncio
import base64
from dataclasses import dataclass
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
import httpx
from PIL import Image, ImageOps
import pytesseract

from config import settings
from utils.image_upload import MAX_IMAGE_BYTES, temporary_validated_image

TARGET_OCR_LANGUAGES = ("eng", "hin", "mar")


@dataclass(frozen=True)
class OcrExtractionResult:
    """Result returned by image OCR extraction."""

    text: str
    engine: str


def _resolve_ocr_languages() -> str:
    """Return available Tesseract language packs from English, Hindi, and Marathi."""
    try:
        installed = set(pytesseract.get_languages(config=""))
    except Exception:
        return "eng+hin+mar"

    selected = [lang for lang in TARGET_OCR_LANGUAGES if lang in installed]
    if selected:
        return "+".join(selected)
    return "eng"


def _run_tesseract_on_file(file_path: Path) -> OcrExtractionResult:
    """Open, lightly preprocess, and extract text from an image file using Tesseract."""
    with Image.open(file_path) as img:
        normalized = ImageOps.exif_transpose(img).convert("L")
        lang_spec = _resolve_ocr_languages()
        extracted = pytesseract.image_to_string(normalized, lang=lang_spec)

    return OcrExtractionResult(
        text=" ".join(extracted.split()) if not extracted.strip() else extracted.strip(),
        engine=f"tesseract ({lang_spec})",
    )


async def _fallback_gemini_ocr(file_bytes: bytes, mime_type: str) -> OcrExtractionResult:
    """Fallback multimodal OCR via Gemini when Tesseract binary is unavailable locally."""
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
    encoded = base64.b64encode(file_bytes).decode("ascii")
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Transcribe all visible text (English, Hindi, Marathi, URLs, phone numbers) "
                            "verbatim from this screenshot. Output ONLY the extracted text with no commentary. "
                            "If there is no readable text, return an empty string."
                        )
                    },
                    {"inlineData": {"mimeType": mime_type, "data": encoded}},
                ],
            }
        ],
        "generationConfig": {"temperature": 0.0},
    }
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": settings.gemini_api_key,
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.post(endpoint, headers=headers, json=payload)
    if resp.status_code >= 400:
        raise RuntimeError(f"Gemini OCR HTTP {resp.status_code}")
    data = resp.json()
    candidates = data.get("candidates") or []
    parts = candidates[0].get("content", {}).get("parts") or [] if candidates else []
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    return OcrExtractionResult(text=text, engine="gemini-vision-ocr")


async def extract_text_from_upload(file: UploadFile) -> OcrExtractionResult:
    """Validate an uploaded image, run OCR via temp file, and delete the file afterward."""
    async with temporary_validated_image(file) as (temp_path, raw_bytes, suffix):
        try:
            return await asyncio.to_thread(_run_tesseract_on_file, temp_path)
        except pytesseract.TesseractNotFoundError as exc:
            if settings.gemini_api_key.strip():
                try:
                    mime = "image/jpeg" if suffix in {".jpg", ".jpeg"} else f"image/{suffix.lstrip('.')}"
                    return await _fallback_gemini_ocr(raw_bytes, mime)
                except Exception:
                    pass
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Tesseract OCR is not installed on the server. "
                    "Install Tesseract with eng, hin, and mar language packs "
                    "(e.g. 'brew install tesseract tesseract-lang')."
                ),
            ) from exc
