from dataclasses import dataclass
import re
from typing import Sequence

from config import settings
from models.schemas import (
    AnalyzeChannel,
    ChannelMetadata,
    CommunityBlocklistEntry,
    DetailedRuleFlag,
    DetectedLanguage,
    LLMScamAssessment,
    ParsedEmailSummary,
    QrDetailsSummary,
    ResponseLanguage,
    RiskLevel,
    RuleEngineBreakdown,
    RuleFlag,
    ScannedUrlItem,
    ScoreBreakdown,
    SeverityLevel,
    UnifiedAnalysisResponse,
    UnifiedFlagItem,
    UrlChecksSummary,
    VoiceDetailsSummary,
)
from services.knowledge_base import match_scam_knowledge
from utils.text_patterns import URL_CANDIDATE_RE
from utils.url_security import (
    ALL_TRUSTED_OFFICIAL_DOMAINS,
    INDIAN_BRANDS,
    TRUSTED_GLOBAL_DOMAINS,
    is_trusted_official_domain,
)

CRITICAL_EXPLOIT_FLAG_NAMES = frozenset({
    "otp_pin_cvv_request",
    "double_extension_attachment",
    "mismatched_link_text",
    "brand_lookalike",
    "redirect_brand_lookalike",
    "community_blocklist_match",
    "ip_based_url",
    "at_symbol_trick",
    "punycode_homograph",
    "auth_header_failure",
    "unsafe_or_invalid_url",
    "unsafe_redirect_target",
    "upi_collect_request",
    "upi_receive_lure",
    "upi_pay_debit_warning",
    "remote_access_app_request",
    "stay_on_call_pressure",
    "secrecy_demand",
    "threat_of_arrest",
})

