import asyncio
from datetime import datetime, timezone
import re
import socket
import ssl
from urllib.parse import urljoin, urlparse

import httpx

from models.schemas import (
    CommunityBlocklistEntry,
    RedirectCheckSummary,
    SslCheckSummary,
    UrlAnalyzeResponse,
    UrlChecksSummary,
    UrlRuleFlag,
    WhoisCheckSummary,
)
from services.community_blocklist import lookup_community_blocklist
from utils.url_security import (
    HIGH_RISK_TLDS,
    SHORTENER_DOMAINS,
    SPOOF_KEYWORDS,
    detect_brand_lookalike,
    extract_registrable_domain,
    is_ip_host,
    resolve_public_ips,
)

NETWORK_TIMEOUT_SECONDS = 4.0
MAX_REDIRECT_HOPS = 5

WHOIS_SERVER_BY_TLD: dict[str, str] = {
    "com": "whois.verisign-grs.com",
    "net": "whois.verisign-grs.com",
    "org": "whois.pir.org",
    "in": "whois.registry.in",
    "io": "whois.nic.io",
    "co": "whois.nic.co",
    "xyz": "whois.nic.xyz",
    "top": "whois.nic.top",
    "click": "whois.nic.click",
    "support": "whois.nic.support",
    "shop": "whois.nic.shop",
    "info": "whois.nic.info",
    "online": "whois.nic.online",
    "site": "whois.nic.site",
}

WHOIS_CREATED_RE = re.compile(
    r"(?im)^(?:\s*(?:Creation Date|Created On|Registered on|Registration Time|Domain Registration Date|created)\s*:\s*)(.+)$"
)


UNSAFE_SCHEME_RE = re.compile(r"^(javascript|data|vbscript|file|about|blob):", re.IGNORECASE)


def _normalize_input_url(raw_url: str) -> str:
    """Ensure a URL has a scheme without masking dangerous non-HTTP schemes."""
    cleaned = raw_url.strip()
    if UNSAFE_SCHEME_RE.match(cleaned) or re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", cleaned):
        return cleaned
    return f"https://{cleaned}"


