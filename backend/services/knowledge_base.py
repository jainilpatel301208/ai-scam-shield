from functools import lru_cache
import json
from pathlib import Path
from typing import Sequence

from models.schemas import ResponseLanguage, ScamKnowledgeAdvisory, UnifiedFlagItem

KB_FILE_PATH = Path(__file__).resolve().parent.parent / "data" / "scam_knowledge_base.json"


@lru_cache(maxsize=1)
def load_raw_knowledge_base() -> tuple[dict, ...]:
    """Load the India-specific scam knowledge base JSON from disk once."""
    with KB_FILE_PATH.open("r", encoding="utf-8") as handle:
        entries = json.load(handle)
    return tuple(entries)


def _format_advisory(entry: dict, language: ResponseLanguage) -> ScamKnowledgeAdvisory:
    """Format a knowledge-base entry into the requested response language."""
    use_hi = language == "hi"
    return ScamKnowledgeAdvisory(
        id=entry["id"],
        name=entry.get("name_hi") if use_hi and entry.get("name_hi") else entry["name"],
        how_it_works=(
            entry.get("how_it_works_hi")
            if use_hi and entry.get("how_it_works_hi")
            else entry["how_it_works"]
        ),
        warning_signs=(
            entry.get("warning_signs_hi")
            if use_hi and entry.get("warning_signs_hi")
            else entry["warning_signs"]
        ),
        what_to_do=(
            entry.get("what_to_do_hi")
            if use_hi and entry.get("what_to_do_hi")
            else entry["what_to_do"]
        ),
    )


def list_scam_knowledge(language: ResponseLanguage = "en") -> list[ScamKnowledgeAdvisory]:
    """Return all India-specific scam advisories in the requested language."""
    return [_format_advisory(entry, language) for entry in load_raw_knowledge_base()]


def match_scam_knowledge(
    content: str,
    scam_type: str,
    flags: Sequence[UnifiedFlagItem],
    risk_level: str,
    language: ResponseLanguage = "en",
    limit: int = 2,
) -> list[ScamKnowledgeAdvisory]:
    """Match the most relevant India-specific scam guides for risky or suspicious results."""
    if risk_level == "Safe" and scam_type == "safe" and not flags:
        return []

    lowered = content.lower()
    flag_names = {flag.name for flag in flags}
    scored: list[tuple[int, int, dict]] = []

    for idx, entry in enumerate(load_raw_knowledge_base()):
        score = 0
        keyword_hits = 0
        for kw in entry.get("keywords", ()):
            if kw.lower() in lowered:
                keyword_hits += 1
                score += 5 if " " in kw or len(kw) >= 6 else 3

        flag_hits = sum(1 for fname in entry.get("related_flags", ()) if fname in flag_names)
        score += flag_hits * 3

        if scam_type in entry.get("related_scam_types", ()):
            score += 2

        # Require at least one keyword or flag hit so unrelated entries aren't attached arbitrarily
        if keyword_hits > 0 or flag_hits > 0:
            scored.append((score, -idx, entry))

    if not scored:
        return []

    scored.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return [_format_advisory(entry, language) for _, _, entry in scored[:limit]]
