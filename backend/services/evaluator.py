from dataclasses import dataclass
import json
from pathlib import Path
from unittest.mock import AsyncMock, patch

from models.schemas import RedirectCheckSummary, SslCheckSummary, WhoisCheckSummary
from services.llm_service import build_fallback_assessment
from services.message_rule_engine import analyze_message_rules
from services.risk_scoring import build_unified_response
from services.url_analyzer import analyze_url

DEFAULT_DATASET_PATH = (
    Path(__file__).resolve().parent.parent / "tests" / "data" / "labeled_scam_dataset_50.json"
)


@dataclass(frozen=True)
class EvaluationMetrics:
    """Binary classification metrics derived from the 50-sample benchmark."""

    name: str
    total: int
    scam_count: int
    safe_count: int
    tp: int
    fp: int
    tn: int
    fn: int
    accuracy: float
    precision: float
    recall: float
    false_positive_rate: float
    f1_score: float


def _compute_slice_metrics(name: str, rows: list[dict[str, object]]) -> EvaluationMetrics:
    tp = sum(1 for r in rows if r["expected"] == "scam" and r["predicted"] == "scam")
    fp = sum(1 for r in rows if r["expected"] == "safe" and r["predicted"] == "scam")
    tn = sum(1 for r in rows if r["expected"] == "safe" and r["predicted"] == "safe")
    fn = sum(1 for r in rows if r["expected"] == "scam" and r["predicted"] == "safe")

    total = len(rows)
    scam_count = tp + fn
    safe_count = tn + fp
    accuracy = (tp + tn) / total if total else 0.0
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    fpr = fp / (fp + tn) if (fp + tn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0

    return EvaluationMetrics(
        name=name,
        total=total,
        scam_count=scam_count,
        safe_count=safe_count,
        tp=tp,
        fp=fp,
        tn=tn,
        fn=fn,
        accuracy=round(accuracy * 100, 2),
        precision=round(precision * 100, 2),
        recall=round(recall * 100, 2),
        false_positive_rate=round(fpr * 100, 2),
        f1_score=round(f1 * 100, 2),
    )


async def run_labeled_evaluation(
    dataset_path: Path = DEFAULT_DATASET_PATH,
) -> tuple[list[EvaluationMetrics], list[dict[str, object]]]:
    """Evaluate the deterministic rule + URL + scoring pipeline against the 50-sample set."""
    samples = json.loads(dataset_path.read_text(encoding="utf-8"))
    results: list[dict[str, object]] = []

    with (
        patch("services.url_analyzer.resolve_public_ips", return_value=(["93.184.216.34"], True)),
        patch(
            "services.url_analyzer._check_whois_age",
            new=AsyncMock(
                return_value=WhoisCheckSummary(
                    status="ok",
                    domain_age_days=900,
                    created_at="2024-06-01",
                )
            ),
        ),
        patch(
            "services.url_analyzer._check_ssl",
            new=AsyncMock(
                return_value=SslCheckSummary(
                    status="valid",
                    issuer="DigiCert Inc",
                    expires_at="2027-06-01",
                )
            ),
        ),
        patch(
            "services.url_analyzer._check_redirect_chain",
            new=AsyncMock(
                return_value=RedirectCheckSummary(status="ok", hops=0, chain=[])
            ),
        ),
    ):
        for item in samples:
            channel = item["channel"]
            raw_input = item["input"]

            if channel == "url":
                url_res = await analyze_url(raw_input)
                llm_fallback = build_fallback_assessment(
                    channel="url",
                    content=url_res.url,
                    flags=url_res.triggered_flags,
                    raw_score=url_res.raw_score,
                )
                unified = build_unified_response(
                    channel="url",
                    content=url_res.url,
                    flags=url_res.triggered_flags,
                    raw_score=url_res.raw_score,
                    llm_assessment=llm_fallback,
                    url=url_res.url,
                    url_hostname=url_res.hostname,
                    url_checks=url_res.checks,
                    community_report=url_res.community_report,
                )
            else:
                msg_res = analyze_message_rules(message=raw_input)
                llm_fallback = build_fallback_assessment(
                    channel="message",
                    content=raw_input,
                    flags=msg_res.triggered_flags,
                    raw_score=msg_res.raw_score,
                )
                unified = build_unified_response(
                    channel="message",
                    content=raw_input,
                    flags=msg_res.triggered_flags,
                    raw_score=msg_res.raw_score,
                    llm_assessment=llm_fallback,
                )

            predicted = "scam" if unified.risk_level in {"Suspicious", "Dangerous"} else "safe"
            results.append(
                {
                    "id": item["id"],
                    "channel": channel,
                    "category": item["category"],
                    "expected": item["label"],
                    "predicted": predicted,
                    "risk_score": unified.final_risk_score,
                    "risk_level": unified.risk_level,
                }
            )

    overall = _compute_slice_metrics("Overall (All 50 Samples)", results)
    msg_only = _compute_slice_metrics(
        "Message Channel (EN/HI/Hinglish)",
        [r for r in results if r["channel"] == "message"],
    )
    url_only = _compute_slice_metrics(
        "URL & Community Blocklist Channel",
        [r for r in results if r["channel"] == "url"],
    )
    return [overall, msg_only, url_only], results


def format_markdown_evaluation_table(metrics_list: list[EvaluationMetrics]) -> str:
    """Render a clean Markdown benchmark table suitable for slides or reports."""
    lines = [
        "| Evaluation Slice | Samples (Scam / Safe) | TP | FP | TN | FN | Accuracy | Precision | Recall | False Positive Rate | F1 Score |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for m in metrics_list:
        lines.append(
            f"| {m.name} | {m.total} ({m.scam_count} / {m.safe_count}) | "
            f"{m.tp} | {m.fp} | {m.tn} | {m.fn} | "
            f"{m.accuracy:.2f}% | {m.precision:.2f}% | {m.recall:.2f}% | "
            f"{m.false_positive_rate:.2f}% | {m.f1_score:.2f}% |"
        )
    return "\n".join(lines)
