import re
from urllib.parse import urlparse

from models.schemas import (
    DetailedRuleFlag,
    EmailAnalyzeRequest,
    EmailAnalyzeResponse,
    ParsedEmailSummary,
)
from utils.email_parser import (
    ParsedEmailData,
    extract_anchor_and_markdown_links,
    find_double_extension_attachments,
    parse_raw_or_structured_email,
)
from utils.url_security import INDIAN_BRANDS, extract_registrable_domain

FREE_WEBMAIL_DOMAINS = frozenset({
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "yahoo.co.in",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "aol.com",
    "icloud.com",
    "proton.me",
    "protonmail.com",
    "rediffmail.com",
    "mail.com",
})

GLOBAL_BRAND_DOMAINS: dict[str, frozenset[str]] = {
    "paypal": frozenset({"paypal.com"}),
    "microsoft": frozenset({"microsoft.com", "office.com", "live.com"}),
    "apple": frozenset({"apple.com", "icloud.com"}),
    "google": frozenset({"google.com", "accounts.google.com"}),
    "netflix": frozenset({"netflix.com"}),
    "dhl": frozenset({"dhl.com"}),
    "fedex": frozenset({"fedex.com"}),
    "ups": frozenset({"ups.com"}),
    "usps": frozenset({"usps.com"}),
    "irs": frozenset({"irs.gov"}),
    "hmrc": frozenset({"gov.uk"}),
}

OFFICIAL_ROLE_WORDS_RE = re.compile(
    r"\b(support|security|billing|fraud|verification|verify|official|admin|helpdesk|bank|customs|tax)\b",
    re.IGNORECASE,
)

EMBEDDED_EMAIL_RE = re.compile(r"([a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,}))", re.IGNORECASE)

URGENT_SUBJECT_RE = re.compile(
    r"\b(?:"
    r"urgent(?:ly)?|action required|immediate(?:ly)?|act now|final notice|final warning|"
    r"last chance|expires?\s+(?:today|soon|in\s+\d+)|within\s+\d+\s+(?:hours?|hrs?|minutes?)|"
    r"account\s+(?:suspended|blocked|locked|closed|restricted)|"
    r"unusual\s+sign[- ]?in|unauthorized|security alert|verify\s+(?:your\s+)?(?:account|identity|now)|"
    r"overdue|payment failed"
    r")\b",
    re.IGNORECASE,
)

GENERIC_GREETING_RE = re.compile(
    r"(?im)^(?:\s*)(dear\s+(?:valued\s+)?(?:customer|user|member|client|account\s+holder|sir\s*/?\s*madam|beneficiary)|"
    r"hello\s+(?:valued\s+)?(?:customer|user|member)|"
    r"attention\s+(?:customer|user|account\s+holder))\b"
)

VISIBLE_URL_RE = re.compile(
    r"^(?:https?://)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#].*)?$",
    re.IGNORECASE,
)

AUTH_FAILURE_STATUSES = frozenset({"fail", "softfail", "permerror", "temperror"})


