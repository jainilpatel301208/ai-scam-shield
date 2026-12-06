import pytest

from models.schemas import LLMScamAssessment, RuleFlag
from services.message_rule_engine import analyze_message_rules
from services.risk_scoring import ScoringConfig, build_unified_response


@pytest.mark.parametrize(
    "text,expected_flag",
    [
        ("Act now! Final warning within 2 hours before cancellation.", "urgency_words"),
        ("Your bank account will be blocked today due to non-compliance.", "threat_account_or_legal"),
        ("Update your PAN card KYC immediately to keep services active.", "kyc_update_lure"),
        ("Please share your 6-digit OTP and ATM PIN to verify refund.", "otp_pin_cvv_request"),
        ("Congratulations! You won Rs 25,00,000 in KBC lucky draw!", "prize_lottery_cashback"),
        ("Pay processing fee Rs 499 via Amazon gift card now.", "money_or_gift_card_request"),
        ("CBI cyber crime officer calling regarding your Aadhaar parcel.", "authority_impersonation"),
        ("Turant apna KYC update karein nahi to khata band ho jayega.", "kyc_update_lure"),
        ("आपका बैंक खाता आज बंद हो जाएगा, तुरंत ओटीपी साझा करें।", "otp_pin_cvv_request"),
    ],
)
def test_message_rule_engine_triggers_expected_flag(text: str, expected_flag: str) -> None:
    res = analyze_message_rules(text)
    flag_names = {flag.name for flag in res.triggered_flags}
    assert expected_flag in flag_names
    assert res.raw_score > 0


def test_rule_engine_defeats_zero_width_and_fullwidth_obfuscation() -> None:
    obfuscated = "Ｓｈａｒｅ your \u200bO\u200bT\u200bP immediately or \u200baccount will be blocked!"
    res = analyze_message_rules(obfuscated)
    flag_names = {flag.name for flag in res.triggered_flags}
    assert "otp_pin_cvv_request" in flag_names
    assert "threat_account_or_legal" in flag_names


def test_benign_messages_trigger_zero_rule_flags() -> None:
    benign_samples = [
        "Hi Mom, I will reach home by 7:30 PM tonight.",
        "Team standup moved to 11:00 AM in conference room B.",
        "Your dental appointment is confirmed for tomorrow at 4 PM.",
    ]
    for sample in benign_samples:
        res = analyze_message_rules(sample)
        assert res.triggered_flags == []
        assert res.raw_score == 0


def test_unified_scoring_consensus_and_boundary_behavior() -> None:
    flags = [
        RuleFlag(
            name="urgency_words",
            matched_text="within 2 hours",
            severity_weight=12,
            short_reason="Urgency pressure.",
        ),
        RuleFlag(
            name="otp_pin_cvv_request",
            matched_text="OTP",
            severity_weight=30,
            short_reason="Requests OTP.",
        ),
    ]
    assessment = LLMScamAssessment(
        scam_type="phishing",
        confidence=90,
        explanation="Asks for OTP with urgency.",
        red_flags=[],
        recommended_actions=["Do not share OTP."],
        provider="fallback",
        used_fallback=True,
    )
    unified = build_unified_response(
        channel="message",
        content="Share OTP within 2 hours",
        flags=flags,
        raw_score=42,
        llm_assessment=assessment,
        config=ScoringConfig(rule_weight=0.55, llm_weight=0.45, rule_saturation=85),
    )
    assert unified.risk_level == "Suspicious"
    assert unified.final_risk_score == 68
    assert unified.score_breakdown.false_positive_adjustments == []
