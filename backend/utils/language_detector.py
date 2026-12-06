import re
from typing import Literal

DetectedLanguage = Literal["en", "hi", "hinglish"]
ResponseLanguage = Literal["en", "hi"]

DEVANAGARI_CHAR_RE = re.compile(r"[\u0900-\u097F]")

# Distinct Romanized Hindi / Hinglish tokens (chosen to avoid colliding with pure English words)
HINGLISH_MARKERS = frozenset({
    "aapka",
    "aapke",
    "aapki",
    "apka",
    "apna",
    "abhi",
    "avashyak",
    "batao",
    "bataye",
    "batayein",
    "bheje",
    "bhejo",
    "bhej",
    "bhugtan",
    "bijli",
    "chalu",
    "chetavni",
    "dawa",
    "dhanyawad",
    "fatafat",
    "gaya",
    "gayi",
    "ghante",
    "girftari",
    "hai",
    "hain",
    "ho",
    "hoga",
    "hogi",
    "inaam",
    "inam",
    "jama",
    "jaldi",
    "jaankari",
    "jankari",
    "jari",
    "jeeta",
    "jeete",
    "jeeto",
    "kabhi",
    "kaise",
    "kanooni",
    "kare",
    "karein",
    "karo",
    "karwaye",
    "karwayen",
    "kat",
    "khata",
    "khatam",
    "kripaya",
    "kripya",
    "lagi",
    "lagta",
    "liya",
    "liye",
    "mauka",
    "mila",
    "milega",
    "muft",
    "nahi",
    "nakad",
    "niche",
    "paise",
    "paisa",
    "prapt",
    "rupaye",
    "rupee",
    "samapt",
    "samay",
    "sarkari",
    "seema",
    "shulk",
    "surakshit",
    "thana",
    "turant",
    "uphar",
    "vibhag",
    "yojana",
    "zaroori",
})

LATIN_WORD_RE = re.compile(r"[a-z]{2,}", re.IGNORECASE)


def detect_input_language(text: str) -> DetectedLanguage:
    """Detect whether input text is English, Devanagari Hindi, or Romanized Hinglish."""
    if not text or not text.strip():
        return "en"

    devanagari_count = len(DEVANAGARI_CHAR_RE.findall(text))
    if devanagari_count >= 3:
        return "hi"

    tokens = [tok.lower() for tok in LATIN_WORD_RE.findall(text)]
    if not tokens:
        return "en"

    hinglish_hits = sum(1 for tok in tokens if tok in HINGLISH_MARKERS)
    if hinglish_hits >= 2 or (hinglish_hits == 1 and len(tokens) <= 8):
        return "hinglish"

    return "en"
