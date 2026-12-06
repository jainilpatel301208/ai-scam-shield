import re
from urllib.parse import urlparse

from utils.url_security import (
    HIGH_RISK_TLDS,
    IPV4_HOST_RE,
    SHORTENER_DOMAINS,
    SPOOF_KEYWORDS,
)

URL_CANDIDATE_RE = re.compile(
    r"(?i)(?:(?<![\w@.-])"
    r"((?:https?|hxxps?)://[^\s<>\"']+|www\.[^\s<>\"']+|"
    r"[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:(?:\[\.\]|\.)[a-z0-9-]+)*(?:\[\.\]|\.)[a-z]{2,}(?:/[^\s<>\"']*)?))"
)


def _normalize_candidate(raw_url: str) -> str:
    """Normalize defanged URLs (hxxp, [.]) so urllib can parse the host."""
    cleaned = raw_url.rstrip(".,;:!?)\"'")
    cleaned = re.sub(
        r"(?i)^hxxps?://",
        lambda m: "https://" if "s" in m.group(0).lower() else "http://",
        cleaned,
    )
    cleaned = cleaned.replace("[.]", ".")
    if not re.match(r"(?i)^https?://", cleaned):
        cleaned = f"https://{cleaned}"
    return cleaned


def _inspect_single_url(raw_url: str) -> tuple[str, list[str]]:
    """Return the cleaned URL text and any suspicious indicator reasons."""
    raw_clean = raw_url.rstrip(".,;:!?)\"'")
    normalized = _normalize_candidate(raw_clean)
    parsed = urlparse(normalized)
    host = (parsed.hostname or "").lower()
    reasons: list[str] = []

    if not host:
        return raw_clean, reasons

    if raw_clean.lower().startswith(("http://", "hxxp://")):
        reasons.append("uses unencrypted HTTP")

    if "@" in parsed.netloc:
        reasons.append("contains '@' host obfuscation")

    if host in SHORTENER_DOMAINS:
        reasons.append("uses a URL shortener that hides the final destination")

    if IPV4_HOST_RE.match(host):
        reasons.append("points directly to a raw IP address instead of a domain")

    if "xn--" in host:
        reasons.append("uses punycode encoding often used for lookalike domains")

    tld = host.rsplit(".", 1)[-1] if "." in host else ""
    if tld in HIGH_RISK_TLDS:
        reasons.append(f"uses a high-abuse '.{tld}' top-level domain")

    labels = host.split(".")
    if len(labels) >= 4:
        reasons.append("uses deeply nested subdomains")

    if "-" in host and any(kw in host for kw in SPOOF_KEYWORDS):
        reasons.append("uses hyphenated verification or support keywords in the domain")

    if "[.]" in raw_clean or raw_clean.lower().startswith("hxxp"):
        reasons.append("uses obfuscated link formatting")

    return raw_clean, reasons


def detect_suspicious_links(text: str) -> tuple[list[str], list[str]]:
    """Find suspicious URLs in text and return (matched_urls, unique_reasons)."""
    matched_urls: list[str] = []
    reasons: list[str] = []

    for match in URL_CANDIDATE_RE.finditer(text):
        candidate = match.group(1)
        cleaned, url_reasons = _inspect_single_url(candidate)
        if url_reasons:
            if cleaned not in matched_urls:
                matched_urls.append(cleaned)
            for reason in url_reasons:
                if reason not in reasons:
                    reasons.append(reason)

    return matched_urls, reasons
