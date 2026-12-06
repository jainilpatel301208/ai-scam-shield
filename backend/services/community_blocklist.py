from collections import defaultdict
from datetime import datetime, timezone
import json
from pathlib import Path
import re
from threading import Lock
from urllib.parse import urlparse
import uuid

from models.schemas import AnonymizedScamReport, CommunityBlocklistEntry
from utils.url_security import extract_registrable_domain, is_ip_host, is_trusted_official_domain

REPORTS_DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "community_reports.json"
_STORE_LOCK = Lock()

VALID_HOSTNAME_RE = re.compile(
    r"^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$",
    re.IGNORECASE,
)
UNSAFE_INPUT_RE = re.compile(r"^(javascript|data|vbscript|file|about|blob|upi):", re.IGNORECASE)


def normalize_report_domain(raw_domain_or_url: str) -> str:
    """Extract and anonymize a domain/hostname from a raw URL or domain string."""
    cleaned = raw_domain_or_url.strip()
    if not cleaned:
        raise ValueError("Please enter a website domain or URL to report.")
    if UNSAFE_INPUT_RE.match(cleaned):
        raise ValueError("Enter a valid website domain (e.g. suspicious-site.xyz).")

    candidate = cleaned if "://" in cleaned else f"https://{cleaned}"
    parsed = urlparse(candidate)
    host = (parsed.hostname or "").lower().strip(".")
    if host.startswith("www."):
        host = host[4:]

    if not host or (not is_ip_host(host) and not VALID_HOSTNAME_RE.match(host)):
        raise ValueError("Please enter a valid website domain such as example-scam.xyz.")

    if host in {"localhost", "127.0.0.1", "0.0.0.0"}:
        raise ValueError("Localhost addresses cannot be added to the community blocklist.")

    if is_trusted_official_domain(host):
        raise ValueError("Verified official bank or government domains cannot be added to the blocklist.")

    return host


def _read_reports_unlocked(reports_path: Path) -> list[dict[str, str]]:
    """Load raw anonymized report records from JSON storage."""
    if not reports_path.exists():
        return []
    try:
        raw = json.loads(reports_path.read_text(encoding="utf-8"))
        if isinstance(raw, list):
            return [item for item in raw if isinstance(item, dict)]
    except (OSError, json.JSONDecodeError):
        return []
    return []


def _write_reports_unlocked(records: list[dict[str, str]], reports_path: Path) -> None:
    """Persist anonymized report records safely without retaining extra fields."""
    reports_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = reports_path.with_suffix(".tmp")
    tmp_path.write_text(json.dumps(records, indent=2) + "\n", encoding="utf-8")
    tmp_path.replace(reports_path)


def submit_scam_report(
    scam_type: str,
    domain_or_url: str,
    reports_path: Path | None = None,
) -> AnonymizedScamReport:
    """Validate and append an anonymized (type, domain, date) scam report."""
    target_path = reports_path or REPORTS_DATA_PATH
    normalized_domain = normalize_report_domain(domain_or_url)
    clean_type = " ".join(scam_type.strip().split())
    if not clean_type:
        raise ValueError("Please select a scam category.")

    report = AnonymizedScamReport(
        id=f"RPT-{uuid.uuid4().hex[:6].upper()}",
        scam_type=clean_type,
        domain=normalized_domain,
        reported_date=datetime.now(timezone.utc).date().isoformat(),
    )

    with _STORE_LOCK:
        records = _read_reports_unlocked(target_path)
        records.append(report.model_dump())
        _write_reports_unlocked(records, target_path)

    return report


def list_anonymized_reports(
    reports_path: Path | None = None,
    limit: int = 50,
) -> list[AnonymizedScamReport]:
    """Return stored anonymized scam reports (newest first)."""
    target_path = reports_path or REPORTS_DATA_PATH
    with _STORE_LOCK:
        records = _read_reports_unlocked(target_path)

    parsed: list[AnonymizedScamReport] = []
    for item in reversed(records):
        try:
            parsed.append(
                AnonymizedScamReport(
                    id=str(item.get("id", "")),
                    scam_type=str(item.get("scam_type", "phishing")),
                    domain=str(item.get("domain", "")),
                    reported_date=str(item.get("reported_date", "")),
                )
            )
        except Exception:
            continue
        if len(parsed) >= limit:
            break
    return parsed


def _aggregate_blocklist(records: list[dict[str, str]]) -> list[CommunityBlocklistEntry]:
    """Group anonymized reports by domain into community blocklist entries."""
    grouped: dict[str, dict[str, object]] = defaultdict(
        lambda: {"count": 0, "types": [], "dates": []}
    )

    for item in records:
        domain = str(item.get("domain", "")).lower().strip(".")
        scam_type = str(item.get("scam_type", "")).strip()
        reported_date = str(item.get("reported_date", "")).strip()
        if not domain or not reported_date:
            continue

        bucket = grouped[domain]
        bucket["count"] = int(bucket["count"]) + 1
        types_list: list[str] = bucket["types"]  # type: ignore[assignment]
        if scam_type and scam_type not in types_list:
            types_list.append(scam_type)
        dates_list: list[str] = bucket["dates"]  # type: ignore[assignment]
        dates_list.append(reported_date)

    entries: list[CommunityBlocklistEntry] = []
    for domain, bucket in grouped.items():
        dates_list = sorted(str(d) for d in bucket["dates"])  # type: ignore[arg-type]
        entries.append(
            CommunityBlocklistEntry(
                domain=domain,
                report_count=int(bucket["count"]),
                scam_types=list(bucket["types"]),  # type: ignore[arg-type]
                first_reported_date=dates_list[0],
                last_reported_date=dates_list[-1],
            )
        )

    entries.sort(key=lambda entry: (entry.last_reported_date, entry.report_count), reverse=True)
    return entries


def get_community_blocklist(reports_path: Path | None = None) -> list[CommunityBlocklistEntry]:
    """Return all unique domains reported to the community scam blocklist."""
    target_path = reports_path or REPORTS_DATA_PATH
    with _STORE_LOCK:
        records = _read_reports_unlocked(target_path)
    return _aggregate_blocklist(records)


def lookup_community_blocklist(
    host: str | None,
    reports_path: Path | None = None,
) -> CommunityBlocklistEntry | None:
    """Check whether host or its reported parent domain is in the community blocklist."""
    if not host:
        return None
    clean_host = host.lower().strip(".")
    if clean_host.startswith("www."):
        clean_host = clean_host[4:]

    blocklist = get_community_blocklist(reports_path=reports_path)

    for entry in blocklist:
        if clean_host == entry.domain or (
            not is_ip_host(clean_host) and clean_host.endswith(f".{entry.domain}")
        ):
            return entry
    return None
