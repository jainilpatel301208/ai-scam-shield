from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from utils.security import sanitize_untrusted_text


ScamType = Literal[
    "phishing",
    "fake offer",
    "fraudulent website",
    "social engineering",
    "KYC fraud",
    "job scam",
    "lottery",
    "safe",
]

RiskLevel = Literal["Safe", "Suspicious", "Dangerous"]
SeverityLevel = Literal["low", "medium", "high", "critical"]
AnalyzeChannel = Literal["message", "url", "email", "screenshot", "qr", "voice"]
DetectedLanguage = Literal["en", "hi", "hinglish", "mr"]
ResponseLanguage = Literal["en", "hi"]


class RedFlagSnippet(BaseModel):
    """Single risk evidence item referencing an exact quoted snippet from the input."""

    model_config = ConfigDict(extra="forbid")

    snippet: str = Field(..., min_length=1, max_length=500)
    reason: str = Field(..., min_length=1, max_length=400)


class LLMOutputPayload(BaseModel):
    """Strict JSON contract required from the LLM provider."""

    model_config = ConfigDict(extra="forbid")

    scam_type: ScamType
    confidence: int = Field(..., ge=0, le=100)
    explanation: str = Field(..., min_length=1, max_length=1500)
    red_flags: list[RedFlagSnippet] = Field(default_factory=list)
    recommended_actions: list[str] = Field(..., min_length=1, max_length=6)


class LLMScamAssessment(LLMOutputPayload):
    """Validated LLM assessment enriched with provider and fallback metadata."""

    provider: str = Field(default="fallback")
    used_fallback: bool = Field(default=False)


