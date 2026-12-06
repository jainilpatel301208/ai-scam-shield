import asyncio
from pathlib import Path
import re
from typing import Literal
from urllib.parse import parse_qs, urlparse

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps
import zxingcpp

from models.schemas import (
    DetailedRuleFlag,
    QrDetailsSummary,
    ResponseLanguage,
    RuleFlag,
    ScannedUrlItem,
    UnifiedAnalysisResponse,
    UpiDetailsSummary,
)
from services.llm_service import llm_service
from services.message_rule_engine import analyze_message_rules
from services.risk_scoring import build_unified_response
from services.url_analyzer import analyze_url
from utils.image_upload import temporary_validated_image
from utils.language_detector import detect_input_language
from utils.text_patterns import URL_CANDIDATE_RE, _normalize_candidate

QrPayloadType = Literal["upi_payment", "url", "plain_text"]

UPI_RECEIVE_LURE_RE = re.compile(
    r"\b(receive|refund|cashback|prize|lottery|reward|claim|winning|credited|olx|bonus|gift)\b",
    re.IGNORECASE,
)

UPI_SUSPICIOUS_PAYEE_RE = re.compile(
    r"\b(kyc|refund|customs|support|helpline|sbi|hdfc|icici|paytm|lottery|police|army|olx|govt|tax)\b",
    re.IGNORECASE,
)


def _decode_qr_sync(file_path: Path) -> str:
    """Decode QR code text from an image file using zxing-cpp."""
    with Image.open(file_path) as img:
        normalized = ImageOps.exif_transpose(img)
        results = zxingcpp.read_barcodes(normalized)
        if not results:
            gray = normalized.convert("L")
            results = zxingcpp.read_barcodes(gray)

    for barcode in results:
        text = (barcode.text or "").strip()
        if text:
            return text

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=(
            "No readable QR code was found in the uploaded image. "
            "Try a clearer, uncropped image or use the Screenshot tab for text."
        ),
    )


async def decode_qr_from_upload(file: UploadFile) -> str:
    """Validate uploaded QR image, decode its payload, and delete the image immediately."""
    async with temporary_validated_image(file) as (temp_path, _raw, _suffix):
        return await asyncio.to_thread(_decode_qr_sync, temp_path)


def classify_qr_payload(payload: str) -> QrPayloadType:
    """Classify decoded QR payload into upi_payment, url, or plain_text."""
    stripped = payload.strip()
    lowered = stripped.lower()

    if lowered.startswith("upi://"):
        return "upi_payment"

    if re.match(r"^(?:https?|hxxps?|javascript|data|vbscript|file):", lowered):
        return "url"

    if URL_CANDIDATE_RE.fullmatch(stripped):
        return "url"

    return "plain_text"


async def _analyze_upi_qr(
    payload: str,
    expecting_to_receive: bool,
) -> tuple[UpiDetailsSummary, list[DetailedRuleFlag], ScannedUrlItem | None]:
    """Inspect a UPI QR payload for collect requests, receive lures, and outgoing debit traps."""
    parsed = urlparse(payload.strip())
    action = (parsed.netloc or parsed.path.lstrip("/") or "pay").lower()
    qs = parse_qs(parsed.query, keep_blank_values=True)

    def _first(key: str) -> str | None:
        vals = qs.get(key)
        if not vals:
            return None
        val = vals[0].strip()
        return val or None

    payee_vpa = _first("pa")
    payee_name = _first("pn")
    amount = _first("am")
    currency = _first("cu") or "INR"
    note = _first("tn")
    mode = (_first("mode") or "").lower()
    txn_type = (_first("type") or "").lower()
    mc = _first("mc")
    ref_url = _first("url")

    is_collect = action == "collect" or mode == "collect" or txn_type == "collect"
    upi_summary = UpiDetailsSummary(
        action=action,
        payee_vpa=payee_vpa,
        payee_name=payee_name,
        amount=amount,
        currency=currency,
        note=note,
        is_collect_request=is_collect,
    )

    flags: list[DetailedRuleFlag] = []
    payee_label = payee_vpa or payee_name or "an unknown recipient"

    if is_collect:
        flags.append(
            DetailedRuleFlag(
                name="upi_collect_request",
                matched_text=f"upi://{action}" if action == "collect" else f"mode={mode or txn_type}",
                severity="critical",
                severity_weight=34,
                short_reason=(
                    f"This QR triggers a UPI 'collect' request for {payee_label} that pulls money "
                    "out of your bank account—never approve or enter your UPI PIN to receive money."
                ),
            )
        )
    else:
        amount_phrase = f" of {currency} {amount}" if amount else ""
        flags.append(
            DetailedRuleFlag(
                name="upi_pay_debit_warning",
                matched_text=f"upi://{action}?pa={payee_vpa or 'unknown'}" + (f"&am={amount}" if amount else ""),
                severity="high" if (amount or expecting_to_receive) else "medium",
                severity_weight=26 if (amount or expecting_to_receive) else 18,
                short_reason=(
                    f"This QR starts an outgoing UPI payment{amount_phrase} to '{payee_label}'. "
                    "Scanning a UPI QR only sends money OUT—never enter your UPI PIN if you expect to receive money."
                ),
            )
        )

    combined_text = " ".join(filter(None, [payee_vpa, payee_name, note]))
    if expecting_to_receive or UPI_RECEIVE_LURE_RE.search(combined_text):
        flags.append(
            DetailedRuleFlag(
                name="upi_receive_lure",
                matched_text=note or payee_name or "Expecting to receive money",
                severity="critical",
                severity_weight=32,
                short_reason=(
                    "Claims or expects an incoming payment, refund, or prize—scanning a UPI QR and "
                    "entering your PIN always deducts money from your account."
                ),
            )
        )

    if UPI_SUSPICIOUS_PAYEE_RE.search(combined_text) and not mc:
        flags.append(
            DetailedRuleFlag(
                name="authority_impersonation",
                matched_text=payee_name or payee_vpa or combined_text,
                severity="high",
                severity_weight=20,
                short_reason=(
                    "Payee name or UPI ID uses bank, refund, or support keywords without a verified merchant code."
                ),
            )
        )

    scanned_ref: ScannedUrlItem | None = None
    if ref_url:
        ref_result = await analyze_url(ref_url)
        scanned_ref = ScannedUrlItem(
            url=ref_result.url,
            hostname=ref_result.hostname,
            raw_score=ref_result.raw_score,
            flag_names=[f.name for f in ref_result.triggered_flags],
            checks=ref_result.checks,
        )
        flags.extend(ref_result.triggered_flags)

    return upi_summary, flags, scanned_ref