def _parse_creation_datetime(raw_value: str) -> datetime | None:
    """Parse common ISO / WHOIS creation date strings into UTC datetime."""
    value = raw_value.strip().split("(", 1)[0].strip()
    if not value:
        return None

    iso_candidate = value.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(iso_candidate)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        pass

    for fmt in (
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d",
        "%d-%b-%Y",
        "%Y/%m/%d",
        "%d.%m.%Y",
    ):
        try:
            return datetime.strptime(value[:19], fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def _whois_socket_query(server: str, query: str, timeout: float) -> str:
    """Perform a single raw TCP port-43 WHOIS query with strict timeout."""
    with socket.create_connection((server, 43), timeout=timeout) as sock:
        sock.settimeout(timeout)
        sock.sendall(f"{query}\r\n".encode("utf-8"))
        chunks: list[bytes] = []
        while len(b"".join(chunks)) < 65536:
            data = sock.recv(4096)
            if not data:
                break
            chunks.append(data)
    return b"".join(chunks).decode("utf-8", errors="ignore")


def _lookup_whois_creation_sync(domain: str, timeout: float) -> datetime | None:
    """Query WHOIS port 43 (via TLD server or IANA referral) for domain creation date."""
    tld = domain.rsplit(".", 1)[-1].lower() if "." in domain else ""
    server = WHOIS_SERVER_BY_TLD.get(tld)

    if not server:
        iana_raw = _whois_socket_query("whois.iana.org", tld or domain, timeout)
        refer_match = re.search(r"(?im)^refer:\s*(\S+)", iana_raw)
        if refer_match:
            server = refer_match.group(1).strip()

    if not server:
        return None

    raw_whois = _whois_socket_query(server, domain, timeout)
    for match in WHOIS_CREATED_RE.finditer(raw_whois):
        parsed = _parse_creation_datetime(match.group(1))
        if parsed is not None:
            return parsed
    return None


async def _lookup_rdap_creation(domain: str, timeout: float) -> datetime | None:
    """Fallback RDAP lookup over HTTPS with strict timeout."""
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        resp = await client.get(f"https://rdap.org/domain/{domain}")
        if resp.status_code != 200:
            return None
        payload = resp.json()
        for event in payload.get("events", []):
            if event.get("eventAction") == "registration" and event.get("eventDate"):
                parsed = _parse_creation_datetime(str(event["eventDate"]))
                if parsed is not None:
                    return parsed
    return None


async def _check_whois_age(host: str) -> WhoisCheckSummary:
    """Safely look up domain age via WHOIS (with RDAP fallback) and bounded timeout."""
    if not host or is_ip_host(host):
        return WhoisCheckSummary(
            status="skipped",
            detail="WHOIS domain age check is skipped for IP-based or empty hosts.",
        )

    domain = extract_registrable_domain(host)
    try:
        created_dt = await asyncio.wait_for(
            asyncio.to_thread(_lookup_whois_creation_sync, domain, NETWORK_TIMEOUT_SECONDS),
            timeout=NETWORK_TIMEOUT_SECONDS + 0.5,
        )
        if created_dt is None:
            created_dt = await _lookup_rdap_creation(domain, NETWORK_TIMEOUT_SECONDS)

        if created_dt is None:
            return WhoisCheckSummary(
                status="error",
                detail="Creation date unavailable in WHOIS/RDAP response.",
            )

        age_days = max(0, (datetime.now(timezone.utc) - created_dt).days)
        return WhoisCheckSummary(
            status="ok",
            domain_age_days=age_days,
            created_at=created_dt.date().isoformat(),
        )
    except (TimeoutError, asyncio.TimeoutError, httpx.TimeoutException):
        return WhoisCheckSummary(status="timeout", detail="WHOIS lookup timed out.")
    except (OSError, httpx.HTTPError, ValueError) as exc:
        return WhoisCheckSummary(status="error", detail=f"WHOIS lookup failed safely: {type(exc).__name__}")


def _inspect_ssl_sync(host: str, port: int, timeout: float) -> SslCheckSummary:
    """Perform a TLS handshake only (no HTTP download) to verify certificate validity."""
    context = ssl.create_default_context()
    with socket.create_connection((host, port), timeout=timeout) as raw_sock:
        raw_sock.settimeout(timeout)
        with context.wrap_socket(raw_sock, server_hostname=host) as tls_sock:
            cert = tls_sock.getpeercert()

    if not cert:
        return SslCheckSummary(status="invalid", detail="Server did not present a peer certificate.")

    issuer_parts = dict(item[0] for item in cert.get("issuer", ()) if item)
    issuer_name = issuer_parts.get("organizationName") or issuer_parts.get("commonName")
    expires_raw = cert.get("notAfter")
    expires_iso = None
    if expires_raw:
        try:
            exp_dt = datetime.strptime(expires_raw, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
            expires_iso = exp_dt.date().isoformat()
        except ValueError:
            expires_iso = str(expires_raw)

    return SslCheckSummary(
        status="valid",
        issuer=issuer_name,
        expires_at=expires_iso,
    )


async def _check_ssl(host: str, port: int, scheme: str, is_public: bool) -> SslCheckSummary:
    """Safely check TLS/SSL certificate validity without fetching page content."""
    if scheme == "http":
        return SslCheckSummary(
            status="not_https",
            detail="URL uses plain HTTP without TLS encryption.",
        )

    if not host or not is_public:
        return SslCheckSummary(
            status="skipped",
            detail="Skipped TLS handshake for unresolvable or non-public host.",
        )

    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_inspect_ssl_sync, host, port, NETWORK_TIMEOUT_SECONDS),
            timeout=NETWORK_TIMEOUT_SECONDS + 0.5,
        )
    except ssl.SSLCertVerificationError as exc:
        return SslCheckSummary(
            status="invalid",
            detail=exc.verify_message or "SSL certificate verification failed.",
        )
    except (TimeoutError, asyncio.TimeoutError, socket.timeout):
        return SslCheckSummary(status="timeout", detail="TLS handshake timed out.")
    except OSError as exc:
        return SslCheckSummary(status="error", detail=f"TLS connection failed safely: {type(exc).__name__}")


