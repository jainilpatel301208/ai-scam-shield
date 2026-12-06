from dataclasses import dataclass
from email import policy
from email.parser import Parser
from email.utils import parseaddr
from html.parser import HTMLParser
import re

DOC_OR_IMAGE_EXTENSIONS = frozenset({
    "pdf",
    "doc",
    "docx",
    "xls",
    "xlsx",
    "ppt",
    "pptx",
    "txt",
    "rtf",
    "csv",
    "jpg",
    "jpeg",
    "png",
    "gif",
    "zip",
    "rar",
    "7z",
})

EXECUTABLE_OR_SCRIPT_EXTENSIONS = frozenset({
    "exe",
    "scr",
    "bat",
    "cmd",
    "vbs",
    "vbe",
    "js",
    "jse",
    "ps1",
    "msi",
    "hta",
    "com",
    "pif",
    "lnk",
    "jar",
    "iso",
    "img",
    "dll",
    "apk",
})

DOUBLE_EXTENSION_RE = re.compile(
    r"(?i)\b([a-z0-9_.-]+\.(?:"
    + "|".join(sorted(DOC_OR_IMAGE_EXTENSIONS))
    + r")\.(?:"
    + "|".join(sorted(EXECUTABLE_OR_SCRIPT_EXTENSIONS))
    + r"))\b"
)

MARKDOWN_LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", re.IGNORECASE)
AUTH_TOKEN_RE = re.compile(r"(?i)\b(spf|dkim|dmarc)\s*=\s*([a-z0-9_-]+)")
RECEIVED_SPF_RE = re.compile(r"(?i)^\s*(pass|fail|softfail|neutral|none|temperror|permerror)\b")


class _AnchorExtractor(HTMLParser):
    """Extract (href, visible_text) pairs from HTML anchor tags."""

    def __init__(self) -> None:
        super().__init__()
        self.links: list[tuple[str, str]] = []
        self._current_href: str | None = None
        self._text_parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "a":
            attr_map = dict(attrs)
            self._current_href = attr_map.get("href")
            self._text_parts = []

    def handle_data(self, data: str) -> None:
        if self._current_href is not None:
            self._text_parts.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._current_href is not None:
            visible = " ".join("".join(self._text_parts).split())
            self.links.append((self._current_href.strip(), visible))
            self._current_href = None
            self._text_parts = []


@dataclass
class ParsedEmailData:
    """Normalized structure produced from raw email text or structured fields."""

    sender_display_name: str | None
    sender_address: str | None
    sender_domain: str | None
    reply_to_address: str | None
    reply_to_domain: str | None
    subject: str | None
    body_text: str
    html_body: str
    spf_result: str | None
    dkim_result: str | None
    dmarc_result: str | None
    attachments: list[str]


def _extract_email_domain(address: str) -> str | None:
    if "@" not in address:
        return None
    domain = address.rsplit("@", 1)[-1].strip().lower().strip(">")
    return domain or None


def _parse_auth_headers(headers_auth: list[str], headers_spf: list[str]) -> tuple[str | None, str | None, str | None]:
    """Extract SPF, DKIM, and DMARC status strings from email headers."""
    results: dict[str, str] = {}

    for header in headers_auth:
        for proto, status in AUTH_TOKEN_RE.findall(header):
            key = proto.lower()
            if key not in results:
                results[key] = status.lower()

    if "spf" not in results:
        for header in headers_spf:
            match = RECEIVED_SPF_RE.match(header)
            if match:
                results["spf"] = match.group(1).lower()
                break

    return results.get("spf"), results.get("dkim"), results.get("dmarc")


