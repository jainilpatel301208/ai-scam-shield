from dataclasses import dataclass
import re

from models.schemas import MessageAnalyzeResponse, RuleFlag
from utils.security import sanitize_untrusted_text
from utils.text_patterns import detect_suspicious_links


@dataclass(frozen=True)
class PatternRule:
    """Data-driven regex rule definition for message scam detection."""

    name: str
    severity_weight: int
    short_reason: str
    patterns: tuple[re.Pattern[str], ...]


PATTERN_RULES: tuple[PatternRule, ...] = (
    PatternRule(
        name="urgency_words",
        severity_weight=12,
        short_reason="Uses artificial time pressure to rush you before verifying the claim.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"urgent(?:ly)?|immediately|right away|act now|asap|"
                r"final notice|final warning|last chance|time sensitive|"
                r"respond now|do not delay|don't delay|"
                r"(?:expires?|within)\s+(?:today|tonight|soon|\d+\s+(?:min(?:ute)?s?|hours?|hrs?))|"
                r"turant|jaldi|fatafat|abhi\s+kare(?:in)?|aakhri\s+mauka|antim\s+chetavni|"
                r"\d+\s+ghante(?:\s+ke\s+andar|\s+mein)?|samay\s+seema"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:तुरंत|जल्दी|तत्काल|अंतिम\s+चेतावनी|आखिरी\s+मौका|\d+\s+घंटे(?:\s+में|\s+के\s+अंदर)?)"
            ),
        ),
    ),
    PatternRule(
        name="threat_account_or_legal",
        severity_weight=22,
        short_reason="Uses fear of account lockout, suspension, or legal action to force compliance.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"account\s+(?:will be\s+|has been\s+|is\s+)?(?:blocked|suspended|frozen|locked|closed|terminated|deactivated|restricted)|"
                r"suspend(?:ed)?\s+(?:your\s+)?account|"
                r"legal action|arrest warrant|warrant\s+(?:for|of)\s+arrest|"
                r"lawsuit|court summons|criminal charges|prosecution|"
                r"police complaint|tax evasion|"
                r"seize(?:d)?\s+(?:your\s+)?(?:assets|funds|account)|"
                r"permanently\s+(?:ban(?:ned)?|disabl(?:ed)?|clos(?:ed)?)|"
                r"khata\s+(?:band|block|suspend)|account\s+band|sim\s+band|"
                r"bijli\s+(?:connection\s+)?kat|electricity\s+(?:connection\s+)?(?:will be\s+)?(?:cut|disconnected)|power\s+(?:cut|disconnection)|"
                r"digital\s+arrest|kanooni\s+karwai|girftari|warrant\s+jari"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:खाता\s+(?:बंद|ब्लॉक|सस्पेंड)|सिम\s+बंद|बिजली\s+कट|डिजिटल\s+अरेस्ट|कानूनी\s+कार्रवाई|गिरफ्तारी|वारंट\s+जारी)"
            ),
        ),
    ),
    PatternRule(
        name="kyc_update_lure",
        severity_weight=24,
        short_reason="Pressures you to complete an urgent KYC, PAN, or Aadhaar update via an unverified link.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"(?:update|complete|verify|pending|expired?)\s+(?:your\s+)?(?:e-?)?kyc|"
                r"(?:e-?)?kyc\s+(?:update|verification|pending|expired?|suspended|karwaye(?:n)?|kare(?:in)?)|"
                r"re-?kyc|"
                r"(?:pan|aadhaar)\s+(?:card\s+)?(?:update|kyc|link\s+kare(?:in)?)"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:केवाईसी\s+(?:अपडेट|पूरा|सत्यापित|करें|करवाएं)|पैन\s+कार्ड\s+अपडेट|आधार\s+अपडेट)"
            ),
        ),
    ),
    PatternRule(
        name="otp_pin_cvv_request",
        severity_weight=30,
        short_reason="Requests a one-time passcode, PIN, CVV, or password that legitimate teams never ask for.",
        patterns=(
            re.compile(
                r"\b(?:otp|one[- ]time[- ]pass(?:word|code)|cvv|cvc|atm pin|m-?pin|upi pin)\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"\b(?:share|send|provide|enter|confirm|verify|reply with|tell(?:\s+us)?|give(?:\s+us)?)"
                r"[^.!?\n]{0,35}\b(?:pin|passcode|password|verification code|security code|6[- ]digit code)\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"\byour\s+(?:pin|cvv|otp|passcode|security code|verification code)\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"\b(?:otp|pin|cvv)\s+(?:bhejo|bheje(?:in)?|batao|bataye(?:in)?|share\s+kare(?:in)?)\b",
                re.IGNORECASE,
            ),
            re.compile(r"(?:ओटीपी|एटीएम\s+पिन|सीवीवी|पिन\s+(?:बताएं|भेजें|साझा\s+करें))"),
        ),
    ),
    PatternRule(
        name="prize_lottery_cashback",
        severity_weight=20,
        short_reason="Promises unexpected prizes, lottery winnings, or cashback rewards to lure engagement.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"you(?:'ve| have)?\s+won|winner|lottery|jackpot|lucky draw|sweepstakes|"
                r"prize money|cashback|free gift|gift voucher|guaranteed\s+(?:\d+%\s+)?(?:profit|returns?|payout)|"
                r"earn\s+(?:rs\.?|inr|\$)?\s*[\d,]+\s+(?:daily|per\s+day)|"
                r"selected to receive|claim\s+(?:your\s+)?(?:prize|reward|bonus|winnings|cashback)|"
                r"ina?am\s+(?:jeeta|jeete|mila)|bumper\s+ina?am|lottery\s+lagi|kbc\s+lottery|muft\s+gift"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:इनाम\s+(?:जीता|जीते|मिला)|लॉटरी\s+लगी|लॉटरी\s+जीती|बंपर\s+इनाम|कैशबैक|मुफ्त\s+उपहार)"
            ),
        ),
    ),
    PatternRule(
        name="money_or_gift_card_request",
        severity_weight=28,
        short_reason="Asks for money transfers, upfront fees, cryptocurrency, or untraceable gift cards.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"send money|wire transfer|western union|moneygram|"
                r"gift\s*cards?|itunes card|google play card|apple card|amazon gift card|steam card|prepaid card|"
                r"(?:processing|customs|delivery|release|clearance|registration|advance|security|prepaid)\s+(?:registration\s+)?(?:fee|deposit)|"
                r"pay\s+(?:the\s+)?(?:fee|fine|penalty|tax)|"
                r"transfer\s+(?:funds|money|(?:rs\.?|inr|\$)\s*[\d,]+)|"
                r"unlock\s+(?:salary|winnings|returns)|"
                r"upi\s+(?:id|transfer|payment)|"
                r"send\s+(?:btc|bitcoin|eth|usdt|crypto)|"
                r"(?:paise|rupaye)\s+(?:bhejo|bheje(?:in)?|transfer\s+kare(?:in)?)|"
                r"(?:processing\s+)?shulk\s+jama|fee\s+jama\s+kare(?:in)?|bhugtan\s+kare(?:in)?"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:पैसे\s+भेजें|रुपये\s+भेजें|शुल्क\s+जमा|प्रोसेसिंग\s+फीस|भुगतान\s+करें|गिफ्ट\s+कार्ड)"
            ),
        ),
    ),
    PatternRule(
        name="authority_impersonation",
        severity_weight=18,
        short_reason="Claims to be a bank, police unit, courier, or government agency to gain false trust.",
        patterns=(
            re.compile(
                r"\b(?:"
                r"chase|bank of america|wells fargo|citibank|hsbc|barclays|lloyds|"
                r"hdfc|icici|sbi|state bank|axis bank|kotak|paypal|venmo|zelle|cash\s*app|"
                r"fraud department|card services|your bank|"
                r"police|fbi|cia|dea|cyber\s*crime|cyber\s*cell|law enforcement|sheriff|interpol|crime branch|"
                r"usps|fedex|ups|dhl|royal mail|canada post|australia post|india post|bluedart|delhivery|courier service|postal service|"
                r"irs|hmrc|social security|ssa|income tax|tax department|government|ministry of|immigration|uscis|dmv|medicare|nhs|uidai|aadhaar|customs department|"
                r"trai|cbi|narcotics|customer\s+care|sarkari\s+yojana|police\s+thana|bhartiya\s+dak|rbi|sebi"
                r")\b",
                re.IGNORECASE,
            ),
            re.compile(
                r"(?:भारतीय\s+स्टेट\s+बैंक|सरकारी\s+योजना|पुलिस|साइबर\s+(?:क्राइम|सेल)|आयकर\s+विभाग|भारतीय\s+डाक)"
            ),
        ),
    ),
)