async def analyze_qr_payload(
    payload: str,
    source: Literal["image_upload", "webcam"] = "image_upload",
    expecting_to_receive: bool = False,
    language: ResponseLanguage = "en",
) -> UnifiedAnalysisResponse:
    """Analyze a decoded QR payload (UPI payment, URL, or plain text) into a unified result."""
    clean_payload = payload.strip()
    payload_type = classify_qr_payload(clean_payload)
    detected_lang = detect_input_language(clean_payload)

    if payload_type == "upi_payment":
        upi_summary, flags, scanned_ref = await _analyze_upi_qr(
            clean_payload,
            expecting_to_receive=expecting_to_receive,
        )
        raw_score = sum(flag.severity_weight for flag in flags)
        llm_assessment = await llm_service.assess(
            channel="qr",
            content=clean_payload,
            flags=flags,
            raw_score=raw_score,
            target_language=language,
            detected_language=detected_lang,
        )
        return build_unified_response(
            channel="qr",
            content=clean_payload,
            flags=flags,
            raw_score=raw_score,
            llm_assessment=llm_assessment,
            url=scanned_ref.url if scanned_ref else None,
            url_hostname=scanned_ref.hostname if scanned_ref else None,
            url_checks=scanned_ref.checks if scanned_ref else None,
            extracted_urls=[scanned_ref.url] if scanned_ref else [],
            scanned_urls=[scanned_ref] if scanned_ref else [],
            qr_details=QrDetailsSummary(
                decoded_payload=clean_payload,
                payload_type="upi_payment",
                source=source,
                upi=upi_summary,
            ),
            detected_language=detected_lang,
            response_language=language,
        )

    if payload_type == "url":
        url_result = await analyze_url(clean_payload)
        llm_assessment = await llm_service.assess(
            channel="qr",
            content=url_result.url,
            flags=url_result.triggered_flags,
            raw_score=url_result.raw_score,
            target_language=language,
            detected_language="en",
        )
        return build_unified_response(
            channel="qr",
            content=url_result.url,
            flags=url_result.triggered_flags,
            raw_score=url_result.raw_score,
            llm_assessment=llm_assessment,
            url=url_result.url,
            url_hostname=url_result.hostname,
            url_checks=url_result.checks,
            community_report=url_result.community_report,
            extracted_urls=[url_result.url],
            scanned_urls=[
                ScannedUrlItem(
                    url=url_result.url,
                    hostname=url_result.hostname,
                    raw_score=url_result.raw_score,
                    flag_names=[f.name for f in url_result.triggered_flags],
                    checks=url_result.checks,
                )
            ],
            qr_details=QrDetailsSummary(
                decoded_payload=clean_payload,
                payload_type="url",
                source=source,
            ),
            detected_language="en",
            response_language=language,
        )

    # Plain-text QR payload: run message analyzer + scan any embedded URLs
    msg_result = analyze_message_rules(message=clean_payload)
    embedded_urls: list[str] = []
    seen_urls: set[str] = set()
    for match in URL_CANDIDATE_RE.finditer(clean_payload):
        normalized = _normalize_candidate(match.group(1))
        if normalized.lower() not in seen_urls:
            seen_urls.add(normalized.lower())
            embedded_urls.append(normalized)
            if len(embedded_urls) >= 5:
                break

    url_results = (
        await asyncio.gather(*(analyze_url(url) for url in embedded_urls))
        if embedded_urls
        else []
    )

    combined_flags: list[RuleFlag | DetailedRuleFlag] = list(msg_result.triggered_flags)
    seen_flag_keys = {(f.name, f.matched_text.lower()) for f in combined_flags}
    scanned_items: list[ScannedUrlItem] = []

    for url_res in url_results:
        scanned_items.append(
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
    llm_assessment = await llm_service.assess(
        channel="qr",
        content=clean_payload,
        flags=combined_flags,
        raw_score=combined_raw_score,
        target_language=language,
        detected_language=detected_lang,
    )
    primary_url = max(url_results, key=lambda r: r.raw_score, default=None)

    return build_unified_response(
        channel="qr",
        content=clean_payload,
        flags=combined_flags,
        raw_score=combined_raw_score,
        llm_assessment=llm_assessment,
        url=primary_url.url if primary_url else None,
        url_hostname=primary_url.hostname if primary_url else None,
        url_checks=primary_url.checks if primary_url else None,
        extracted_urls=embedded_urls,
        scanned_urls=scanned_items,
        qr_details=QrDetailsSummary(
            decoded_payload=clean_payload,
            payload_type="plain_text",
            source=source,
        ),
        detected_language=detected_lang,
        response_language=language,
    )
