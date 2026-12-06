import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from main import app
from models.schemas import (
    DetailedRuleFlag,
    LLMScamAssessment,
    ParsedEmailSummary,
    RedFlagSnippet,
    RuleFlag,
    SslCheckSummary,
    UrlChecksSummary,
    WhoisCheckSummary,
    RedirectCheckSummary,
)
from services.risk_scoring import ScoringConfig, build_unified_response


class TestRiskScoring(unittest.TestCase):
    """Tests for weighted risk scoring, thresholds, and false-positive reduction."""

    def test_weighted_formula_and_configurable_weights(self) -> None:
        flags = [
            RuleFlag(
                name="urgency_words",
                matched_text="immediately",
                severity_weight=12,
                short_reason="Urgency pressure.",
            ),
            RuleFlag(
                name="suspicious_link",
                matched_text="https://evil.xyz",
                severity_weight=25,
                short_reason="Suspicious TLD.",
            ),
        ]
        llm = LLMScamAssessment(
            scam_type="phishing",
            confidence=80,
            explanation="Looks like phishing.",
            red_flags=[RedFlagSnippet(snippet="https://evil.xyz", reason="Untrusted domain.")],
            recommended_actions=["Do not click."],
            provider="gemini",
            used_fallback=False,
        )

        # raw_score = 37, saturation = 100 -> normalized_rule = 37.0
        # rule_weight = 0.8, llm_weight = 0.2 -> 0.8 * 37 + 0.2 * 80 = 29.6 + 16 = 45.6 -> 46
        custom_cfg = ScoringConfig(rule_weight=0.8, llm_weight=0.2, rule_saturation=100)
        res = build_unified_response(
            channel="message",
            content="Act immediately: https://evil.xyz",
            flags=flags,
            raw_score=37,
            llm_assessment=llm,
            config=custom_cfg,
        )
        self.assertEqual(res.final_risk_score, 46)
        self.assertEqual(res.risk_level, "Suspicious")
        self.assertEqual(res.score_breakdown.rule_weight, 0.8)
        self.assertEqual(res.score_breakdown.llm_weight, 0.2)

    def test_risk_level_boundaries(self) -> None:
        llm_phish = LLMScamAssessment(
            scam_type="phishing",
            confidence=30,
            explanation="Mild suspicion.",
            red_flags=[],
            recommended_actions=["Verify."],
        )
        cfg = ScoringConfig(rule_weight=0.0, llm_weight=1.0)

        safe_res = build_unified_response("message", "hi", [], 0, llm_phish.model_copy(update={"confidence": 30}), config=cfg)
        self.assertEqual(safe_res.final_risk_score, 30)
        self.assertEqual(safe_res.risk_level, "Safe")

        susp_low = build_unified_response("message", "hi", [], 0, llm_phish.model_copy(update={"confidence": 31}), config=cfg)
        self.assertEqual(susp_low.final_risk_score, 31)
        self.assertEqual(susp_low.risk_level, "Suspicious")

        susp_high = build_unified_response("message", "hi", [], 0, llm_phish.model_copy(update={"confidence": 69}), config=cfg)
        self.assertEqual(susp_high.final_risk_score, 69)
        self.assertEqual(susp_high.risk_level, "Suspicious")

        danger = build_unified_response("message", "hi", [], 0, llm_phish.model_copy(update={"confidence": 70}), config=cfg)
        self.assertEqual(danger.final_risk_score, 70)
        self.assertEqual(danger.risk_level, "Dangerous")

    def test_genuine_bank_alert_without_links_or_otp_reduced_to_safe(self) -> None:
        # Realistic bank SMS triggers authority_impersonation, which alone shouldn't score Dangerous/Suspicious
        flags = [
            RuleFlag(
                name="authority_impersonation",
                matched_text="HDFC",
                severity_weight=18,
                short_reason="Mentions HDFC Bank.",
            )
        ]
        fallback_llm = LLMScamAssessment(
            scam_type="phishing",
            confidence=48,
            explanation="Mentions HDFC.",
            red_flags=[],
            recommended_actions=["Verify."],
            provider="fallback",
            used_fallback=True,
        )
        msg = "HDFC Bank: Rs. 1,450.00 debited from card ending 4821 at Amazon. Available balance: Rs. 24,500."
        res = build_unified_response("message", msg, flags, 18, fallback_llm)

        self.assertLessEqual(res.final_risk_score, 25)
        self.assertEqual(res.risk_level, "Safe")
        self.assertEqual(res.scam_type, "safe")
        self.assertIn("genuine_alert_without_links_or_otp", res.score_breakdown.false_positive_adjustments)

    def test_trusted_official_domain_discounted_on_url_and_email(self) -> None:
        llm = LLMScamAssessment(
            scam_type="safe",
            confidence=85,
            explanation="Official domain.",
            red_flags=[],
            recommended_actions=["Proceed safely."],
            provider="gemini",
            used_fallback=False,
        )
        url_res = build_unified_response(
            channel="url",
            content="https://www.hdfcbank.com",
            flags=[],
            raw_score=0,
            llm_assessment=llm,
            url="https://www.hdfcbank.com",
            url_hostname="www.hdfcbank.com",
            url_checks=UrlChecksSummary(
                whois=WhoisCheckSummary(status="ok", domain_age_days=5000),
                ssl=SslCheckSummary(status="valid"),
                redirects=RedirectCheckSummary(status="ok", hops=0, chain=["https://www.hdfcbank.com"]),
            ),
        )
        self.assertEqual(url_res.risk_level, "Safe")
        self.assertIn("trusted_official_domain", url_res.score_breakdown.false_positive_adjustments)

        email_res = build_unified_response(
            channel="email",
            content="Dear Customer, your monthly statement is ready.",
            flags=[
                DetailedRuleFlag(
                    name="generic_greeting",
                    matched_text="Dear Customer",
                    severity="low",
                    severity_weight=10,
                    short_reason="Generic greeting.",
                )
            ],
            raw_score=10,
            llm_assessment=llm,
            parsed_email=ParsedEmailSummary(
                sender_domain="sbi.co.in",
                spf_result="pass",
                dkim_result="pass",
                dmarc_result="pass",
            ),
        )
        self.assertEqual(email_res.risk_level, "Safe")
        self.assertIn("verified_email_domain_or_auth", email_res.score_breakdown.false_positive_adjustments)

    def test_critical_exploit_flag_blocks_false_positive_discount(self) -> None:
        flags = [
            RuleFlag(
                name="authority_impersonation",
                matched_text="SBI",
                severity_weight=18,
                short_reason="Mentions SBI.",
            ),
            RuleFlag(
                name="otp_pin_cvv_request",
                matched_text="Share OTP",
                severity_weight=30,
                short_reason="Asks for OTP.",
            ),
        ]
        llm = LLMScamAssessment(
            scam_type="KYC fraud",
            confidence=90,
            explanation="Requests OTP.",
            red_flags=[],
            recommended_actions=["Never share OTP."],
            provider="gemini",
            used_fallback=False,
        )
        res = build_unified_response("message", "SBI: Share OTP immediately.", flags, 48, llm)
        self.assertEqual(res.score_breakdown.false_positive_adjustments, [])
        self.assertEqual(res.risk_level, "Dangerous")
        self.assertGreaterEqual(res.final_risk_score, 70)

    def test_all_three_endpoints_share_identical_top_level_schema(self) -> None:
        client = TestClient(app)
        expected_keys = {
            "channel",
            "final_risk_score",
            "risk_level",
            "scam_type",
            "confidence",
            "explanation",
            "red_flags",
            "recommended_actions",
            "rule_engine",
            "score_breakdown",
            "ai_provider",
            "used_fallback",
            "detected_language",
            "response_language",
            "related_scams",
            "details",
        }
        with (
            patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[]),
            patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
            patch("services.url_analyzer._check_whois_age", new=AsyncMock(return_value=WhoisCheckSummary(status="ok", domain_age_days=800))),
            patch("services.url_analyzer._check_ssl", new=AsyncMock(return_value=SslCheckSummary(status="valid"))),
            patch("services.url_analyzer._check_redirect_chain", new=AsyncMock(return_value=RedirectCheckSummary(status="ok", hops=0, chain=["https://amazon.in"]))),
        ):
            r_msg = client.post("/api/analyze/message", json={"message": "Hello there"}).json()
            r_url = client.post("/api/analyze/url", json={"url": "https://amazon.in"}).json()
            r_eml = client.post("/api/analyze/email", json={"subject": "Hello", "body": "Just checking in"}).json()

        self.assertEqual(set(r_msg.keys()), expected_keys)
        self.assertEqual(set(r_url.keys()), expected_keys)
        self.assertEqual(set(r_eml.keys()), expected_keys)


if __name__ == "__main__":
    unittest.main()
