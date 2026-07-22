"""Create a local JSON control-plane backup before pilot migrations.

The output contains personal data and is intentionally ignored by Git.
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.utils.supabase_client import get_supabase_admin

TABLES = [
    "profiles",
    "lectures",
    "lecture_enrollments",
    "questions",
    "quizzes",
    "quiz_questions",
    "quiz_sessions",
    "student_answers",
    "video_progress",
    "chat_messages",
    "document_chunks",
    "video_jobs",
]


def create_backup(output: Path) -> None:
    client = get_supabase_admin()
    backup = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "tables": {},
        "errors": {},
    }
    for table in TABLES:
        try:
            result = client.table(table).select("*").execute()
            backup["tables"][table] = result.data or []
        except Exception as error:
            backup["errors"][table] = str(error)

    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(backup, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
    print(
        json.dumps(
            {
                "output": str(output),
                "table_count": len(backup["tables"]),
                "error_tables": sorted(backup["errors"]),
            }
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("backups") / f"pre_pilot_{datetime.now():%Y%m%d_%H%M%S}.json",
    )
    arguments = parser.parse_args()
    create_backup(arguments.output)
