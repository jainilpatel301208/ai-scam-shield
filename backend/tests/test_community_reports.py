import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from main import app
from models.schemas import RedirectCheckSummary, SslCheckSummary, WhoisCheckSummary
from services.community_blocklist import normalize_report_domain


class TestCommunityReportsAndBlocklist(unittest.TestCase):
    """Tests for anonymized scam reporting, blocklist storage, and URL analyzer checks."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def setUp(self) -> None:
        self._tmp_dir = tempfile.TemporaryDirectory()
        self.reports_path = Path(self._tmp_dir.name) / "community_reports.json"
        self.reports_path.write_text("[]\n", encoding="utf-8")
        self._path_patch = patch("services.community_blocklist.REPORTS_DATA_PATH", self.reports_path)
        self._path_patch.start()

    def tearDown(self) -> None:
        self._path_patch.stop()
        self._tmp_dir.cleanup()

    def test_normalize_domain_strips_paths_queries_and_credentials(self) -> None:
        domain = normalize_report_domain(
            "https://user:secret@www.Scam-Example-Portal.com:8443/kyc?otp=987654&phone=9811112222#top"
        )
        self.assertEqual(domain, "scam-example-portal.com")

    def test_rejects_trusted_official_domains(self) -> None:
        resp = self.client.post(
            "/api/reports",
            json={"scam_type": "phishing", "domain": "https://www.hdfcbank.com/netbanking"},
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn("official bank or government domains", resp.json()["detail"])

    def test_submit_anonymized_report_and_url_analyzer_flags_domain(self) -> None:
        submit_resp = self.client.post(
            "/api/reports",
            json={
                "scam_type": "KYC fraud",
                "domain": "https://www.neutral-looking-portal.com/login?otp=123456&name=Ramesh",
            },
        )
        self.assertEqual(submit_resp.status_code, 201)
        payload = submit_resp.json()
        report = payload["report"]
        self.assertEqual(set(report.keys()), {"id", "scam_type", "domain", "reported_date"})
        self.assertEqual(report["domain"], "neutral-looking-portal.com")
        self.assertEqual(report["scam_type"], "KYC fraud")

        # Verify persisted JSON contains only anonymized fields and no URL query/PII
        raw_persisted = self.reports_path.read_text(encoding="utf-8")
        persisted = json.loads(raw_persisted)
        self.assertEqual(len(persisted), 1)
        self.assertEqual(set(persisted[0].keys()), {"id", "scam_type", "domain", "reported_date"})
        self.assertNotIn("123456", raw_persisted)
        self.assertNotIn("Ramesh", raw_persisted)

        # Second report for same domain aggregates count to 2
        second_resp = self.client.post(
            "/api/reports",
            json={"scam_type": "phishing", "domain": "neutral-looking-portal.com/step2"},
        )
        self.assertEqual(second_resp.status_code, 201)
        self.assertEqual(second_resp.json()["blocklist_entry"]["report_count"], 2)

        feed = self.client.get("/api/reports").json()
        self.assertEqual(feed["total_reports"], 2)
        self.assertEqual(feed["blocked_domains"], 1)

        with (
            patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
            patch(
                "services.url_analyzer._check_whois_age",
                new=AsyncMock(return_value=WhoisCheckSummary(status="ok", domain_age_days=900, created_at="2024-01-01")),
            ),
            patch(
                "services.url_analyzer._check_ssl",
                new=AsyncMock(return_value=SslCheckSummary(status="valid", issuer="Let's Encrypt", expires_at="2027-01-01")),
            ),
            patch(
                "services.url_analyzer._check_redirect_chain",
                new=AsyncMock(return_value=RedirectCheckSummary(status="ok", hops=0, chain=["https://login.neutral-looking-portal.com"])),
            ),
        ):
            scan_resp = self.client.post(
                "/api/analyze/url",
                json={"url": "https://login.neutral-looking-portal.com/verify"},
            )
        self.assertEqual(scan_resp.status_code, 200)
        scan_data = scan_resp.json()
        flag_names = {f["name"] for f in scan_data["rule_engine"]["triggered_flags"]}
        self.assertIn("community_blocklist_match", flag_names)
        self.assertGreaterEqual(scan_data["final_risk_score"], 50)
        self.assertIsNotNone(scan_data["details"]["community_report"])
        self.assertEqual(scan_data["details"]["community_report"]["domain"], "neutral-looking-portal.com")
