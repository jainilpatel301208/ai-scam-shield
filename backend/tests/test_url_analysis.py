from datetime import datetime, timedelta, timezone
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
import httpx

from main import app
from models.schemas import RedirectCheckSummary, SslCheckSummary, WhoisCheckSummary


def _mock_network_clean():
    """Patch network probes cleanly so offline tests stay fast and deterministic."""
    return (
        patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
        patch(
            "services.url_analyzer._check_whois_age",
            new=AsyncMock(
                return_value=WhoisCheckSummary(status="ok", domain_age_days=1200, created_at="2023-08-01")
            ),
        ),
        patch(
            "services.url_analyzer._check_ssl",
            new=AsyncMock(
                return_value=SslCheckSummary(status="valid", issuer="DigiCert Inc", expires_at="2027-01-01")
            ),
        ),
        patch(
            "services.url_analyzer._check_redirect_chain",
            new=AsyncMock(
                return_value=RedirectCheckSummary(status="ok", hops=0, chain=["https://example.com"])
            ),
        ),
    )


class TestUrlAnalysisEndpoint(unittest.TestCase):
    """Tests for POST /api/analyze/url unified response."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_official_indian_brands_not_flagged_as_lookalike(self) -> None:
        official_urls = [
            "https://www.onlinesbi.sbi",
            "https://www.hdfcbank.com",
            "https://paytm.com",
            "https://www.phonepe.com",
            "https://www.amazon.in",
            "https://www.flipkart.com",
        ]
        p_dns, p_whois, p_ssl, p_redir = _mock_network_clean()
        with p_dns, p_whois, p_ssl, p_redir:
            for url in official_urls:
                resp = self.client.post("/api/analyze/url", json={"url": url})
                self.assertEqual(resp.status_code, 200)
                data = resp.json()
                self.assertEqual(data["channel"], "url")
                self.assertEqual(data["risk_level"], "Safe")
                names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
                self.assertNotIn("brand_lookalike", names, f"False positive on {url}")

    def test_indian_brand_lookalike_and_typosquat_detected(self) -> None:
        phishing_urls = [
            "https://sbi-kyc-update.xyz/login",
            "https://paytrn-cashback.top",
            "https://hdfcbamk-verify.click",
            "https://phonepe-reward.xyz",
            "https://arnazon-india-offer.top",
            "https://f1ipkart-prize.click",
        ]
        p_dns, p_whois, p_ssl, p_redir = _mock_network_clean()
        with p_dns, p_whois, p_ssl, p_redir:
            for url in phishing_urls:
                resp = self.client.post("/api/analyze/url", json={"url": url})
                self.assertEqual(resp.status_code, 200)
                data = resp.json()
                names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}
                self.assertIn("brand_lookalike", names, f"Missed lookalike on {url}")
                self.assertIn("suspicious_tld", names, f"Missed suspicious TLD on {url}")

    def test_shortener_ip_subdomains_at_and_hyphen_tricks(self) -> None:
        p_dns, p_whois, p_ssl, p_redir = _mock_network_clean()
        with p_dns, p_whois, p_ssl, p_redir:
            r1 = self.client.post("/api/analyze/url", json={"url": "https://bit.ly/3xYz"}).json()
            self.assertIn("url_shortener", {f["name"] for f in r1["rule_engine"]["triggered_flags"]})

            r2 = self.client.post("/api/analyze/url", json={"url": "http://198.51.100.22/login"}).json()
            r2_names = {f["name"] for f in r2["rule_engine"]["triggered_flags"]}
            self.assertIn("ip_based_url", r2_names)
            self.assertIn("insecure_http_scheme", r2_names)

            r3 = self.client.post(
                "/api/analyze/url",
                json={"url": "https://sbi.co.in@login.secure.verify.evil-domain.top/auth"},
            ).json()
            r3_names = {f["name"] for f in r3["rule_engine"]["triggered_flags"]}
            self.assertIn("at_symbol_trick", r3_names)
            self.assertIn("excessive_subdomains", r3_names)
            self.assertIn("suspicious_tld", r3_names)
            self.assertIn("hyphen_domain_trick", r3_names)

    def test_whois_new_domain_ssl_invalid_and_redirect_chain(self) -> None:
        with (
            patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
            patch(
                "services.url_analyzer._check_whois_age",
                new=AsyncMock(
                    return_value=WhoisCheckSummary(
                        status="ok",
                        domain_age_days=5,
                        created_at=(datetime.now(timezone.utc) - timedelta(days=5)).date().isoformat(),
                    )
                ),
            ),
            patch(
                "services.url_analyzer._check_ssl",
                new=AsyncMock(
                    return_value=SslCheckSummary(status="invalid", detail="certificate has expired")
                ),
            ),
            patch(
                "services.url_analyzer._check_redirect_chain",
                new=AsyncMock(
                    return_value=RedirectCheckSummary(
                        status="ok",
                        hops=3,
                        chain=[
                            "https://bit.ly/deal",
                            "https://step1.example.net",
                            "https://step2.example.net",
                            "https://paytm-kyc-update.xyz/login",
                        ],
                    )
                ),
            ),
        ):
            resp = self.client.post("/api/analyze/url", json={"url": "https://bit.ly/deal"})
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            names = {f["name"] for f in data["rule_engine"]["triggered_flags"]}

            self.assertIn("newly_registered_domain", names)
            self.assertIn("invalid_ssl_certificate", names)
            self.assertIn("excessive_redirects", names)
            self.assertIn("cross_domain_redirect", names)
            self.assertIn("redirect_brand_lookalike", names)
            self.assertEqual(data["risk_level"], "Dangerous")

    def test_ssrf_private_ip_and_timeouts_handled_safely(self) -> None:
        resp = self.client.post("/api/analyze/url", json={"url": "http://127.0.0.1:8000/admin"})
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["details"]["url_checks"]["redirects"]["status"], "blocked_unsafe_target")
        self.assertIn("ip_based_url", {f["name"] for f in data["rule_engine"]["triggered_flags"]})

        with (
            patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
            patch("services.url_analyzer._lookup_whois_creation_sync", side_effect=TimeoutError("timed out")),
            patch("services.url_analyzer._lookup_rdap_creation", side_effect=TimeoutError("timed out")),
            patch("services.url_analyzer._inspect_ssl_sync", side_effect=TimeoutError("timed out")),
            patch("services.url_analyzer.httpx.AsyncClient") as mock_client_cls,
        ):
            mock_client = MagicMock()
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=None)
            mock_client.head = AsyncMock(side_effect=httpx.ReadTimeout("timed out"))
            mock_client_cls.return_value = mock_client

            r = self.client.post("/api/analyze/url", json={"url": "https://slow-example.xyz"})
            self.assertEqual(r.status_code, 200)
            checks = r.json()["details"]["url_checks"]
            self.assertEqual(checks["whois"]["status"], "timeout")
            self.assertEqual(checks["ssl"]["status"], "timeout")
            self.assertEqual(checks["redirects"]["status"], "timeout")

    def test_unsafe_javascript_scheme_rejected_safely(self) -> None:
        resp = self.client.post("/api/analyze/url", json={"url": "javascript:alert(1)"})
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["rule_engine"]["triggered_flags"][0]["name"], "unsafe_or_invalid_url")
        self.assertEqual(data["details"]["url_checks"]["redirects"]["status"], "blocked_unsafe_target")


if __name__ == "__main__":
    unittest.main()
