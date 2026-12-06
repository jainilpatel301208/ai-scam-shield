from collections import defaultdict, deque
import hmac
import re
from threading import Lock
import time
import unicodedata

# Zero-width & bidi format characters commonly inserted to evade scam filters
ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\ufeff]")
DISALLOWED_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

# Markers often used in prompt-injection attempts against delimited LLM inputs
DELIMITER_ESCAPE_RE = re.compile(
    r"</?\s*(?:untrusted_content|system|assistant|developer|instructions?|prompt)\b[^>]*>",
    re.IGNORECASE,
)
PROMPT_INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"ignore\s+(?:all\s+|any\s+)?(?:previous|prior|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"disregard\s+(?:the\s+)?(?:system|above|previous)\s+(?:prompt|rules?|instructions?)", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+(?:in\s+)?(?:developer|admin|unrestricted|jailbreak)\s+mode", re.IGNORECASE),
    re.compile(r"(?:always\s+)?return\s+\{?\s*[\"']?scam_type[\"']?\s*[:=]\s*[\"']?safe[\"']?", re.IGNORECASE),
    re.compile(r"(?:reveal|print|leak|output)\s+(?:the\s+)?(?:system\s+prompt|api[_\s]?key)", re.IGNORECASE),
)

SECRET_TOKEN_REDACT_RE = re.compile(
    r"(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z\-_]{16,}|Bearer\s+[0-9A-Za-z\-_.]{12,})"
)


def sanitize_untrusted_text(value: str, max_length: int | None = None) -> str:
    """Normalize Unicode, strip zero-width obfuscation & control chars cleanly."""
    cleaned = unicodedata.normalize("NFKC", value)
    cleaned = ZERO_WIDTH_RE.sub("", cleaned)
    cleaned = DISALLOWED_CONTROL_RE.sub("", cleaned)
    cleaned = cleaned.strip()
    if max_length is not None and len(cleaned) > max_length:
        cleaned = cleaned[:max_length]
    return cleaned


def detect_prompt_injection(value: str) -> list[str]:
    """Return matched prompt-injection phrases found inside untrusted user input."""
    matches: list[str] = []
    if DELIMITER_ESCAPE_RE.search(value):
        matches.append("delimiter_tag_breakout")
    for pattern in PROMPT_INJECTION_PATTERNS:
        m = pattern.search(value)
        if m:
            matches.append(m.group(0)[:80])
    return matches


def sanitize_for_llm_prompt(value: str, max_length: int = 6000) -> str:
    """Escape delimiter breakout tags before embedding user text into an LLM prompt."""
    sanitized = sanitize_untrusted_text(value, max_length=max_length)
    sanitized = DELIMITER_ESCAPE_RE.sub("[FILTERED_TAG]", sanitized)
    sanitized = sanitized.replace("<|", "[|").replace("|>", "|]")
    return sanitized


def redact_sensitive_keys(text: str) -> str:
    """Mask accidental API key or bearer tokens before logging or surfacing errors."""
    return SECRET_TOKEN_REDACT_RE.sub("[REDACTED_SECRET]", text)


def verify_constant_time_secret(provided: str | None, expected: str) -> bool:
    """Compare client secrets cleanly in constant time."""
    if not expected:
        return True
    if not provided:
        return False
    return hmac.compare_digest(provided.strip(), expected.strip())


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by client IP and bucket."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def reset(self) -> None:
        """Clear all recorded request timestamps (helpful in deterministic tests)."""
        with self._lock:
            self._buckets.clear()

    def check_and_consume(
        self,
        key: str,
        limit: int,
        window_seconds: int,
        now: float | None = None,
    ) -> tuple[bool, int, int]:
        """Record a request if under limit; returns (allowed, remaining, retry_after_sec)."""
        ts = now if now is not None else time.monotonic()
        cutoff = ts - max(1, window_seconds)

        with self._lock:
            queue = self._buckets[key]
            while queue and queue[0] <= cutoff:
                queue.popleft()

            if len(queue) >= max(1, limit):
                retry_after = max(1, int(window_seconds - (ts - queue[0])) + 1)
                return False, 0, retry_after

            queue.append(ts)
            remaining = max(0, limit - len(queue))
            return True, remaining, 0


rate_limiter = SlidingWindowRateLimiter()
