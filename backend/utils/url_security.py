from dataclasses import dataclass
import ipaddress
import re
import socket

IPV4_HOST_RE = re.compile(r"^\d{1,3}(?:\.\d{1,3}){3}$")

SHORTENER_DOMAINS = frozenset({
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "buff.ly",
    "rb.gy",
    "cutt.ly",
    "shorturl.at",
    "tiny.cc",
    "rebrand.ly",
    "s.id",
    "clck.ru",
    "t.ly",
    "short.io",
})

HIGH_RISK_TLDS = frozenset({
    "xyz",
    "top",
    "click",
    "support",
    "tk",
    "ml",
    "ga",
    "cf",
    "gq",
    "cfd",
    "icu",
    "buzz",
    "work",
    "vip",
    "loan",
    "win",
    "live",
    "online",
    "site",
    "info",
    "club",
    "shop",
})

SPOOF_KEYWORDS = (
    "verify",
    "secure",
    "update",
    "login",
    "signin",
    "confirm",
    "customs",
    "parcel",
    "refund",
    "claim",
    "support",
    "billing",
    "wallet",
    "account",
    "resolution",
    "kyc",
    "reward",
    "cashback",
    "offer",
)

# Common second-level country TLDs so registrable-domain extraction handles .co.in, .org.in, etc.
SECOND_LEVEL_SUFFIXES = frozenset({
    "co.in",
    "org.in",
    "net.in",
    "gov.in",
    "ac.in",
    "co.uk",
    "org.uk",
    "gov.uk",
    "com.au",
    "co.jp",
})


@dataclass(frozen=True)
class BrandProfile:
    """Official brand tokens and domains for lookalike/typosquatting comparison."""

    display_name: str
    tokens: tuple[str, ...]
    official_domains: frozenset[str]


INDIAN_BRANDS: tuple[BrandProfile, ...] = (
    BrandProfile("SBI", ("sbi", "onlinesbi", "sbiyono"), frozenset({"sbi.co.in", "onlinesbi.sbi", "sbi.co", "yonosbi.com"})),
    BrandProfile("HDFC Bank", ("hdfc", "hdfcbank"), frozenset({"hdfcbank.com", "hdfc.com"})),
    BrandProfile("ICICI Bank", ("icici", "icicibank"), frozenset({"icicibank.com"})),
    BrandProfile("Axis Bank", ("axisbank",), frozenset({"axisbank.com"})),
    BrandProfile("Kotak Bank", ("kotak", "kotakbank"), frozenset({"kotak.com", "kotakbank.com"})),
    BrandProfile("Paytm", ("paytm",), frozenset({"paytm.com", "paytmbank.com"})),
    BrandProfile("PhonePe", ("phonepe",), frozenset({"phonepe.com"})),
    BrandProfile("Google Pay", ("gpay", "googlepay"), frozenset({"pay.google.com"})),
    BrandProfile("Amazon", ("amazon",), frozenset({"amazon.in", "amazon.com", "amzn.in"})),
    BrandProfile("Flipkart", ("flipkart",), frozenset({"flipkart.com"})),
    BrandProfile("Myntra", ("myntra",), frozenset({"myntra.com"})),
    BrandProfile("IRCTC", ("irctc",), frozenset({"irctc.co.in"})),
    BrandProfile("UIDAI / Aadhaar", ("uidai", "aadhaar"), frozenset({"uidai.gov.in"})),
    BrandProfile("India Post", ("indiapost",), frozenset({"indiapost.gov.in"})),
    BrandProfile("Airtel", ("airtel",), frozenset({"airtel.in"})),
    BrandProfile("Jio", ("jio",), frozenset({"jio.com"})),
    BrandProfile("Zomato", ("zomato",), frozenset({"zomato.com"})),
    BrandProfile("Swiggy", ("swiggy",), frozenset({"swiggy.com"})),
)

TRUSTED_GLOBAL_DOMAINS = frozenset({
    "paypal.com",
    "microsoft.com",
    "office.com",
    "apple.com",
    "icloud.com",
    "google.com",
    "amazon.com",
    "netflix.com",
    "github.com",
    "usps.com",
    "fedex.com",
    "ups.com",
    "dhl.com",
    "irs.gov",
    "gov.uk",
    "gov.in",
    "nic.in",
})

ALL_TRUSTED_OFFICIAL_DOMAINS: frozenset[str] = TRUSTED_GLOBAL_DOMAINS | frozenset(
    domain for brand in INDIAN_BRANDS for domain in brand.official_domains
)


def is_trusted_official_domain(host: str | None) -> bool:
    """Return True if host matches or is a subdomain of a verified official domain."""
    if not host:
        return False
    clean = host.lower().strip(".")
    return any(clean == dom or clean.endswith(f".{dom}") for dom in ALL_TRUSTED_OFFICIAL_DOMAINS)


