import unittest
from unittest.mock import AsyncMock, patch
import xml.etree.ElementTree as ET

from fastapi.testclient import TestClient

from main import app
from models.schemas import RedirectCheckSummary, SslCheckSummary, WhoisCheckSummary


class TestBotWebhooks(unittest.TestCase):
    """Tests for Telegram and WhatsApp bot webhooks and Chrome extension CORS."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_chrome_extension_origin_allowed_by_cors(self) -> None:
        ext_origin = "chrome-extension://abcdefghijklmnopqrstuvwxyzabcdef"
        resp = self.client.options(
            "/api/analyze/url",
            headers={
                "Origin": ext_origin,
                "Access-Control-Request-Method": "POST",
            },
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("access-control-allow-origin"), ext_origin)

    def test_telegram_webhook_analyzes_forwarded_scam_and_hindi_input(self) -> None:
        with (
            patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
            patch(
                "services.url_analyzer._check_whois_age",
                new=AsyncMock(return_value=WhoisCheckSummary(status="ok", domain_age_days=10, created_at="2026-11-26")),
            ),
            patch(
                "services.url_analyzer._check_ssl",
                new=AsyncMock(return_value=SslCheckSummary(status="valid", issuer="Let's Encrypt", expires_at="2027-01-01")),
            ),
            patch(
                "services.url_analyzer._check_redirect_chain",
                new=AsyncMock(return_value=RedirectCheckSummary(status="ok", hops=0, chain=["https://sbi-kyc-update.xyz"])),
            ),
        ):
            resp = self.client.post(
                "/api/webhooks/telegram",
                json={
                    "update_id": 1001,
                    "message": {
                        "chat": {"id": 998877},
                        "text": "URGENT: Your SBI KYC is suspended today. Share OTP and update at https://sbi-kyc-update.xyz",
                    },
                },
            )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertEqual(data["chat_id"], 998877)
        self.assertEqual(data["risk_level"], "Dangerous")
        self.assertGreaterEqual(data["risk_score"], 70)
        self.assertIn("AI Scam Shield Verdict:", data["reply_text"])
        self.assertIn("What to do:", data["reply_text"])
        self.assertIn("1930", data["reply_text"])

        hi_resp = self.client.post(
            "/api/webhooks/telegram",
            json={
                "update_id": 1002,
                "message": {
                    "chat": {"id": 998877},
                    "text": "तुरंत अपना ओटीपी भेजें नहीं तो आपका बैंक खाता आज बंद हो जाएगा।",
                },
            },
        )
        self.assertEqual(hi_resp.status_code, 200)
        hi_data = hi_resp.json()
        self.assertIn("AI Scam Shield जांच:", hi_data["reply_text"])
        self.assertIn("1930", hi_data["reply_text"])

    def test_telegram_webhook_secret_validation(self) -> None:
        with patch("config.settings.telegram_webhook_secret", "super-secret-token"):
            denied = self.client.post(
                "/api/webhooks/telegram",
                json={"message": {"chat": {"id": 1}, "text": "/start"}},
            )
            self.assertEqual(denied.status_code, 403)

            allowed = self.client.post(
                "/api/webhooks/telegram",
                headers={"X-Telegram-Bot-Api-Secret-Token": "super-secret-token"},
                json={"message": {"chat": {"id": 1}, "text": "/start"}},
            )
            self.assertEqual(allowed.status_code, 200)
            self.assertIn("AI Scam Shield Bot is ready", allowed.json()["reply_text"])

    def test_whatsapp_twilio_twiml_and_meta_cloud_webhooks(self) -> None:
        verify_resp = self.client.get(
            "/api/webhooks/whatsapp",
            params={
                "hub.mode": "subscribe",
                "hub.verify_token": "ai-scam-shield-verify",
                "hub.challenge": "CHALLENGE_42",
            },
        )
        self.assertEqual(verify_resp.status_code, 200)
        self.assertEqual(verify_resp.text, "CHALLENGE_42")

        twilio_resp = self.client.post(
            "/api/webhooks/whatsapp",
            data={
                "From": "whatsapp:+919876543210",
                "Body": "Congratulations! You won KBC lottery Rs 25 lakh. Pay processing fee via gift card urgently.",
            },
        )
        self.assertEqual(twilio_resp.status_code, 200)
        self.assertIn("application/xml", twilio_resp.headers["content-type"])
        root = ET.fromstring(twilio_resp.text)
        self.assertEqual(root.tag, "Response")
        msg_text = root.findtext("Message") or ""
        self.assertIn("AI Scam Shield Verdict:", msg_text)
        self.assertIn("1930", msg_text)

        meta_resp = self.client.post(
            "/api/webhooks/whatsapp",
            json={
                "entry": [
                    {
                        "changes": [
                            {
                                "value": {
                                    "messages": [
                                        {
                                            "from": "919876543210",
                                            "text": {"body": "Hi, are we meeting at 5 PM for coffee?"},
                                        }
                                    ]
                                }
                            }
                        ]
                    }
                ]
            },
        )
        self.assertEqual(meta_resp.status_code, 200)
        meta_data = meta_resp.json()
        self.assertEqual(meta_data["risk_level"], "Safe")
        self.assertEqual(meta_data["from"], "919876543210")