class MessageAnalyzeRequest(BaseModel):
    """Request payload for rule-based scam message analysis."""

    message: str = Field(
        ...,
        min_length=1,
        max_length=10000,
        description="SMS, chat, or direct message content to analyze.",
    )
    sender: str | None = Field(
        default=None,
        max_length=320,
        description="Optional sender phone number, handle, or display name.",
    )
    language: ResponseLanguage = Field(
        default="en",
        description="Preferred output language for explanations and guidance ('en' or 'hi').",
    )

    @field_validator("message")
    @classmethod
    def validate_non_blank_message(cls, value: str) -> str:
        cleaned = sanitize_untrusted_text(value)
        if not cleaned:
            raise ValueError("Message cannot be blank.")
        return cleaned

    @field_validator("sender")
    @classmethod
    def sanitize_optional_sender(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = sanitize_untrusted_text(value, max_length=320)
        return cleaned or None


class RuleFlag(BaseModel):
    """A single rule match produced by the rule-based scam engine."""

    name: str = Field(..., description="Rule identifier.")
    matched_text: str = Field(..., description="Matched text snippet from the input.")
    severity_weight: int = Field(..., ge=0, description="Numeric weight contributed to the raw score.")
    short_reason: str = Field(..., description="Plain-language explanation for why the match looks risky.")


class MessageAnalyzeResponse(BaseModel):
    """Internal response model produced by the message rule engine."""

    triggered_flags: list[RuleFlag]
    raw_score: int = Field(..., ge=0)


class DetailedRuleFlag(BaseModel):
    """Rule match with explicit severity level, numeric weight, and explanation."""

    name: str
    matched_text: str
    severity: SeverityLevel
    severity_weight: int = Field(..., ge=0)
    short_reason: str


UrlRuleFlag = DetailedRuleFlag
EmailRuleFlag = DetailedRuleFlag


class UrlAnalyzeRequest(BaseModel):
    """Request payload for safe URL & domain reputation inspection."""

    url: str = Field(
        ...,
        min_length=1,
        max_length=2048,
        description="Website URL or link to inspect.",
    )
    language: ResponseLanguage = Field(default="en")

    @field_validator("url")
    @classmethod
    def validate_non_blank_url(cls, value: str) -> str:
        cleaned = sanitize_untrusted_text(value, max_length=2048)
        if not cleaned:
            raise ValueError("URL cannot be blank.")
        return cleaned


class WhoisCheckSummary(BaseModel):
    """Metadata for domain age lookup via WHOIS/RDAP."""

    status: Literal["ok", "skipped", "timeout", "error"]
    domain_age_days: int | None = None
    created_at: str | None = None
    detail: str | None = None


class SslCheckSummary(BaseModel):
    """Metadata for TLS/SSL certificate handshake inspection."""

    status: Literal["valid", "invalid", "not_https", "skipped", "timeout", "error"]
    issuer: str | None = None
    expires_at: str | None = None
    detail: str | None = None


class RedirectCheckSummary(BaseModel):
    """Metadata for safe HEAD-only redirect chain inspection."""

    status: Literal["ok", "blocked_unsafe_target", "timeout", "error"]
    hops: int = 0
    chain: list[str] = Field(default_factory=list)
    detail: str | None = None


class UrlChecksSummary(BaseModel):
    """Combined network inspection summaries for WHOIS, SSL, and redirects."""

    whois: WhoisCheckSummary
    ssl: SslCheckSummary
    redirects: RedirectCheckSummary


class AnonymizedScamReport(BaseModel):
    """Single anonymized scam report storing strictly type, domain, and date."""

    id: str
    scam_type: str
    domain: str
    reported_date: str


class CommunityBlocklistEntry(BaseModel):
    """Aggregated community blocklist entry for one reported scam domain."""

    domain: str
    report_count: int = Field(..., ge=1)
    scam_types: list[str] = Field(default_factory=list)
    first_reported_date: str
    last_reported_date: str


class ScamReportCreateRequest(BaseModel):
    """Request payload for submitting an anonymized community scam report."""

    scam_type: str = Field(..., min_length=2, max_length=60)
    domain: str = Field(..., min_length=3, max_length=2048)

    @field_validator("scam_type", "domain")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("This field cannot be blank.")
        return stripped


class SubmitScamReportResponse(BaseModel):
    """Response after recording an anonymized report into the community blocklist."""

    report: AnonymizedScamReport
    blocklist_entry: CommunityBlocklistEntry


class CommunityReportsFeedResponse(BaseModel):
    """Combined community blocklist summary and recent anonymized reports."""

    total_reports: int = Field(..., ge=0)
    blocked_domains: int = Field(..., ge=0)
    blocklist: list[CommunityBlocklistEntry] = Field(default_factory=list)
    recent_reports: list[AnonymizedScamReport] = Field(default_factory=list)


class UrlAnalyzeResponse(BaseModel):
    """Internal response model produced by the URL analyzer."""

    url: str
    hostname: str | None = None
    triggered_flags: list[DetailedRuleFlag]
    raw_score: int = Field(..., ge=0)
    checks: UrlChecksSummary
    community_report: CommunityBlocklistEntry | None = None


class EmailAnalyzeRequest(BaseModel):
    """Request payload accepting pasted raw email text/headers or structured fields."""

    raw_email: str | None = Field(
        default=None,
        max_length=100000,
        description="Pasted raw email including headers and/or body.",
    )
    sender: str | None = Field(default=None, max_length=500)
    reply_to: str | None = Field(default=None, max_length=500)
    subject: str | None = Field(default=None, max_length=1000)
    body: str | None = Field(default=None, max_length=100000)
    language: ResponseLanguage = Field(default="en")

    @model_validator(mode="after")
    def ensure_some_content(self) -> "EmailAnalyzeRequest":
        for field_name in ("raw_email", "sender", "reply_to", "subject", "body"):
            val = getattr(self, field_name)
            if val is not None:
                setattr(self, field_name, sanitize_untrusted_text(val) or None)
        fields = (self.raw_email, self.sender, self.reply_to, self.subject, self.body)
        if not any(fields):
            raise ValueError("Provide raw_email or at least one email field (sender, subject, or body).")
        return self


class ParsedEmailSummary(BaseModel):
    """Extracted metadata from parsed email headers and body."""

    sender_display_name: str | None = None
    sender_address: str | None = None
    sender_domain: str | None = None
    reply_to_address: str | None = None
    reply_to_domain: str | None = None
    subject: str | None = None
    spf_result: str | None = None
    dkim_result: str | None = None
    dmarc_result: str | None = None
    attachments: list[str] = Field(default_factory=list)


class EmailAnalyzeResponse(BaseModel):
    """Internal response model produced by the email analyzer."""

    parsed_email: ParsedEmailSummary
    triggered_flags: list[DetailedRuleFlag]
    raw_score: int = Field(..., ge=0)


class UnifiedFlagItem(BaseModel):
    """Normalized rule flag item exposed inside the unified response."""

    name: str
    matched_text: str
    severity: SeverityLevel
    severity_weight: int = Field(..., ge=0)
    short_reason: str


class RuleEngineBreakdown(BaseModel):
    """Rule-engine contribution summary."""

    raw_score: int = Field(..., ge=0)
    normalized_score: float = Field(..., ge=0.0, le=100.0)
    triggered_flags: list[UnifiedFlagItem] = Field(default_factory=list)


class ScoreBreakdown(BaseModel):
    """Transparent breakdown of weighted score calculation and false-positive controls."""

    rule_weight: float = Field(..., ge=0.0, le=1.0)
    llm_weight: float = Field(..., ge=0.0, le=1.0)
    effective_llm_risk: float = Field(..., ge=0.0, le=100.0)
    blended_score: float = Field(..., ge=0.0, le=100.0)
    false_positive_adjustments: list[str] = Field(default_factory=list)
    final_risk_score: int = Field(..., ge=0, le=100)


class ScannedUrlItem(BaseModel):
    """Summary of an individual URL extracted and scanned from a screenshot."""

    url: str
    hostname: str | None = None
    raw_score: int = 0
    flag_names: list[str] = Field(default_factory=list)
    checks: UrlChecksSummary | None = None


class QrPayloadAnalyzeRequest(BaseModel):
    """Request payload for QR string decoded client-side (e.g. via webcam)."""

    payload: str = Field(..., min_length=1, max_length=4096)
    expecting_to_receive: bool = Field(
        default=False,
        description="Whether the user expects to receive money from this QR code.",
    )
    language: ResponseLanguage = Field(default="en")

    @field_validator("payload")
    @classmethod
    def validate_non_blank_payload(cls, value: str) -> str:
        cleaned = sanitize_untrusted_text(value, max_length=4096)
        if not cleaned:
            raise ValueError("QR payload cannot be blank.")
        return cleaned


class UpiDetailsSummary(BaseModel):
    """Parsed UPI QR parameters for transparency in the UI."""

    action: str | None = None
    payee_vpa: str | None = None
    payee_name: str | None = None
    amount: str | None = None
    currency: str | None = None
    note: str | None = None
    is_collect_request: bool = False


class QrDetailsSummary(BaseModel):
    """Decoded QR payload metadata and classification."""

    decoded_payload: str
    payload_type: Literal["upi_payment", "url", "plain_text"]
    source: Literal["image_upload", "webcam"] = "image_upload"
    upi: UpiDetailsSummary | None = None


class VoiceDetailsSummary(BaseModel):
    """Transcription metadata for an uploaded voice recording or call note."""

    transcript: str
    transcription_engine: str
    language_hint: str = "auto"


class ChannelMetadata(BaseModel):
    """Optional channel-specific inspection metadata."""

    url: str | None = None
    hostname: str | None = None
    url_checks: UrlChecksSummary | None = None
    parsed_email: ParsedEmailSummary | None = None
    ocr_text: str | None = None
    ocr_engine: str | None = None
    extracted_urls: list[str] = Field(default_factory=list)
    scanned_urls: list[ScannedUrlItem] = Field(default_factory=list)
    qr_details: QrDetailsSummary | None = None
    voice_details: VoiceDetailsSummary | None = None
    community_report: CommunityBlocklistEntry | None = None


class ScamKnowledgeAdvisory(BaseModel):
    """Matched India-specific scam pattern advisory from the knowledge base."""

    id: str
    name: str
    how_it_works: str
    warning_signs: list[str] = Field(default_factory=list)
    what_to_do: list[str] = Field(default_factory=list)


class UnifiedAnalysisResponse(BaseModel):
    """Single unified response object returned by all Scam Shield analyzers."""

    channel: AnalyzeChannel
    final_risk_score: int = Field(..., ge=0, le=100)
    risk_level: RiskLevel
    scam_type: ScamType
    confidence: int = Field(..., ge=0, le=100)
    explanation: str
    red_flags: list[RedFlagSnippet] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    rule_engine: RuleEngineBreakdown
    score_breakdown: ScoreBreakdown
    ai_provider: str
    used_fallback: bool
    detected_language: DetectedLanguage = "en"
    response_language: ResponseLanguage = "en"
    related_scams: list[ScamKnowledgeAdvisory] = Field(default_factory=list)
    details: ChannelMetadata | None = None