def extract_registrable_domain(host: str) -> str:
    """Return the registrable domain (eTLD+1 approximation) for a hostname."""
    clean = host.lower().strip(".")
    parts = clean.split(".")
    if len(parts) <= 2:
        return clean
    last_two = ".".join(parts[-2:])
    if last_two in SECOND_LEVEL_SUFFIXES and len(parts) >= 3:
        return ".".join(parts[-3:])
    return last_two


def is_ip_host(host: str) -> bool:
    """Return True if host is an IPv4 or IPv6 literal address."""
    stripped = host.strip("[]")
    if IPV4_HOST_RE.match(stripped):
        return True
    try:
        ipaddress.ip_address(stripped)
        return True
    except ValueError:
        return False


def is_public_ip(ip_str: str) -> bool:
    """Return True only for globally routable public IP addresses (SSRF guard)."""
    try:
        ip_obj = ipaddress.ip_address(ip_str.strip("[]"))
    except ValueError:
        return False
    return not (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def resolve_public_ips(host: str) -> tuple[list[str], bool]:
    """Resolve hostname and check that all resolved IPs are public (returns (ips, all_public))."""
    if is_ip_host(host):
        clean_ip = host.strip("[]")
        return [clean_ip], is_public_ip(clean_ip)

    try:
        infos = socket.getaddrinfo(host, None, proto=socket.IPPROTO_TCP)
    except OSError:
        return [], False

    ips: list[str] = []
    for info in infos:
        addr = info[4][0]
        if addr not in ips:
            ips.append(addr)

    if not ips:
        return [], False

    return ips, all(is_public_ip(ip) for ip in ips)


def _normalize_homoglyphs(token: str) -> str:
    """Normalize common visual typosquatting substitutions."""
    return (
        token.lower()
        .replace("0", "o")
        .replace("1", "i")
        .replace("3", "e")
        .replace("5", "s")
        .replace("rn", "m")
        .replace("vv", "w")
    )


def _levenshtein_distance(a: str, b: str) -> int:
    """Compute Levenshtein edit distance between two short strings."""
    if len(a) < len(b):
        return _levenshtein_distance(b, a)
    if not b:
        return len(a)

    prev = list(range(len(b) + 1))
    for i, ch_a in enumerate(a, start=1):
        curr = [i]
        for j, ch_b in enumerate(b, start=1):
            cost = 0 if ch_a == ch_b else 1
            curr.append(min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost))
        prev = curr
    return prev[-1]


def detect_brand_lookalike(host: str) -> tuple[str, str] | None:
    """Return (brand_name, reason) if host impersonates or typosquats an Indian brand."""
    clean_host = host.lower().strip(".")
    if not clean_host or is_ip_host(clean_host):
        return None

    registrable = extract_registrable_domain(clean_host)
    for brand in INDIAN_BRANDS:
        if any(
            clean_host == official or clean_host.endswith(f".{official}")
            for official in brand.official_domains
        ):
            return None

    host_labels = [lbl for lbl in clean_host.split(".") if lbl]
    # Primary domain label (e.g. "hdfcbamk" in "hdfcbamk-login.top" -> also check sub-tokens split on "-")
    candidate_parts: list[str] = []
    for label in host_labels[:-1]:  # exclude TLD
        candidate_parts.append(label)
        candidate_parts.extend(part for part in label.split("-") if part)

    for brand in INDIAN_BRANDS:
        for token in brand.tokens:
            # 1. Exact brand token (or substring for 4+ char brand names) inside an unofficial domain
            if len(token) <= 3:
                matched_token = any(part == token for part in candidate_parts)
            else:
                matched_token = any(token in part for part in candidate_parts)

            if matched_token:
                return (
                    brand.display_name,
                    f"Uses '{brand.display_name}' branding inside an unofficial domain ({registrable}).",
                )

            # 2. Homoglyph / typosquatting check on meaningful parts
            for part in candidate_parts:
                if len(part) < 3 or part in {"www", "com", "org", "net", "gov"}:
                    continue
                normalized_part = _normalize_homoglyphs(part)
                if normalized_part == token:
                    return (
                        brand.display_name,
                        f"Uses lookalike character substitution ('{part}') mimicking {brand.display_name}.",
                    )
                max_dist = 1 if len(token) <= 5 else 2
                if len(token) >= 4 and abs(len(normalized_part) - len(token)) <= max_dist:
                    if _levenshtein_distance(normalized_part, token) <= max_dist:
                        return (
                            brand.display_name,
                            f"Domain label '{part}' closely mimics {brand.display_name} (possible typosquatting).",
                        )

    return None
