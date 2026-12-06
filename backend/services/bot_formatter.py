import asyncio
import re

from models.schemas import DetailedRuleFlag, ResponseLanguage, RuleFlag, UnifiedAnalysisResponse
from services.llm_service import llm_service
from services.message_rule_engine import analyze_message_rules
from services.risk_scoring import build_unified_response
from services.url_analyzer import analyze_url
from utils.language_detector import detect_input_language
from utils.text_patterns import URL_CANDIDATE_RE, _normalize_candidate

SINGLE_URL_RE = re.compile(r"^\s*https?://\S+\s*$", re.IGNORECASE)


def build_bot_welcome_text(language: ResponseLanguage = "en") -> str:
    """Return concise onboarding copy for Telegram/WhatsApp bot users."""
    if language == "hi":
        return (
            "AI Scam Shield बॉट सक्रिय है।\n"
            "कोई भी संदिग्ध SMS, WhatsApp संदेश या वेबसाइट लिंक यहां फॉरवर्ड करें — "
            "मैं तुरंत जोखिम स्कोर, खतरे के संकेत और सुरक्षित सलाह भेजूंगा।\n"
            "अंग्रेज़ी जवाब के लिए /en लिखें।"
        )
    return (
        "AI Scam Shield Bot is ready.\n"
        "Forward any suspicious SMS, WhatsApp message, or link here for an instant risk score, "
        "red flags, and safety advice.\n"
        "Tip: Reply /hi for Hindi responses."
    )


async def analyze_forwarded_content(
    raw_text: str,
    forced_language: ResponseLanguage | None = None,
) -> UnifiedAnalysisResponse:
    """Inspect forwarded WhatsApp/Telegram text or URL and return unified verdict."""
    text = raw_text.strip()
    detected_lang = detect_input_language(text)
    target_lang: ResponseLanguage = forced_language or ("hi" if detected_lang == "hi" else "en")

    if SINGLE_URL_RE.match(text):
        url_res = await analyze_url(text)
        ai_assessment = await llm_service.assess(
            channel="url",
            content=url_res.url,
            flags=url_res.triggered_flags,
            raw_score=url_res.raw_score,
            target_language=target_lang,
            detected_language="en",
        )
        return build_unified_response(
            channel="url",
            content=url_res.url,
            flags=url_res.triggered_flags,
            raw_score=url_res.raw_score,
            llm_assessment=ai_assessment,
            url=url_res.url,
            url_hostname=url_res.hostname,
            url_checks=url_res.checks,
            community_report=url_res.community_report,
            detected_language=detected_lang,
            response_language=target_lang,
        )

    msg_res = analyze_message_rules(message=text)
    combined_flags: list[RuleFlag | DetailedRuleFlag] = list(msg_res.triggered_flags)
    seen = {(flag.name, flag.matched_text.lower()) for flag in combined_flags}

    embedded_urls: list[str] = []
    for match in URL_CANDIDATE_RE.finditer(text):
        normalized = _normalize_candidate(match.group(1))
        if normalized not in embedded_urls:
            embedded_urls.append(normalized)
            if len(embedded_urls) >= 3:
                break

    url_results = (
        await asyncio.gather(*(analyze_url(url) for url in embedded_urls))
        if embedded_urls
        else []
    )
    for url_res in url_results:
        for flag in url_res.triggered_flags:
            key = (flag.name, flag.matched_text.lower())
            if key not in seen:
                seen.add(key)
                combined_flags.append(flag)

    raw_score = sum(flag.severity_weight for flag in combined_flags)
    primary_url = max(url_results, key=lambda item: item.raw_score, default=None)

    ai_assessment = await llm_service.assess(
        channel="message",
        content=text,
        flags=combined_flags,
        raw_score=raw_score,
        target_language=target_lang,
        detected_language=detected_lang,
    )
    return build_unified_response(
        channel="message",
        content=text,
        flags=combined_flags,
        raw_score=raw_score,
        llm_assessment=ai_assessment,
        url=primary_url.url if primary_url else None,
        url_hostname=primary_url.hostname if primary_url else None,
        url_checks=primary_url.checks if primary_url else None,
        community_report=primary_url.community_report if primary_url else None,
        detected_language=detected_lang,
        response_language=target_lang,
    )


def format_short_bot_reply(result: UnifiedAnalysisResponse) -> str:
    """Format a compact plain-language verdict and advice message for WhatsApp/Telegram."""
    lang = result.response_language
    score = result.final_risk_score

    if lang == "hi":
        risk_map = {"Safe": "सुरक्षित (Safe)", "Suspicious": "संदिग्ध (Suspicious)", "Dangerous": "खतरनाक (Dangerous)"}
        header = f"AI Scam Shield जांच: {risk_map.get(result.risk_level, result.risk_level)} ({score}/100)"
        type_line = f"श्रेणी: {result.scam_type}"
        lines = [header, type_line, "", result.explanation]

        top_flags = [f"- {flag.reason}" for flag in result.red_flags[:2]]
        if top_flags:
            lines.extend(["", "मुख्य संकेत:", *top_flags])

        top_advice = [f"{idx}. {step}" for idx, step in enumerate(result.recommended_actions[:2], start=1)]
        if top_advice:
            lines.extend(["", "क्या करें:", *top_advice])

        if result.risk_level != "Safe":
            lines.append("\nसहायता: 1930 पर कॉल करें या https://cybercrime.gov.in पर रिपोर्ट करें।")
        return "\n".join(lines)[:1400]

    header = f"AI Scam Shield Verdict: {result.risk_level} ({score}/100)"
    type_line = f"Category: {result.scam_type}"
    lines = [header, type_line, "", result.explanation]

    top_flags = [f"- {flag.reason}" for flag in result.red_flags[:2]]
    if top_flags:
        lines.extend(["", "Key red flags:", *top_flags])

    top_advice = [f"{idx}. {step}" for idx, step in enumerate(result.recommended_actions[:2], start=1)]
    if top_advice:
        lines.extend(["", "What to do:", *top_advice])

    if result.risk_level != "Safe":
        lines.append("\nHelpline: Call 1930 or report at https://cybercrime.gov.in.")
    return "\n".join(lines)[:1400]
