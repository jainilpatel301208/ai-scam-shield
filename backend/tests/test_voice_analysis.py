from pathlib import Path
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from main import app
from services.voice_analyzer import MAX_AUDIO_BYTES, VoiceTranscriptResult


class TestVoiceAnalysisEndpoint(unittest.TestCase):
    """Tests for POST /api/analyze/voice Whisper transcription & social-engineering rules."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_rejects_invalid_and_oversized_audio(self) -> None:
        r_bad = self.client.post(
            "/api/analyze/voice",
            files={"file": ("script.exe", b"MZ...", "application/octet-stream")},
        )
        self.assertEqual(r_bad.status_code, 400)

        r_empty = self.client.post(
            "/api/analyze/voice",
            files={"file": ("empty.mp3", b"", "audio/mpeg")},
        )
        self.assertEqual(r_empty.status_code, 400)

        r_huge = self.client.post(
            "/api/analyze/voice",
            files={"file": ("huge.mp3", b"0" * (MAX_AUDIO_BYTES + 1), "audio/mpeg")},
        )
        self.assertEqual(r_huge.status_code, 413)

    def test_digital_arrest_english_transcript_triggers_all_five_patterns(self) -> None:
        seen_paths: list[Path] = []

        async def fake_whisper(file_path: Path, filename: str, mime_type: str, language_hint: str):
            seen_paths.append(file_path)
            self.assertTrue(file_path.exists())
            return VoiceTranscriptResult(
                transcript=(
                    "This is CBI Cyber Crime officer speaking. There is an arrest warrant against your Aadhaar "
                    "and you are under digital arrest. Stay on the call and keep your video on. "
                    "Do not tell anyone or your family about this secret investigation. "
                    "Install AnyDesk right now and share the 9-digit code."
                ),
                engine="whisper-1 (openai)",
            )

        with (
            patch("services.voice_analyzer.settings.openai_api_key", "sk-test"),
            patch("services.voice_analyzer._transcribe_openai_whisper", side_effect=fake_whisper),
        ):
            resp = self.client.post(
                "/api/analyze/voice",
                files={"file": ("call_recording.mp3", b"ID3fakeaudiobytes", "audio/mpeg")},
                data={"language_hint": "auto", "language": "en"},
            )

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(seen_paths), 1)
        # Audio temp file must be deleted after processing
        self.assertFalse(seen_paths[0].exists())

        data = resp.json()
        self.assertEqual(data["channel"], "voice")
        self.assertEqual(data["risk_level"], "Dangerous")
        self.assertGreaterEqual(data["final_risk_score"], 70)

        names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("fake_authority", names)
        self.assertIn("threat_of_arrest", names)
        self.assertIn("stay_on_call_pressure", names)
        self.assertIn("remote_access_app_request", names)
        self.assertIn("secrecy_demand", names)
        self.assertIn("digital_arrest_call", {s["id"] for s in data["related_scams"]})

    def test_hindi_and_marathi_transcript_patterns_and_hindi_response(self) -> None:
        async def fake_whisper(file_path: Path, filename: str, mime_type: str, language_hint: str):
            return VoiceTranscriptResult(
                transcript=(
                    "मी सायबर सेल पोलीस बोलतोय. तुमच्या नावावर अटक वारंट आहे. "
                    "कॉलवर राहा आणि फोन ठेवू नका, घरात कोणाला सांगू नका. एनीडेस्क डाउनलोड करा."
                ),
                engine="whisper-1 (openai)",
            )

        with (
            patch("services.voice_analyzer.settings.openai_api_key", "sk-test"),
            patch("services.voice_analyzer._transcribe_openai_whisper", side_effect=fake_whisper),
        ):
            resp = self.client.post(
                "/api/analyze/voice",
                files={"file": ("voice_note.m4a", b"fake-m4a", "audio/mp4")},
                data={"language_hint": "mr", "language": "hi"},
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["detected_language"], "mr")
        self.assertEqual(data["response_language"], "hi")
        self.assertEqual(data["risk_level"], "Dangerous")

        names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("fake_authority", names)
        self.assertIn("threat_of_arrest", names)
        self.assertIn("stay_on_call_pressure", names)
        self.assertIn("secrecy_demand", names)
        self.assertIn("remote_access_app_request", names)


if __name__ == "__main__":
    unittest.main()
