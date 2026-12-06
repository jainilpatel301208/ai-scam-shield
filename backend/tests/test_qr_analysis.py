import io
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
import qrcode

from main import app
from models.schemas import RedirectCheckSummary, SslCheckSummary, WhoisCheckSummary


def _make_qr_png(payload: str) -> bytes:
    buf = io.BytesIO()
    qrcode.make(payload).save(buf, format="PNG")
    return buf.getvalue()


class TestQrAnalysisEndpoints(unittest.TestCase):
    """Tests for POST /api/analyze/qr and POST /api/analyze/qr/payload."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_upi_collect_qr_image_decoded_and_flagged_dangerous(self) -> None:
        qr_bytes = _make_qr_png("upi://collect?pa=refund-help@ybl&pn=SBI%20Support&am=4999&tn=Receive%20Refund")
        resp = self.client.post(
            "/api/analyze/qr",
            files={"file": ("collect_qr.png", qr_bytes, "image/png")},
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["channel"], "qr")
        self.assertEqual(data["risk_level"], "Dangerous")

        qr_details = data["details"]["qr_details"]
        self.assertEqual(qr_details["payload_type"], "upi_payment")
        self.assertEqual(qr_details["source"], "image_upload")
        self.assertTrue(qr_details["upi"]["is_collect_request"])
        self.assertEqual(qr_details["upi"]["payee_vpa"], "refund-help@ybl")

        names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("upi_collect_request", names)
        self.assertIn("upi_receive_lure", names)
        self.assertIn("authority_impersonation", names)

    def test_upi_pay_when_expecting_to_receive_via_webcam_payload(self) -> None:
        resp = self.client.post(
            "/api/analyze/qr/payload",
            json={
                "payload": "upi://pay?pa=merchant123@okicici&pn=Ravi%20Traders&am=1500&cu=INR",
                "expecting_to_receive": True,
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["channel"], "qr")
        self.assertEqual(data["details"]["qr_details"]["source"], "webcam")
        self.assertEqual(data["risk_level"], "Dangerous")

        names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("upi_pay_debit_warning", names)
        self.assertIn("upi_receive_lure", names)

    def test_url_qr_passed_to_url_analyzer(self) -> None:
        qr_bytes = _make_qr_png("https://sbi-kyc-update.xyz/login")
        with (
            patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
            patch(
                "services.url_analyzer._check_whois_age",
                new=AsyncMock(return_value=WhoisCheckSummary(status="ok", domain_age_days=2)),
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
                        chain=["https://sbi-kyc-update.xyz/login"],
                    )
                ),
            ),
        ):
            resp = self.client.post(
                "/api/analyze/qr",
                files={"file": ("url_qr.png", qr_bytes, "image/png")},
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["details"]["qr_details"]["payload_type"], "url")
        self.assertEqual(data["risk_level"], "Dangerous")
        names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("brand_lookalike", names)
        self.assertIn("suspicious_tld", names)
        self.assertIn("newly_registered_domain", names)

    def test_plain_text_qr_runs_message_and_embedded_url_analysis(self) -> None:
        qr_bytes = _make_qr_png("URGENT: Share OTP at http://198.51.100.12/login to prevent block")
        with (
            patch("services.url_analyzer.resolve_public_ips", return_value=(["198.51.100.12"], True)),
            patch(
                "services.url_analyzer._check_ssl",
                new=AsyncMock(return_value=SslCheckSummary(status="not_https")),
            ),
            patch(
                "services.url_analyzer._check_redirect_chain",
                new=AsyncMock(
                    return_value=RedirectCheckSummary(
                        status="ok",
                        hops=0,
                        chain=["http://198.51.100.12/login"],
                    )
                ),
            ),
        ):
            resp = self.client.post(
                "/api/analyze/qr",
                files={"file": ("text_qr.png", qr_bytes, "image/png")},
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["details"]["qr_details"]["payload_type"], "plain_text")
        names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
        self.assertIn("otp_pin_cvv_request", names)
        self.assertIn("ip_based_url", names)

    def test_image_without_qr_returns_400(self) -> None:
        from PIL import Image
        buf = io.BytesIO()
        Image.new("RGB", (100, 100), color=(240, 240, 240)).save(buf, format="PNG")
        resp = self.client.post(
            "/api/analyze/qr",
            files={"file": ("blank.png", buf.getvalue(), "image/png")},
        )
        self.assertEqual(resp.status_code, 400)


if __name__ == "__main__":
    unittest.main()
