import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient

from main import app


class TestMessageAnalysisEndpoint(unittest.TestCase):
    """Tests for POST /api/analyze/message unified response and rule engine."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_benign_message_returns_safe_and_no_flags(self) -> None:
        response = self.client.post(
            "/api/analyze/message",
            json={"message": "Hey, are we still meeting for coffee at 3pm today?"},
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["channel"], "message")
        self.assertEqual(data["risk_level"], "Safe")
        self.assertLessEqual(data["final_risk_score"], 30)
        self.assertEqual(data["rule_engine"]["triggered_flags"], [])
        self.assertEqual(data["rule_engine"]["raw_score"], 0)

    def test_blank_message_rejected(self) -> None:
        response = self.client.post(
            "/api/analyze/message",
            json={"message": "   \n  "},
        )
        self.assertEqual(response.status_code, 422)

    def test_courier_phishing_message_triggers_expected_rules(self) -> None:
        response = self.client.post(
            "/api/analyze/message",
            json={
                "sender": "+18445550192",
                "message": (
                    "USPS: Your parcel is held due to an unpaid customs fee. "
                    "Pay within 24 hours at https://usps-customs-fee.support/track"
                ),
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        rule_block = data["rule_engine"]
        flags = {flag["name"]: flag for flag in rule_block["triggered_flags"]}

        self.assertIn("authority_impersonation", flags)
        self.assertIn("money_or_gift_card_request", flags)
        self.assertIn("urgency_words", flags)
        self.assertIn("suspicious_link", flags)
        self.assertEqual(data["risk_level"], "Dangerous")
        self.assertGreaterEqual(data["final_risk_score"], 70)
        self.assertEqual(
            rule_block["raw_score"],
            sum(flag["severity_weight"] for flag in rule_block["triggered_flags"]),
        )
        for flag in rule_block["triggered_flags"]:
            self.assertTrue(flag["matched_text"])
            self.assertGreater(flag["severity_weight"], 0)
            self.assertTrue(flag["short_reason"])

    def test_bank_otp_and_threat_detection(self) -> None:
        response = self.client.post(
            "/api/analyze/message",
            json={
                "message": (
                    "Chase Fraud Department: Your account will be blocked immediately. "
                    "Share your OTP and CVV to stop legal action."
                ),
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        names = {flag["name"] for flag in data["rule_engine"]["triggered_flags"]}

        self.assertIn("authority_impersonation", names)
        self.assertIn("threat_account_or_legal", names)
        self.assertIn("urgency_words", names)
        self.assertIn("otp_pin_cvv_request", names)
        self.assertEqual(data["risk_level"], "Dangerous")

    def test_prize_gift_card_and_shortener_detection(self) -> None:
        response = self.client.post(
            "/api/analyze/message",
            json={
                "message": (
                    "Congratulations you won the mega lottery jackpot! "
                    "Send a Google Play card to claim your prize at bit.ly/win999"
                ),
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        names = {flag["name"] for flag in data["rule_engine"]["triggered_flags"]}

        self.assertIn("prize_lottery_cashback", names)
        self.assertIn("money_or_gift_card_request", names)
        self.assertIn("suspicious_link", names)

    def test_police_and_government_impersonation_and_ip_link(self) -> None:
        response = self.client.post(
            "/api/analyze/message",
            json={
                "message": (
                    "IRS & Cyber Crime notice: Arrest warrant issued for tax evasion. "
                    "Pay the fine at http://192.168.10.44/settle"
                ),
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        names = {flag["name"] for flag in data["rule_engine"]["triggered_flags"]}

        self.assertIn("authority_impersonation", names)
        self.assertIn("threat_account_or_legal", names)
        self.assertIn("money_or_gift_card_request", names)
        self.assertIn("suspicious_link", names)


if __name__ == "__main__":
    unittest.main()
