"""
Evaluation Report Template - Phase 11
Structured template for evaluation results.
"""

import json
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional


@dataclass
class EvaluationMetrics:
    """Evaluation metrics container"""

    target: str
    target_value: float
    actual_value: Optional[float] = None
    achieved: bool = False
    notes: str = ""


@dataclass
class UserTestResult:
    """Result from user testing"""

    user_id: str
    role: str  # teacher, student
    sus_score: float = 0
    feedback: str = ""
    features_ratings: Dict[str, float] = field(default_factory=dict)


class EvaluationReport:
    def __init__(self):
        self.report_id = f"eval_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
        self.created_at = datetime.now().isoformat()
        self.metrics: List[EvaluationMetrics] = []
        self.user_tests: List[UserTestResult] = []
        self.benchmarks: Dict[str, Any] = {}
        self.bugs_found: List[Dict[str, str]] = []
        self.improvements: List[Dict[str, str]] = []

    def add_metric(self, metric: EvaluationMetrics):
        self.metrics.append(metric)

    def add_user_test(self, result: UserTestResult):
        self.user_tests.append(result)

    def add_benchmark(self, name: str, result: Any):
        self.benchmarks[name] = result

    def add_bug(self, description: str, severity: str, status: str = "open"):
        self.bugs_found.append(
            {
                "description": description,
                "severity": severity,  # critical, high, medium, low
                "status": status,
                "created_at": datetime.now().isoformat(),
            }
        )

    def add_improvement(self, description: str, priority: str):
        self.improvements.append(
            {
                "description": description,
                "priority": priority,  # high, medium, low
                "status": "pending",
            }
        )

    def calculate_sus_score(self) -> float:
        """Calculate System Usability Scale score"""
        if not self.user_tests:
            return 0

        total = sum(ut.sus_score for ut in self.user_tests)
        return round(total / len(self.user_tests), 1)

    def get_summary(self) -> Dict[str, Any]:
        return {
            "report_id": self.report_id,
            "created_at": self.created_at,
            "evaluation_summary": {
                "total_metrics": len(self.metrics),
                "metrics_achieved": sum(1 for m in self.metrics if m.achieved),
                "total_user_tests": len(self.user_tests),
                "sus_score": self.calculate_sus_score(),
            },
            "metrics": [
                {
                    "target": m.target,
                    "target_value": m.target_value,
                    "actual_value": m.actual_value,
                    "achieved": m.achieved,
                    "notes": m.notes,
                }
                for m in self.metrics
            ],
            "benchmarks": self.benchmarks,
            "bugs_found": self.bugs_found,
            "improvements": self.improvements,
        }

    def export_json(self, path: str):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(self.get_summary(), f, indent=2, ensure_ascii=False)

    def export_markdown(self, path: str):
        lines = [
            "# Báo cáo đánh giá hệ thống AI Class Room",
            "",
            f"**Ngày đánh giá:** {self.created_at}",
            "",
            "## Tổng quan",
            "",
            "| Chỉ tiêu | Giá trị |",
            "|----------|---------|",
            f"| Tổng metrics | {len(self.metrics)} |",
            f"| Đạt | {sum(1 for m in self.metrics if m.achieved)} |",
            f"| Tests | {len(self.user_tests)} |",
            f"| SUS Score | {self.calculate_sus_score()} |",
            "",
        ]

        if self.metrics:
            lines.extend(
                [
                    "## Chi tiết metrics",
                    "",
                    "| Tiêu chí | Mục tiêu | Thực tế | Đạt? |",
                    "|----------|----------|---------|------|",
                ]
            )
            for m in self.metrics:
                actual = m.actual_value if m.actual_value else "___"
                achieved = "✅" if m.achieved else "❌"
                lines.append(f"| {m.target} | {m.target_value} | {actual} | {achieved} |")

        if self.bugs_found:
            lines.extend(
                [
                    "",
                    "## Bugs tìm thấy",
                    "",
                ]
            )
            for bug in self.bugs_found:
                lines.append(f"- [{bug['severity']}] {bug['description']} ({bug['status']})")

        if self.improvements:
            lines.extend(
                [
                    "",
                    "## Cải tiến đề xuất",
                    "",
                ]
            )
            for imp in self.improvements:
                lines.append(f"- [{imp['priority']}] {imp['description']}")

        lines.append("")
        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))


# Standard evaluation metrics
STANDARD_METRICS = {
    "bloom_accuracy": {
        "target": "≥85%",
        "target_value": 85,
        "description": "Accuracy of Bloom taxonomy classification",
    },
    "video_generation_time": {
        "target": "<5 phút/10 phút bài giảng",
        "target_value": 5,
        "description": "Time to generate video lip-sync",
        "unit": "minutes",
    },
    "sus_score": {
        "target": "≥68/100",
        "target_value": 68,
        "description": "System Usability Scale score",
    },
    "uptime": {
        "target": "≥95%",
        "target_value": 95,
        "description": "System uptime over 30 days",
        "unit": "percent",
    },
    "multilingual": {
        "target": "VI + EN",
        "target_value": 2,
        "description": "Supported languages",
    },
}


def create_evaluation_report() -> EvaluationReport:
    """Create a new evaluation report with standard metrics"""
    report = EvaluationReport()

    for metric_name, config in STANDARD_METRICS.items():
        report.add_metric(
            EvaluationMetrics(
                target=config["description"],
                target_value=config["target_value"],
            )
        )

    return report


if __name__ == "__main__":
    # Demo: create report
    report = create_evaluation_report()

    # Add sample user test
    report.add_user_test(
        UserTestResult(
            user_id="test_001",
            role="teacher",
            sus_score=72,
            feedback="Hệ thống tốt, cần cải thiện tốc độ",
        )
    )

    # Add sample benchmark
    report.add_benchmark("api_response_time", {"avg": 0.5, "max": 1.2})

    # Export
    report.export_json("reports/evaluation_report.json")
    report.export_markdown("reports/evaluation_report.md")

    print(f"Report created: {report.report_id}")
