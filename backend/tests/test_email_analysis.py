import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient

from main import app


class TestEmailAnalysisEndpoint(unittest.TestCase):
    """Tests for POST /api/analyze/email unified response."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_legitimate_email_returns_safe_and_zero_flags(self) -> None:
        raw = (
            'From: "HDFC Bank" <alerts@hdfcbank.com>\r\n'
            'Reply-To: support@hdfcbank.com\r\n'
            'Subject: Monthly e-statement for your account\r\n'
            'Authentication-Results: mx.google.com; spf=pass; dkim=pass; dmarc=pass\r\n'
            '\r\n'
            'Hi Aarav,\r\n'
            'Your statement is ready. Visit <a href="https://www.hdfcbank.com/login">https://www.hdfcbank.com/login</a>.\r\n'
        )
        resp = self.client.post("/api/analyze/email", json={"raw_email": raw})
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["channel"], "email")
        self.assertEqual(data["risk_level"], "Safe")
        self.assertEqual(data["rule_engine"]["triggered_flags"], [])
        self.assertEqual(data["rule_engine"]["raw_score"], 0)
        parsed = data["details"]["parsed_email"]
        self.assertEqual(parsed["sender_domain"], "hdfcbank.com")
        self.assertEqual(parsed["spf_result"], "pass")

    def test_empty_payload_rejected(self) -> None:
        resp = self.client.post("/api/analyze/email", json={"raw_email": "   "})
        self.assertEqual(resp.status_code, 422)

    def test_phishing_raw_email_triggers_all_seven_categories(self) -> None:
        raw = (
            'From: "SBI Security" <alert@gmail.com>\r\n'
            'Reply-To: collector@evil-mailer.xyz\r\n'
            'Subject: URGENT: Action required - account suspended within 24 hours\r\n'
            'Authentication-Results: mx.example.com; spf=fail; dkim=fail; dmarc=fail\r\n'
            'MIME-Version: 1.0\r\n'
            'Content-Type: multipart/mixed; boundary="BOUNDARY123"\r\n'
            '\r\n'
            '--BOUNDARY123\r\n'
            'Content-Type: text/html; charset="utf-8"\r\n'
            '\r\n'
            '<html><body>\r\n'
            '<p>Dear Valued Customer,</p>\r\n'
            '<p>Verify now at <a href="https://sbi-kyc-update.xyz/login">https://www.sbi.co.in/verify</a>.</p>\r\n'
            '</body></html>\r\n'
            '--BOUNDARY123\r\n'
            'Content-Type: application/octet-stream; name="statement_2026.pdf.exe"\r\n'
            'Content-Disposition: attachment; filename="statement_2026.pdf.exe"\r\n'
            '\r\n'
            'MZ...\r\n'
            '--BOUNDARY123--\r\n'
        )
        resp = self.client.post("/api/analyze/email", json={"raw_email": raw})
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        rule_block = data["rule_engine"]
        names = {f["name"] for f in rule_block["triggered_flags"]}

        self.assertIn("display_name_domain_mismatch", names)
        self.assertIn("reply_to_mismatch", names)
        self.assertIn("auth_header_failure", names)
        self.assertIn("urgent_subject_line", names)
        self.assertIn("generic_greeting", names)
        self.assertIn("double_extension_attachment", names)
        self.assertIn("mismatched_link_text", names)
        self.assertEqual(data["risk_level"], "Dangerous")

        parsed = data["details"]["parsed_email"]
        self.assertEqual(parsed["sender_display_name"], "SBI Security")
        self.assertEqual(parsed["sender_address"], "alert@gmail.com")
        self.assertEqual(parsed["reply_to_address"], "collector@evil-mailer.xyz")
        self.assertEqual(parsed["spf_result"], "fail")
        self.assertEqual(parsed["dkim_result"], "fail")
        self.assertEqual(parsed["dmarc_result"], "fail")
        self.assertIn("statement_2026.pdf.exe", parsed["attachments"])
        self.assertEqual(
            rule_block["raw_score"],
            sum(f["severity_weight"] for f in rule_block["triggered_flags"]),
        )

    def test_structured_fields_and_markdown_link_mismatch(self) -> None:
        resp = self.client.post(
            "/api/analyze/email",
            json={
                "sender": '"admin@paypal.com" <attacker@random-host.top>',
                "subject": "Final notice: unusual sign-in detected",
                "body": (
                    "Dear Customer,\n"
                    "See invoice_copy.docx.scr and confirm via "
                    "[https://paypal.com/security](https://paypal-verify.top/auth)"
                ),
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}

        self.assertIn("display_name_domain_mismatch", names)
        self.assertIn("urgent_subject_line", names)
        self.assertIn("generic_greeting", names)
        self.assertIn("double_extension_attachment", names)
        self.assertIn("mismatched_link_text", names)


if __name__ == "__main__":
    unittest.main()
