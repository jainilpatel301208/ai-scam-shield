import asyncio

from services.evaluator import (
    format_markdown_evaluation_table,
    run_labeled_evaluation,
)


def test_50_sample_labeled_evaluation_metrics() -> None:
    metrics_list, rows = asyncio.run(run_labeled_evaluation())
    overall = metrics_list[0]

    assert len(rows) == 50
    assert overall.scam_count == 25
    assert overall.safe_count == 25

    table_md = format_markdown_evaluation_table(metrics_list)
    print("\n\n=== AI Scam Shield 50-Sample Evaluation Results ===")
    print(table_md)

    misclassified = [r for r in rows if r["expected"] != r["predicted"]]
    if misclassified:
        print("Misclassified cases:", misclassified)

    assert overall.accuracy >= 90.0
    assert overall.precision >= 90.0
    assert overall.recall >= 90.0
    assert overall.false_positive_rate <= 10.0
