import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from main import app
from services.knowledge_base import load_raw_knowledge_base


EXPECTED_15_IDS = {
    "upi_collect_request",
    "fake_kyc_bank_block",
    "electricity_bill_disconnection",
    "courier_customs_parcel",
    "digital_arrest_call",
    "fake_job_wfh",
    "loan_app_harassment",
    "lottery_kbc",
    "sim_swap",
    "olx_marketplace_advance",
    "investment_crypto",
    "fake_customer_care",
    "aadhaar_pan_update",
    "income_tax_refund",
    "matrimonial_romance",
}


class TestScamKnowledgeBase(unittest.TestCase):
    """Tests for the 15-scam India knowledge base and result enrichment."""

    @classmethod
    def setUpClass(cls) -> None:
        cls._llm_patch = patch("services.llm_service.LLMAnalysisService._provider_order", return_value=[])
        cls._llm_patch.start()
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._llm_patch.stop()

    def test_knowledge_base_has_all_15_india_scams_and_required_fields(self) -> None:
        raw = load_raw_knowledge_base()
        self.assertGreaterEqual(len(raw), 15)
        ids = {entry["id"] for entry in raw}
        self.assertTrue(EXPECTED_15_IDS.issubset(ids))

        for entry in raw:
            self.assertTrue(entry["name"])
            self.assertTrue(entry["how_it_works"])
            self.assertGreaterEqual(len(entry["warning_signs"]), 3)
            self.assertGreaterEqual(len(entry["what_to_do"]), 3)

    def test_knowledge_base_endpoint_english_and_hindi(self) -> None:
        r_en = self.client.get("/api/analyze/knowledge-base?language=en")
        self.assertEqual(r_en.status_code, 200)
        self.assertGreaterEqual(len(r_en.json()), 15)

        r_hi = self.client.get("/api/analyze/knowledge-base?language=hi")
        self.assertEqual(r_hi.status_code, 200)
        hi_items = r_hi.json()
        self.assertGreaterEqual(len(hi_items), 15)
        self.assertRegex(hi_items[0]["name"], r"[\u0900-\u097F]")

    def test_electricity_and_digital_arrest_enrich_message_results(self) -> None:
        r_elec = self.client.post(
            "/api/analyze/message",
            json={"message": "Dear customer, your electricity power will be disconnected tonight. Call 9876543210 immediately."},
        ).json()
        self.assertIn("electricity_bill_disconnection", {s["id"] for s in r_elec["related_scams"]})

        r_arrest = self.client.post(
            "/api/analyze/message",
            json={"message": "CBI Cyber Crime notice: You are under digital arrest for money laundering. Transfer funds immediately."},
        ).json()
        self.assertIn("digital_arrest_call", {s["id"] for s in r_arrest["related_scams"]})

    def test_upi_collect_and_safe_message_enrichment(self) -> None:
        r_upi = self.client.post(
            "/api/analyze/qr/payload",
            json={"payload": "upi://collect?pa=refund@ybl&am=2000&tn=Cashback", "language": "hi"},
        ).json()
        self.assertIn("upi_collect_request", {s["id"] for s in r_upi["related_scams"]})
        self.assertRegex(r_upi["related_scams"][0]["name"], r"[\u0900-\u097F]")

        r_safe = self.client.post(
            "/api/analyze/message",
            json={"message": "Hey, let's grab lunch at 1pm!"},
        ).json()
        self.assertEqual(r_safe["risk_level"], "Safe")
        self.assertEqual(r_safe["related_scams"], [])


if __name__ == "__main__":
    unittest.main()