async def _check_redirect_chain(start_url: str, is_public: bool) -> RedirectCheckSummary:
    """Trace HTTP redirects using HEAD-only requests without downloading page bodies."""
    if not is_public:
        return RedirectCheckSummary(
            status="blocked_unsafe_target",
            hops=0,
            chain=[start_url],
            detail="Blocked network inspection because host is private, loopback, or unresolvable.",
        )

    chain = [start_url]
    current_url = start_url
    hops = 0

    try:
        async with httpx.AsyncClient(
            timeout=NETWORK_TIMEOUT_SECONDS,
            follow_redirects=False,
        ) as client:
            for _ in range(MAX_REDIRECT_HOPS):
                parsed = urlparse(current_url)
                hop_host = (parsed.hostname or "").lower()
                _, hop_public = await asyncio.to_thread(resolve_public_ips, hop_host)
                if not hop_public:
                    return RedirectCheckSummary(
                        status="blocked_unsafe_target",
                        hops=hops,
                        chain=chain,
                        detail=f"Blocked unsafe or unresolvable redirect target: {hop_host}",
                    )

                response = await client.head(current_url)
                if response.status_code in {301, 302, 303, 307, 308} and "location" in response.headers:
                    next_url = urljoin(current_url, response.headers["location"])
                    chain.append(next_url)
                    hops += 1
                    current_url = next_url
                    continue
                break

        return RedirectCheckSummary(status="ok", hops=hops, chain=chain)
    except httpx.TimeoutException:
        return RedirectCheckSummary(
            status="timeout",
            hops=hops,
            chain=chain,
            detail="Redirect trace timed out.",
        )
    except httpx.HTTPError as exc:
        return RedirectCheckSummary(
            status="error",
            hops=hops,
            chain=chain,
            detail=f"Redirect check stopped safely: {type(exc).__name__}",
        )


def _build_community_blocklist_flag(entry: CommunityBlocklistEntry, matched_host: str) -> UrlRuleFlag:
    """Create a deterministic rule flag when a URL domain matches the community blocklist."""
    is_repeated = entry.report_count >= 2
    types_summary = ", ".join(entry.scam_types[:2]) or "reported scam"
    plural = "s" if entry.report_count != 1 else ""
    return UrlRuleFlag(
        name="community_blocklist_match",
        matched_text=matched_host,
        severity="critical" if is_repeated else "high",
        severity_weight=55 if is_repeated else 42,
        short_reason=(
            f"Domain '{entry.domain}' is on the AI Scam Shield community blocklist "
            f"({entry.report_count} anonymized report{plural} for {types_summary}, last reported {entry.last_reported_date})."
        ),
    )


