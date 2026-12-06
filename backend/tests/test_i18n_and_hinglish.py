import json
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from main import app
from services.llm_service import LLMAnalysisService
from utils.language_detector import detect_input_language


class TestI18nAndHinglishSupport(unittest.TestCase):
    """Tests for language detection, Hindi/Hinglish rule keywords, and Hindi LLM output."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)

    def test_language_detector_english_hindi_hinglish(self) -> None:
        self.assertEqual(
            detect_input_language("Hey, are we still meeting at 5pm today?"),
            "en",
        )
        self.assertEqual(
            detect_input_language("आपका बैंक खाता तुरंत बंद हो जाएगा, अभी केवाईसी अपडेट करें।"),
            "hi",
        )
        self.assertEqual(
            detect_input_language("Aapka SBI khata band ho jayega, turant KYC update karein"),
            "hinglish",
        )

    def test_hinglish_scam_keywords_detected_by_rules_engine(self) -> None:
        with patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[]):
            resp = self.client.post(
                "/api/analyze/message",
                json={
                    "message": (
                        "Aapne KBC lottery mein inaam jeeta hai! "
                        "Turant KYC update karein warna khata band ho jayega. OTP bhejo."
                    ),
                    "language": "hi",
                },
            )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["detected_language"], "hinglish")
        self.assertEqual(data["response_language"], "hi")
        self.assertEqual(data["risk_level"], "Dangerous")

        flag_names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("prize_lottery_cashback", flag_names)
        self.assertIn("kyc_update_lure", flag_names)
        self.assertIn("threat_account_or_legal", flag_names)
        self.assertIn("urgency_words", flag_names)
        self.assertIn("otp_pin_cvv_request", flag_names)

        # Fallback explanation & recommended_actions should be in Devanagari Hindi
        self.assertRegex(data["explanation"], r"[\u0900-\u097F]")
        self.assertTrue(any("\u0900" <= ch <= "\u097F" for ch in data["recommended_actions"][0]))

    def test_devanagari_hindi_scam_keywords_detected(self) -> None:
        with patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[]):
            resp = self.client.post(
                "/api/analyze/message",
                json={
                    "message": "भारतीय स्टेट बैंक चेतावनी: तुरंत केवाईसी अपडेट करें नहीं तो खाता बंद होगा। ओटीपी भेजें।",
                    "language": "hi",
                },
            )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["detected_language"], "hi")
        self.assertEqual(data["response_language"], "hi")
        flag_names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("authority_impersonation", flag_names)
        self.assertIn("urgency_words", flag_names)
        self.assertIn("kyc_update_lure", flag_names)
        self.assertIn("threat_account_or_legal", flag_names)
        self.assertIn("otp_pin_cvv_request", flag_names)

    def test_llm_prompt_requests_chosen_language_and_returns_hindi(self) -> None:
        captured_prompts: list[str] = []
        hindi_json = json.dumps(
            {
                "scam_type": "KYC fraud",
                "confidence": 94,
                "explanation": "यह संदेश आपका खाता बंद होने का डर दिखाकर तुरंत KYC करने को कहता है। बैंक कभी भी ऐसे लिंक से ओटीपी नहीं मांगते।",
                "red_flags": [{"snippet": "khata band", "reason": "खाता बंद होने की झूठी धमकी।"}],
                "recommended_actions": [
                    "लिंक पर क्लिक न करें।",
                    "आधिकारिक बैंक ऐप में जांचें।",
                ],
            },
            ensure_ascii=False,
        )

        async def fake_provider(self_svc, provider_name: str, prompt: str) -> str:
            captured_prompts.append(prompt)
            return hindi_json

        with (
            patch.object(LLMAnalysisService, "_provider_order", return_value=["gemini"]),
            patch.object(LLMAnalysisService, "_call_provider", new=fake_provider),
        ):
            resp = self.client.post(
                "/api/analyze/message",
                json={"message": "Aapka khata band hoga, KYC update karein", "language": "hi"},
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertFalse(data["used_fallback"])
        self.assertEqual(data["response_language"], "hi")
        self.assertIn("Target response language: Hindi (Devanagari script)", captured_prompts[0])
        self.assertRegex(data["explanation"], r"[\u0900-\u097F]")


if __name__ == "__main__":
    unittest.main()