def parse_raw_or_structured_email(
    raw_email: str | None = None,
    sender: str | None = None,
    reply_to: str | None = None,
    subject: str | None = None,
    body: str | None = None,
) -> ParsedEmailData:
    """Parse RFC 822 raw email or loose pasted headers, then apply explicit overrides."""
    parsed_name: str | None = None
    parsed_addr: str | None = None
    parsed_reply_to: str | None = None
    parsed_subject: str | None = None
    plain_parts: list[str] = []
    html_parts: list[str] = []
    attachments: list[str] = []
    spf_result: str | None = None
    dkim_result: str | None = None
    dmarc_result: str | None = None

    if raw_email and raw_email.strip():
        msg = Parser(policy=policy.default).parsestr(raw_email.lstrip("\r\n"))

        from_header = msg.get("From")
        if from_header:
            name, addr = parseaddr(str(from_header))
            parsed_name = name.strip() or None
            parsed_addr = addr.strip().lower() or None

        reply_header = msg.get("Reply-To")
        if reply_header:
            _, r_addr = parseaddr(str(reply_header))
            parsed_reply_to = r_addr.strip().lower() or None

        subj_header = msg.get("Subject")
        if subj_header:
            parsed_subject = str(subj_header).strip() or None

        auth_headers = [str(v) for v in msg.get_all("Authentication-Results", [])]
        spf_headers = [str(v) for v in msg.get_all("Received-SPF", [])]
        spf_result, dkim_result, dmarc_result = _parse_auth_headers(auth_headers, spf_headers)

        if msg.is_multipart():
            for part in msg.walk():
                filename = part.get_filename()
                if filename and filename.strip() not in attachments:
                    attachments.append(filename.strip())

                disposition = (part.get_content_disposition() or "").lower()
                ctype = part.get_content_type().lower()
                if disposition == "attachment":
                    continue
                if ctype in {"text/plain", "text/html"}:
                    try:
                        content = part.get_content()
                    except Exception:
                        payload = part.get_payload(decode=True)
                        content = payload.decode("utf-8", errors="ignore") if isinstance(payload, bytes) else ""
                    if isinstance(content, str):
                        if ctype == "text/html":
                            html_parts.append(content)
                        else:
                            plain_parts.append(content)
        else:
            filename = msg.get_filename()
            if filename and filename.strip():
                attachments.append(filename.strip())
            try:
                content = msg.get_content()
            except Exception:
                payload = msg.get_payload(decode=True)
                content = payload.decode("utf-8", errors="ignore") if isinstance(payload, bytes) else str(msg.get_payload() or "")
            if isinstance(content, str):
                if msg.get_content_type().lower() == "text/html":
                    html_parts.append(content)
                else:
                    plain_parts.append(content)

    # Apply explicit overrides when provided by structured UI form
    if sender and sender.strip():
        name, addr = parseaddr(sender.strip())
        if addr:
            parsed_name = name.strip() or parsed_name
            parsed_addr = addr.strip().lower()
        elif not parsed_name:
            parsed_name = sender.strip()

    if reply_to and reply_to.strip():
        _, r_addr = parseaddr(reply_to.strip())
        parsed_reply_to = (r_addr or reply_to).strip().lower()

    if subject and subject.strip():
        parsed_subject = subject.strip()

    if body and body.strip():
        if "<a " in body.lower() or "<html" in body.lower():
            html_parts.append(body)
        else:
            plain_parts.append(body)

    combined_body = "\n".join(p for p in plain_parts if p).strip()
    combined_html = "\n".join(h for h in html_parts if h).strip()
    if not combined_body and combined_html:
        combined_body = re.sub(r"<[^>]+>", " ", combined_html)

    # Also detect attachment filenames referenced in pasted raw/body text
    search_blob = "\n".join(filter(None, [raw_email or "", combined_body, combined_html]))
    for match in DOUBLE_EXTENSION_RE.findall(search_blob):
        if match not in attachments:
            attachments.append(match)

    return ParsedEmailData(
        sender_display_name=parsed_name,
        sender_address=parsed_addr,
        sender_domain=_extract_email_domain(parsed_addr) if parsed_addr else None,
        reply_to_address=parsed_reply_to,
        reply_to_domain=_extract_email_domain(parsed_reply_to) if parsed_reply_to else None,
        subject=parsed_subject,
        body_text=combined_body,
        html_body=combined_html,
        spf_result=spf_result,
        dkim_result=dkim_result,
        dmarc_result=dmarc_result,
        attachments=attachments,
    )


def extract_anchor_and_markdown_links(html_text: str, plain_text: str) -> list[tuple[str, str]]:
    """Return list of (href_url, visible_text) extracted from HTML and Markdown links."""
    pairs: list[tuple[str, str]] = []

    if html_text:
        parser = _AnchorExtractor()
        parser.feed(html_text)
        parser.close()
        pairs.extend(parser.links)

    if plain_text:
        for visible, href in MARKDOWN_LINK_RE.findall(plain_text):
            pairs.append((href.strip(), visible.strip()))

    return pairs


def find_double_extension_attachments(attachments: list[str]) -> list[str]:
    """Filter attachment filenames containing deceptive double extensions like .pdf.exe."""
    flagged: list[str] = []
    for name in attachments:
        if DOUBLE_EXTENSION_RE.search(name):
            flagged.append(name)
    return flagged