def _collect_rule_matches(rule: PatternRule, text: str) -> list[str]:
    """Return unique matched substrings for a PatternRule while preserving input order."""
    seen_lower: set[str] = set()
    matches: list[str] = []

    for pattern in rule.patterns:
        for match in pattern.finditer(text):
            snippet = " ".join(match.group(0).split())
            key = snippet.lower()
            if key not in seen_lower:
                seen_lower.add(key)
                matches.append(snippet)

    return matches


BENIGN_OTP_DELIVERY_RE = re.compile(
    r"(?:\b\d{4,8}\s+is\s+(?:the\s+|your\s+)?(?:one[- ]time[- ]pass(?:word|code)|otp)\b"
    r"|\byour\s+(?:otp|one[- ]time\s+pass(?:word|code))\s+(?:is|:)\s*\d{4,8}\b)"
    r"[\s\S]{0,160}\b(?:do\s+not|don't|never)\s+share\b",
    re.IGNORECASE,
)


def _is_benign_otp_delivery_sms(text: str, suspicious_urls: list[str]) -> bool:
    """Return True for RBI-style outgoing OTP SMS alerts that explicitly warn never to share."""
    if suspicious_urls or re.search(r"https?://", text, re.IGNORECASE):
        return False
    if not BENIGN_OTP_DELIVERY_RE.search(text):
        return False
    return not re.search(
        r"\b(?:share|send|provide|reply with|tell us|give us)\s+(?:the\s+|your\s+)?otp\b",
        text,
        re.IGNORECASE,
    )