BANK_ALERT_SIGNAL_RE = re.compile(
    r"\b(debited|credited|a/c|acct|card ending|available balance|avl bal|upi txn|txn id|otp not required)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ScoringConfig:
    """Configurable weights and false-positive thresholds for unified scoring."""

    rule_weight: float = settings.rule_score_weight
    llm_weight: float = settings.llm_confidence_weight
    rule_saturation: int = settings.rule_score_saturation
    trusted_domain_discount: float = settings.trusted_domain_discount
    benign_alert_score_cap: int = settings.benign_alert_score_cap
    benign_alert_cap: int = settings.benign_alert_score_cap


def _severity_from_weight(weight: int) -> SeverityLevel:
    if weight >= 30:
        return "critical"
    if weight >= 22:
        return "high"
    if weight >= 14:
        return "medium"
    return "low"


def _normalize_flags(flags: Sequence[RuleFlag | DetailedRuleFlag]) -> list[UnifiedFlagItem]:
    """Normalize RuleFlag and DetailedRuleFlag objects into UnifiedFlagItem."""
    items: list[UnifiedFlagItem] = []
    for flag in flags:
        severity: SeverityLevel = (
            flag.severity
            if isinstance(flag, DetailedRuleFlag)
            else _severity_from_weight(flag.severity_weight)
        )
        items.append(
            UnifiedFlagItem(
                name=flag.name,
                matched_text=flag.matched_text,
                severity=severity,
                severity_weight=flag.severity_weight,
                short_reason=flag.short_reason,
            )
        )
    return items


def _map_risk_level(score: int) -> RiskLevel:
    if score <= 30:
        return "Safe"
    if score <= 69:
        return "Suspicious"
    return "Dangerous"


def _apply_false_positive_reductions(
    score: float,
    channel: AnalyzeChannel,
    content: str,
    flag_names: set[str],
    raw_score: int,
    llm_assessment: LLMScamAssessment,
    config: ScoringConfig,
    url_hostname: str | None = None,
    url_checks: UrlChecksSummary | None = None,
    parsed_email: ParsedEmailSummary | None = None,
) -> tuple[float, list[str]]:
    """Apply conservative discounts to reduce false positives on benign alerts and trusted sites."""
    adjustments: list[str] = []

    if flag_names & CRITICAL_EXPLOIT_FLAG_NAMES:
        return score, adjustments

    # 1. Trusted official domain & verified authentication
    if channel == "url" and is_trusted_official_domain(url_hostname):
        ssl_ok = url_checks is None or url_checks.ssl.status in {"valid", "skipped"}
        if ssl_ok and "cross_domain_redirect" not in flag_names:
            score = min(score * (1.0 - config.trusted_domain_discount), 22.0)
            adjustments.append("trusted_official_domain")

    if channel == "email" and parsed_email is not None:
        all_auth_pass = (
            parsed_email.spf_result == "pass"
            and parsed_email.dkim_result == "pass"
            and parsed_email.dmarc_result == "pass"
        )
        sender_trusted = is_trusted_official_domain(parsed_email.sender_domain)
        no_spoof_flags = not (flag_names & {"display_name_domain_mismatch", "reply_to_mismatch"})
        if (sender_trusted or all_auth_pass) and no_spoof_flags:
            score = score * (1.0 - config.trusted_domain_discount)
            adjustments.append("verified_email_domain_or_auth")

    # 2. Genuine transactional bank/service alert with no links, OTP, threats, or money demands
    has_no_links = (
        "suspicious_link" not in flag_names
        and not URL_CANDIDATE_RE.search(content)
    )
    lacks_coercive_signals = not (
        flag_names
        & {
            "otp_pin_cvv_request",
            "kyc_update_lure",
            "money_or_gift_card_request",
            "threat_account_or_legal",
            "prize_lottery_cashback",
        }
    )
    if channel in {"message", "email"} and has_no_links and lacks_coercive_signals:
        if "authority_impersonation" in flag_names or BANK_ALERT_SIGNAL_RE.search(content):
            score = min(score, float(config.benign_alert_cap))
            adjustments.append("genuine_alert_without_links_or_otp")

    # 3. Weak rule signal paired with high-confidence LLM "safe" verdict
    if raw_score <= 15 and llm_assessment.scam_type == "safe" and llm_assessment.confidence >= 75:
        score = score * 0.6
        adjustments.append("llm_safe_consensus")

    return score, adjustments


def build_unified_response(
    channel: AnalyzeChannel,
    content: str,
    flags: Sequence[RuleFlag | DetailedRuleFlag],
    raw_score: int,
    llm_assessment: LLMScamAssessment,
    config: ScoringConfig | None = None,
    url: str | None = None,
    url_hostname: str | None = None,
    url_checks: UrlChecksSummary | None = None,
    parsed_email: ParsedEmailSummary | None = None,
    ocr_text: str | None = None,
    ocr_engine: str | None = None,
    extracted_urls: list[str] | None = None,
    scanned_urls: list[ScannedUrlItem] | None = None,
    qr_details: QrDetailsSummary | None = None,
    voice_details: VoiceDetailsSummary | None = None,
    community_report: CommunityBlocklistEntry | None = None,
    detected_language: DetectedLanguage = "en",
    response_language: ResponseLanguage = "en",
) -> UnifiedAnalysisResponse:
    """Combine rule-engine score and LLM confidence into one unified 0-100 risk response."""
    cfg = config or ScoringConfig()

    total_weight = cfg.rule_weight + cfg.llm_weight
    if total_weight <= 0:
        w_rule, w_llm = 0.55, 0.45
    else:
        w_rule = round(cfg.rule_weight / total_weight, 4)
        w_llm = round(cfg.llm_weight / total_weight, 4)

    normalized_rule = round(
        min(100.0, (raw_score / max(1, cfg.rule_saturation)) * 100.0),
        2,
    )

    # When LLM predicts "safe" with high confidence, its risk contribution is low (100 - confidence).
    effective_llm_risk = float(
        100 - llm_assessment.confidence
        if llm_assessment.scam_type == "safe"
        else llm_assessment.confidence
    )

    blended_score = round((w_rule * normalized_rule) + (w_llm * effective_llm_risk), 2)

    normalized_flags = _normalize_flags(flags)
    flag_names = {flag.name for flag in normalized_flags}

    adjusted_score, fp_adjustments = _apply_false_positive_reductions(
        score=blended_score,
        channel=channel,
        content=content,
        flag_names=flag_names,
        raw_score=raw_score,
        llm_assessment=llm_assessment,
        config=cfg,
        url_hostname=url_hostname,
        url_checks=url_checks,
        parsed_email=parsed_email,
    )

    final_score = int(max(0, min(100, round(adjusted_score))))
    risk_level = _map_risk_level(final_score)

    scam_type = llm_assessment.scam_type
    explanation = llm_assessment.explanation
    if (
        "genuine_alert_without_links_or_otp" in fp_adjustments
        and risk_level == "Safe"
        and llm_assessment.used_fallback
    ):
        scam_type = "safe"
        explanation = (
            "यह एक सामान्य सूचना संदेश प्रतीत होता है जिसमें कोई लिंक, ओटीपी या पैसे की मांग नहीं है। संदेह होने पर अपने बैंक की आधिकारिक ऐप में जांच करें।"
            if response_language == "hi"
            else (
                "This appears to be a standard informational alert with no links, OTP requests, "
                "or demands for money. Always verify directly inside your official bank app if unsure."
            )
        )

    details: ChannelMetadata | None = None
    if any(
        item is not None
        for item in (
            url,
            url_hostname,
            url_checks,
            parsed_email,
            ocr_text,
            ocr_engine,
            extracted_urls,
            scanned_urls,
            qr_details,
            voice_details,
            community_report,
        )
    ):
        details = ChannelMetadata(
            url=url,
            hostname=url_hostname,
            url_checks=url_checks,
            parsed_email=parsed_email,
            ocr_text=ocr_text,
            ocr_engine=ocr_engine,
            extracted_urls=extracted_urls or [],
            scanned_urls=scanned_urls or [],
            qr_details=qr_details,
            voice_details=voice_details,
            community_report=community_report,
        )

    related_scams = match_scam_knowledge(
        content=content,
        scam_type=scam_type,
        flags=normalized_flags,
        risk_level=risk_level,
        language=response_language,
        limit=2,
    )

    return UnifiedAnalysisResponse(
        channel=channel,
        final_risk_score=final_score,
        risk_level=risk_level,
        scam_type=scam_type,
        confidence=llm_assessment.confidence,
        explanation=explanation,
        red_flags=llm_assessment.red_flags,
        recommended_actions=llm_assessment.recommended_actions,
        rule_engine=RuleEngineBreakdown(
            raw_score=raw_score,
            normalized_score=normalized_rule,
            triggered_flags=normalized_flags,
        ),
        score_breakdown=ScoreBreakdown(
            rule_weight=w_rule,
            llm_weight=w_llm,
            effective_llm_risk=effective_llm_risk,
            blended_score=blended_score,
            false_positive_adjustments=fp_adjustments,
            final_risk_score=final_score,
        ),
        ai_provider=llm_assessment.provider,
        used_fallback=llm_assessment.used_fallback,
        detected_language=detected_language,
        response_language=response_language,
        related_scams=related_scams,
        details=details,
    )