def _check_display_name_mismatch(parsed: ParsedEmailData) -> DetailedRuleFlag | None:
    """Detect display names impersonating brands, other emails, or official roles on mismatched domains."""
    name = parsed.sender_display_name
    sender_domain = parsed.sender_domain
    if not name or not sender_domain:
        return None

    sender_reg = extract_registrable_domain(sender_domain)

    # 1. Spoofed email address hidden inside display name
    embedded_match = EMBEDDED_EMAIL_RE.search(name)
    if embedded_match:
        embedded_domain = embedded_match.group(2).lower()
        if extract_registrable_domain(embedded_domain) != sender_reg:
            return DetailedRuleFlag(
                name="display_name_domain_mismatch",
                matched_text=f'"{name}" <{parsed.sender_address}>',
                severity="high",
                severity_weight=26,
                short_reason=f"Display name shows '{embedded_domain}', but the actual sender domain is '{sender_domain}'.",
            )

    name_lower = name.lower()

    # 2. Brand impersonation in display name vs sender domain
    for brand in INDIAN_BRANDS:
        if any(
            (re.search(rf"\b{re.escape(tok)}\b", name_lower) if len(tok) <= 3 else tok in name_lower)
            for tok in brand.tokens
        ):
            is_official = any(
                sender_domain == off or sender_domain.endswith(f".{off}")
                for off in brand.official_domains
            )
            if not is_official:
                return DetailedRuleFlag(
                    name="display_name_domain_mismatch",
                    matched_text=f'"{name}" <{parsed.sender_address}>',
                    severity="high",
                    severity_weight=26,
                    short_reason=f"Display name claims to be {brand.display_name}, but sender domain '{sender_domain}' is unofficial.",
                )

    for brand_key, official_domains in GLOBAL_BRAND_DOMAINS.items():
        if re.search(rf"\b{re.escape(brand_key)}\b", name_lower):
            is_official = any(
                sender_domain == off or sender_domain.endswith(f".{off}")
                for off in official_domains
            )
            if not is_official:
                return DetailedRuleFlag(
                    name="display_name_domain_mismatch",
                    matched_text=f'"{name}" <{parsed.sender_address}>',
                    severity="high",
                    severity_weight=26,
                    short_reason=f"Display name references '{brand_key}', which does not match sender domain '{sender_domain}'.",
                )

    # 3. Official/security role name sent from free webmail
    if sender_reg in FREE_WEBMAIL_DOMAINS and OFFICIAL_ROLE_WORDS_RE.search(name):
        return DetailedRuleFlag(
            name="display_name_domain_mismatch",
            matched_text=f'"{name}" <{parsed.sender_address}>',
            severity="medium",
            severity_weight=18,
            short_reason=f"Official-sounding sender name uses a free webmail domain ('{sender_domain}').",
        )

    return None


def _check_reply_to_mismatch(parsed: ParsedEmailData) -> DetailedRuleFlag | None:
    """Flag when Reply-To directs answers to a different domain or unrelated free webmail inbox."""
    if not parsed.sender_address or not parsed.reply_to_address:
        return None
    if not parsed.sender_domain or not parsed.reply_to_domain:
        return None

    sender_reg = extract_registrable_domain(parsed.sender_domain)
    reply_reg = extract_registrable_domain(parsed.reply_to_domain)

    if sender_reg != reply_reg:
        return DetailedRuleFlag(
            name="reply_to_mismatch",
            matched_text=f"From: {parsed.sender_address} | Reply-To: {parsed.reply_to_address}",
            severity="high",
            severity_weight=22,
            short_reason=f"Replies go to '{parsed.reply_to_domain}' instead of the sender's domain '{parsed.sender_domain}'.",
        )

    if sender_reg in FREE_WEBMAIL_DOMAINS and parsed.sender_address != parsed.reply_to_address:
        return DetailedRuleFlag(
            name="reply_to_mismatch",
            matched_text=f"From: {parsed.sender_address} | Reply-To: {parsed.reply_to_address}",
            severity="medium",
            severity_weight=16,
            short_reason="Replies route to a different free webmail address than the visible sender.",
        )

    return None


def _check_auth_failures(parsed: ParsedEmailData) -> DetailedRuleFlag | None:
    """Flag SPF, DKIM, or DMARC authentication failures present in email headers."""
    failures: list[str] = []
    for label, status in (
        ("spf", parsed.spf_result),
        ("dkim", parsed.dkim_result),
        ("dmarc", parsed.dmarc_result),
    ):
        if status and status.lower() in AUTH_FAILURE_STATUSES:
            failures.append(f"{label}={status.lower()}")

    if not failures:
        return None

    return DetailedRuleFlag(
        name="auth_header_failure",
        matched_text=", ".join(failures),
        severity="high",
        severity_weight=26,
        short_reason="Email authentication checks (SPF/DKIM/DMARC) failed, indicating possible sender spoofing.",
    )