def analyze_message_rules(message: str, sender: str | None = None) -> MessageAnalyzeResponse:
    """Evaluate a message (and optional sender) against rule-based scam indicators."""
    clean_message = sanitize_untrusted_text(message)
    clean_sender = sanitize_untrusted_text(sender, max_length=320) if sender else ""
    combined_text = f"{clean_sender}\n{clean_message}" if clean_sender else clean_message
    triggered_flags: list[RuleFlag] = []

    suspicious_urls, url_reasons = detect_suspicious_links(combined_text)
    benign_otp_sms = _is_benign_otp_delivery_sms(combined_text, suspicious_urls)

    for rule in PATTERN_RULES:
        if benign_otp_sms and rule.name in {"otp_pin_cvv_request", "authority_impersonation"}:
            continue
        matched = _collect_rule_matches(rule, combined_text)
        if matched:
            triggered_flags.append(
                RuleFlag(
                    name=rule.name,
                    matched_text=", ".join(matched),
                    severity_weight=rule.severity_weight,
                    short_reason=rule.short_reason,
                )
            )

    if suspicious_urls:
        reason_detail = "; ".join(url_reasons[:2])
        triggered_flags.append(
            RuleFlag(
                name="suspicious_link",
                matched_text=", ".join(suspicious_urls),
                severity_weight=25,
                short_reason=f"Contains a suspicious link ({reason_detail}).",
            )
        )

    raw_score = sum(flag.severity_weight for flag in triggered_flags)
    return MessageAnalyzeResponse(triggered_flags=triggered_flags, raw_score=raw_score)