def _collect_lexical_flags(
    parsed_url,
    host: str,
    community_entry: CommunityBlocklistEntry | None = None,
) -> list[UrlRuleFlag]:
    """Run static lexical, brand lookalike, shortener, IP, TLD, and community blocklist checks."""
    flags: list[UrlRuleFlag] = []

    if community_entry is not None:
        flags.append(_build_community_blocklist_flag(community_entry, host))

    if parsed_url.scheme.lower() == "http":
        flags.append(
            UrlRuleFlag(
                name="insecure_http_scheme",
                matched_text="http://",
                severity="medium",
                severity_weight=15,
                short_reason="Site uses unencrypted HTTP rather than HTTPS.",
            )
        )

    if "@" in parsed_url.netloc:
        flags.append(
            UrlRuleFlag(
                name="at_symbol_trick",
                matched_text=parsed_url.netloc,
                severity="high",
                severity_weight=24,
                short_reason="Uses '@' in the URL authority to disguise the actual destination host.",
            )
        )

    if is_ip_host(host):
        flags.append(
            UrlRuleFlag(
                name="ip_based_url",
                matched_text=host,
                severity="high",
                severity_weight=25,
                short_reason="Uses a raw IP address instead of a registered domain name.",
            )
        )

    if host in SHORTENER_DOMAINS:
        flags.append(
            UrlRuleFlag(
                name="url_shortener",
                matched_text=host,
                severity="medium",
                severity_weight=18,
                short_reason="Uses a link shortener that conceals the real destination website.",
            )
        )

    if "xn--" in host:
        flags.append(
            UrlRuleFlag(
                name="punycode_homograph",
                matched_text=host,
                severity="high",
                severity_weight=22,
                short_reason="Contains punycode ('xn--'), commonly used in lookalike character attacks.",
            )
        )

    lookalike = detect_brand_lookalike(host)
    if lookalike:
        _, reason = lookalike
        flags.append(
            UrlRuleFlag(
                name="brand_lookalike",
                matched_text=host,
                severity="critical",
                severity_weight=32,
                short_reason=reason,
            )
        )

    if not is_ip_host(host):
        labels = [lbl for lbl in host.split(".") if lbl]
        if len(labels) >= 4:
            flags.append(
                UrlRuleFlag(
                    name="excessive_subdomains",
                    matched_text=host,
                    severity="medium",
                    severity_weight=14,
                    short_reason="Uses excessive subdomains to push the real domain name to the end.",
                )
            )

        tld = labels[-1] if labels else ""
        if tld in HIGH_RISK_TLDS:
            flags.append(
                UrlRuleFlag(
                    name="suspicious_tld",
                    matched_text=f".{tld}",
                    severity="medium",
                    severity_weight=16,
                    short_reason=f"Uses the '.{tld}' top-level domain frequently abused in phishing campaigns.",
                )
            )

        if host.count("-") >= 2 or ("-" in host and any(kw in host for kw in SPOOF_KEYWORDS)):
            flags.append(
                UrlRuleFlag(
                    name="hyphen_domain_trick",
                    matched_text=host,
                    severity="medium",
                    severity_weight=14,
                    short_reason="Uses hyphenated domain phrasing often seen in spoofed login or support sites.",
                )
            )

    return flags


def _collect_network_flags(
    initial_host: str,
    whois_summary: WhoisCheckSummary,
    ssl_summary: SslCheckSummary,
    redirect_summary: RedirectCheckSummary,
) -> list[UrlRuleFlag]:
    """Convert WHOIS, SSL, and redirect inspection results into risk flags."""
    flags: list[UrlRuleFlag] = []

    if whois_summary.status == "ok" and whois_summary.domain_age_days is not None:
        if whois_summary.domain_age_days < 30:
            flags.append(
                UrlRuleFlag(
                    name="newly_registered_domain",
                    matched_text=f"{whois_summary.domain_age_days} days old",
                    severity="high",
                    severity_weight=24,
                    short_reason="Domain was registered less than 30 days ago, a strong disposable scam indicator.",
                )
            )
        elif whois_summary.domain_age_days < 180:
            flags.append(
                UrlRuleFlag(
                    name="young_domain_age",
                    matched_text=f"{whois_summary.domain_age_days} days old",
                    severity="medium",
                    severity_weight=14,
                    short_reason="Domain is less than 6 months old.",
                )
            )

    if ssl_summary.status == "invalid":
        flags.append(
            UrlRuleFlag(
                name="invalid_ssl_certificate",
                matched_text=ssl_summary.detail or "Invalid SSL certificate",
                severity="high",
                severity_weight=24,
                short_reason=f"SSL certificate validation failed: {ssl_summary.detail or 'untrusted or expired certificate'}.",
            )
        )

    if redirect_summary.status == "blocked_unsafe_target" and redirect_summary.hops > 0:
        flags.append(
            UrlRuleFlag(
                name="unsafe_redirect_target",
                matched_text=redirect_summary.chain[-1],
                severity="high",
                severity_weight=25,
                short_reason="Redirects toward a private, local, or unresolvable network address.",
            )
        )

    if redirect_summary.hops >= 3:
        flags.append(
            UrlRuleFlag(
                name="excessive_redirects",
                matched_text=f"{redirect_summary.hops} redirect hops",
                severity="medium",
                severity_weight=12,
                short_reason="Chains multiple redirects to obscure the final landing page.",
            )
        )

    if redirect_summary.hops > 0 and len(redirect_summary.chain) > 1:
        final_url = redirect_summary.chain[-1]
        final_host = (urlparse(final_url).hostname or "").lower()
        if final_host and extract_registrable_domain(final_host) != extract_registrable_domain(initial_host):
            flags.append(
                UrlRuleFlag(
                    name="cross_domain_redirect",
                    matched_text=f"{initial_host} -> {final_host}",
                    severity="medium",
                    severity_weight=18,
                    short_reason="Redirects to a different domain than the link originally displayed.",
                )
            )
            dest_lookalike = detect_brand_lookalike(final_host)
            if dest_lookalike:
                _, reason = dest_lookalike
                flags.append(
                    UrlRuleFlag(
                        name="redirect_brand_lookalike",
                        matched_text=final_host,
                        severity="critical",
                        severity_weight=32,
                        short_reason=f"Final redirect destination looks suspicious: {reason}",
                    )
                )
            dest_blocklist = lookup_community_blocklist(final_host)
            if dest_blocklist:
                flags.append(_build_community_blocklist_flag(dest_blocklist, final_host))

    return flags


