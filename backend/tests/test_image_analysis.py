import io
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from PIL import Image

from main import app
from models.schemas import RedirectCheckSummary, SslCheckSummary, WhoisCheckSummary
from services.image_ocr import MAX_IMAGE_BYTES, OcrExtractionResult


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (120, 40), color=(255, 255, 255)).save(buf, format="PNG")
    return buf.getvalue()


class TestImageAnalysisEndpoint(unittest.TestCase):
    """Tests for POST /api/analyze/image OCR, URL scanning, validation, and temp cleanup."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_rejects_unsupported_mime_and_spoofed_image_bytes(self) -> None:
        r_bad_mime = self.client.post(
            "/api/analyze/image",
            files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
        )
        self.assertEqual(r_bad_mime.status_code, 400)

        r_spoofed = self.client.post(
            "/api/analyze/image",
            files={"file": ("fake.png", b"not actually a png", "image/png")},
        )
        self.assertEqual(r_spoofed.status_code, 400)

        r_empty = self.client.post(
            "/api/analyze/image",
            files={"file": ("empty.png", b"", "image/png")},
        )
        self.assertEqual(r_empty.status_code, 400)

    def test_rejects_oversized_image(self) -> None:
        oversized = b"\x89PNG\r\n\x1a\n" + (b"0" * MAX_IMAGE_BYTES)
        resp = self.client.post(
            "/api/analyze/image",
            files={"file": ("huge.png", oversized, "image/png")},
        )
        self.assertEqual(resp.status_code, 413)

    def test_ocr_extracts_text_runs_message_and_url_analyzers_and_deletes_temp_file(self) -> None:
        png_bytes = _make_png_bytes()
        seen_paths: list[Path] = []

        def fake_tesseract(file_path: Path) -> OcrExtractionResult:
            seen_paths.append(file_path)
            self.assertTrue(file_path.exists())
            return OcrExtractionResult(
                text=(
                    "SBI KYC Urgent: आपका खाता बंद हो जाएगा। "
                    "Share OTP immediately at https://sbi-kyc-update.xyz/verify"
                ),
                engine="tesseract (eng+hin+mar)",
            )

        with (
            patch("services.image_ocr._run_tesseract_on_file", side_effect=fake_tesseract),
            patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
            patch(
                "services.url_analyzer._check_whois_age",
                new=AsyncMock(return_value=WhoisCheckSummary(status="ok", domain_age_days=4)),
            ),
            patch(
                "services.url_analyzer._check_ssl",
                new=AsyncMock(return_value=SslCheckSummary(status="valid")),
            ),
            patch(
                "services.url_analyzer._check_redirect_chain",
                new=AsyncMock(
                    return_value=RedirectCheckSummary(
                        status="ok",
                        hops=0,
                        chain=["https://sbi-kyc-update.xyz/verify"],
                    )
                ),
            ),
        ):
            resp = self.client.post(
                "/api/analyze/image",
                files={"file": ("scam_screenshot.png", png_bytes, "image/png")},
            )

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(seen_paths), 1)
        # Temp file must be deleted after processing for privacy
        self.assertFalse(seen_paths[0].exists())

        data = resp.json()
        self.assertEqual(data["channel"], "screenshot")
        self.assertEqual(data["risk_level"], "Dangerous")
        self.assertIn("https://sbi-kyc-update.xyz/verify", data["details"]["extracted_urls"])
        self.assertEqual(data["details"]["ocr_engine"], "tesseract (eng+hin+mar)")

        flag_names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("otp_pin_cvv_request", flag_names)
        self.assertIn("brand_lookalike", flag_names)
        self.assertIn("newly_registered_domain", flag_names)

    def test_empty_ocr_text_returns_clean_safe_response(self) -> None:
        png_bytes = _make_png_bytes()
        with patch(
            "services.image_ocr._run_tesseract_on_file",
            return_value=OcrExtractionResult(text="", engine="tesseract (eng+hin+mar)"),
        ):
            resp = self.client.post(
                "/api/analyze/image",
                files={"file": ("blank.png", png_bytes, "image/png")},
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["channel"], "screenshot")
        self.assertEqual(data["risk_level"], "Safe")
        self.assertEqual(data["details"]["ocr_text"], "")


if __name__ == "__main__":
    unittest.main()