def _check_urgent_subject(parsed: ParsedEmailData) -> DetailedRuleFlag | None:
    """Detect urgency, threat, or panic-inducing phrasing in the Subject line."""
    if not parsed.subject:
        return None
    matches = list(dict.fromkeys(m.group(0) for m in URGENT_SUBJECT_RE.finditer(parsed.subject)))
    if not matches:
        return None
    return DetailedRuleFlag(
        name="urgent_subject_line",
        matched_text=", ".join(matches),
        severity="medium",
        severity_weight=14,
        short_reason="Subject line uses urgency or account-threat language to pressure fast action.",
    )


def _check_generic_greeting(parsed: ParsedEmailData) -> DetailedRuleFlag | None:
    """Detect impersonal generic greetings commonly used in bulk phishing emails."""
    if not parsed.body_text:
        return None
    match = GENERIC_GREETING_RE.search(parsed.body_text)
    if not match:
        return None
    return DetailedRuleFlag(
        name="generic_greeting",
        matched_text=" ".join(match.group(0).split()),
        severity="low",
        severity_weight=10,
        short_reason="Uses an impersonal greeting instead of addressing you by name.",
    )


def _check_double_extension_attachments(parsed: ParsedEmailData) -> DetailedRuleFlag | None:
    """Detect deceptive double-extension attachment filenames such as .pdf.exe."""
    risky_files = find_double_extension_attachments(parsed.attachments)
    if not risky_files:
        return None
    return DetailedRuleFlag(
        name="double_extension_attachment",
        matched_text=", ".join(risky_files),
        severity="critical",
        severity_weight=32,
        short_reason="Attachment disguises an executable or script behind a document extension (e.g. .pdf.exe).",
    )


def _check_mismatched_links(parsed: ParsedEmailData) -> DetailedRuleFlag | None:
    """Detect links whose visible URL/domain text points to a different real href destination."""
    link_pairs = extract_anchor_and_markdown_links(parsed.html_body, parsed.body_text)
    mismatches: list[str] = []

    for href, visible in link_pairs:
        vis_clean = visible.strip()
        vis_match = VISIBLE_URL_RE.match(vis_clean)
        if not vis_match:
            continue

        visible_host = vis_match.group(1).lower()
        href_parsed = urlparse(href if "://" in href else f"https://{href}")
        href_host = (href_parsed.hostname or "").lower()
        if not href_host:
            continue

        if extract_registrable_domain(visible_host) != extract_registrable_domain(href_host):
            entry = f"{vis_clean} -> {href}"
            if entry not in mismatches:
                mismatches.append(entry)

    if not mismatches:
        return None

    return DetailedRuleFlag(
        name="mismatched_link_text",
        matched_text="; ".join(mismatches),
        severity="critical",
        severity_weight=32,
        short_reason="Visible link text displays one website while the underlying destination points elsewhere.",
    )


def analyze_email(payload: EmailAnalyzeRequest) -> EmailAnalyzeResponse:
    """Parse an email and evaluate spoofing, header auth, attachment, and link signals."""
    parsed = parse_raw_or_structured_email(
        raw_email=payload.raw_email,
        sender=payload.sender,
        reply_to=payload.reply_to,
        subject=payload.subject,
        body=payload.body,
    )

    checks = (
        _check_display_name_mismatch,
        _check_reply_to_mismatch,
        _check_auth_failures,
        _check_urgent_subject,
        _check_generic_greeting,
        _check_double_extension_attachments,
        _check_mismatched_links,
    )

    triggered_flags: list[DetailedRuleFlag] = []
    for check in checks:
        flag = check(parsed)
        if flag is not None:
            triggered_flags.append(flag)

    raw_score = sum(flag.severity_weight for flag in triggered_flags)

    return EmailAnalyzeResponse(
        parsed_email=ParsedEmailSummary(
            sender_display_name=parsed.sender_display_name,
            sender_address=parsed.sender_address,
            sender_domain=parsed.sender_domain,
            reply_to_address=parsed.reply_to_address,
            reply_to_domain=parsed.reply_to_domain,
            subject=parsed.subject,
            spf_result=parsed.spf_result,
            dkim_result=parsed.dkim_result,
            dmarc_result=parsed.dmarc_result,
            attachments=parsed.attachments,
        ),
        triggered_flags=triggered_flags,
        raw_score=raw_score,
    )