async def analyze_url(raw_url: str) -> UrlAnalyzeResponse:
    """Inspect a URL using static lexical rules plus safe WHOIS, SSL, and HEAD redirect checks."""
    normalized_url = _normalize_input_url(raw_url)
    parsed = urlparse(normalized_url)
    scheme = parsed.scheme.lower()
    host = (parsed.hostname or "").lower()

    invalid_port = False
    try:
        parsed_port = parsed.port
    except ValueError:
        parsed_port = None
        invalid_port = True

    if scheme not in {"http", "https"} or not host or invalid_port:
        flag = UrlRuleFlag(
            name="unsafe_or_invalid_url",
            matched_text=raw_url.strip(),
            severity="critical",
            severity_weight=30,
            short_reason="URL uses an unsupported scheme, invalid port, or lacks a valid hostname.",
        )
        return UrlAnalyzeResponse(
            url=normalized_url,
            hostname=host or None,
            triggered_flags=[flag],
            raw_score=flag.severity_weight,
            checks=UrlChecksSummary(
                whois=WhoisCheckSummary(status="skipped", detail="Invalid URL."),
                ssl=SslCheckSummary(status="skipped", detail="Invalid URL."),
                redirects=RedirectCheckSummary(status="blocked_unsafe_target", chain=[normalized_url]),
            ),
        )

    port = parsed_port or (443 if scheme == "https" else 80)

    community_entry = lookup_community_blocklist(host)
    lexical_flags = _collect_lexical_flags(parsed, host, community_entry=community_entry)
    _, is_public = await asyncio.to_thread(resolve_public_ips, host)

    whois_summary, ssl_summary, redirect_summary = await asyncio.gather(
        _check_whois_age(host),
        _check_ssl(host, port, scheme, is_public),
        _check_redirect_chain(normalized_url, is_public),
    )

    network_flags = _collect_network_flags(host, whois_summary, ssl_summary, redirect_summary)
    all_flags = lexical_flags + network_flags
    raw_score = sum(flag.severity_weight for flag in all_flags)

    return UrlAnalyzeResponse(
        url=normalized_url,
        hostname=host,
        triggered_flags=all_flags,
        raw_score=raw_score,
        checks=UrlChecksSummary(
            whois=whois_summary,
            ssl=ssl_summary,
            redirects=redirect_summary,
        ),
        community_report=community_entry,
    )
