"""Local smoke checks for document pipeline helpers (no network)."""

from __future__ import annotations

import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app.services.document_service import get_max_upload_mb, validate_upload  # noqa: E402
from app.services.embedding_service import chunk_text  # noqa: E402
from app.services.rag_service import build_context  # noqa: E402


def main() -> None:
    assert get_max_upload_mb() >= 50, "default MAX_UPLOAD_MB should be 50"

    validate_upload("demo.pdf", 10 * 1024 * 1024)
    try:
        validate_upload("demo.pdf", 51 * 1024 * 1024)
        raise AssertionError("51MB should be rejected")
    except ValueError:
        pass

    text = ("Đoạn văn mẫu về mạng máy tính. " * 120)
    chunks = chunk_text(text)
    assert len(chunks) >= 2, f"expected multiple chunks, got {len(chunks)}"

    context, sources = build_context(
        [
            {
                "chunk_text": "TCP đảm bảo truyền tin cậy.",
                "chunk_index": 0,
                "page_number": 3,
                "similarity": 0.91,
            }
        ],
        lecture_summary="Tóm tắt: giao thức tầng vận chuyển.",
    )
    assert "Tóm tắt bài giảng" in context
    assert sources and sources[0].get("excerpt")
    assert sources[0].get("ord") == 1
    print("smoke_document_pipeline_checks: OK")


if __name__ == "__main__":
    main()
