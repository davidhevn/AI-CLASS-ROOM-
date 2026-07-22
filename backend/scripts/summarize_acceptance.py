"""Summarize human-reviewed acceptance CSV files without inventing results."""

import argparse
import csv
import json
from pathlib import Path


def read_rows(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


def bloom_summary(rows: list[dict[str, str]]) -> dict:
    reviewed = [
        row
        for row in rows
        if row.get("expected_level") and row.get("observed_level")
    ]
    correct = sum(
        row["expected_level"].strip().lower() == row["observed_level"].strip().lower()
        for row in reviewed
    )
    accuracy = round(correct / len(reviewed) * 100, 2) if reviewed else None
    return {
        "reviewed_items": len(reviewed),
        "correct_items": correct,
        "accuracy_percent": accuracy,
        "target_percent": 85,
        "achieved": accuracy is not None and accuracy >= 85,
    }


def sus_summary(rows: list[dict[str, str]]) -> dict:
    scores = []
    for row in rows:
        try:
            answers = [int(row[f"q{index}"]) for index in range(1, 11)]
        except (KeyError, TypeError, ValueError):
            continue
        if not all(1 <= answer <= 5 for answer in answers):
            continue
        contribution = sum(
            answer - 1 if index % 2 == 1 else 5 - answer
            for index, answer in enumerate(answers, start=1)
        )
        scores.append(contribution * 2.5)
    average = round(sum(scores) / len(scores), 2) if scores else None
    return {
        "valid_responses": len(scores),
        "average_score": average,
        "target_score": 68,
        "achieved": average is not None and average >= 68,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--bloom", type=Path, default=Path("evaluation/bloom_review.csv"))
    parser.add_argument("--sus", type=Path, default=Path("evaluation/sus_responses.csv"))
    parser.add_argument("--output", type=Path, default=Path("evaluation/acceptance_summary.json"))
    args = parser.parse_args()

    report = {
        "bloom": bloom_summary(read_rows(args.bloom)),
        "sus": sus_summary(read_rows(args.sus)),
        "note": "A missing value is unverified and must not be reported as achieved.",
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False))
