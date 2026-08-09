"""
Async document pipeline: download → extract → dense summary → embed.
Runs via FastAPI BackgroundTasks after thin upload.
"""

from __future__ import annotations

import logging
import os
from typing import Optional

logger = logging.getLogger(__name__)

SUMMARY_MAX_INPUT_CHARS = 30000
SUMMARY_TARGET_WORDS = "400-800"


def _update_lecture(supabase_admin, lecture_id: str, fields: dict) -> None:
    supabase_admin.table("lectures").update(fields).eq("id", lecture_id).execute()


def _fail(supabase_admin, lecture_id: str, message: str) -> None:
    from app.utils.text_sanitize import sanitize_db_text

    logger.error("Document pipeline failed for %s: %s", lecture_id, message)
    _update_lecture(
        supabase_admin,
        lecture_id,
        {
            "embedding_status": "failed",
            "process_error": sanitize_db_text(message)[:2000],
            "process_progress": 0,
        },
    )


def generate_dense_summary(transcript: str) -> Optional[str]:
    """Generate a dense lecture summary via configured LLM providers."""
    if not transcript or not transcript.strip():
        return None

    from app.config import get_settings
    from app.services.llm_service import call_llm

    settings = get_settings()
    clipped = transcript[:SUMMARY_MAX_INPUT_CHARS]
    prompt = (
        "Bạn là trợ lý sư phạm. Hãy viết bản tóm tắt dày đặc (dense summary) "
        f"của bài giảng dưới đây bằng tiếng Việt (hoặc ngôn ngữ của tài liệu), khoảng {SUMMARY_TARGET_WORDS} từ.\n"
        "Yêu cầu:\n"
        "- Giữ thuật ngữ quan trọng, định nghĩa, công thức nếu có.\n"
        "- Cấu trúc rõ: mục tiêu / ý chính / kết luận.\n"
        "- Không thêm thông tin ngoài tài liệu.\n"
        "- Chỉ trả về nội dung tóm tắt, không mở đầu dài dòng.\n\n"
        f"--- TÀI LIỆU ---\n{clipped}"
    )

    try:
        summary = call_llm(
            prompt,
            gemini_key=settings.GEMINI_API_KEY,
            groq_key=settings.GROQ_API_KEY,
            deepseek_key=settings.DEEPSEEK_API_KEY,
            prefer="deepseek",
        ).strip()
        return summary or None
    except Exception as e:
        logger.warning("Dense summary generation failed: %s", e)
        return None


def process_lecture_document(lecture_id: str) -> dict:
    """
    Full background job for a lecture that already has document_path in Storage.
    """
    from app.services.document_service import extract_text
    from app.services.embedding_service import embed_and_store
    from app.utils.supabase_client import get_supabase_admin

    supabase_admin = get_supabase_admin()

    try:
        result = (
            supabase_admin.table("lectures")
            .select("id, document_path, embedding_status")
            .eq("id", lecture_id)
            .single()
            .execute()
        )
        lecture = result.data
        if not lecture:
            raise ValueError("Bài giảng không tồn tại")

        document_path = lecture.get("document_path")
        if not document_path:
            raise ValueError("Chưa có tài liệu trên Storage. Vui lòng upload lại.")

        _update_lecture(
            supabase_admin,
            lecture_id,
            {
                "embedding_status": "processing",
                "process_error": "",
                "process_progress": 10,
            },
        )

        # 1. Download from storage
        try:
            file_bytes = supabase_admin.storage.from_("documents").download(document_path)
        except Exception as e:
            raise ValueError(f"Không tải được tài liệu từ Storage: {e}") from e

        if not file_bytes:
            raise ValueError("File tài liệu rỗng")

        filename = os.path.basename(document_path) or "document.pdf"
        _update_lecture(supabase_admin, lecture_id, {"process_progress": 25})

        # 2. Extract text (NUL/control chars stripped for InsForge JSON)
        doc = extract_text(filename, file_bytes)
        if not doc.text or not doc.text.strip():
            raise ValueError(
                "Không trích xuất được chữ từ tài liệu. "
                "PDF scan (ảnh) chưa được hỗ trợ OCR trong phiên bản này."
            )

        clean_text = doc.text
        _update_lecture(
            supabase_admin,
            lecture_id,
            {
                "transcript": clean_text,
                "process_progress": 45,
                "summary": "",
                "process_error": "",
            },
        )

        # 3. Dense summary (best-effort; pipeline continues if LLM fails)
        from app.utils.text_sanitize import sanitize_db_text

        summary = sanitize_db_text(generate_dense_summary(clean_text) or "")
        _update_lecture(
            supabase_admin,
            lecture_id,
            {
                "summary": summary,
                "process_progress": 60,
            },
        )

        # 4. Embed
        _update_lecture(supabase_admin, lecture_id, {"process_progress": 70})
        embed_result = embed_and_store(
            lecture_id,
            clean_text,
            supabase_admin,
            manage_status=False,
        )

        _update_lecture(
            supabase_admin,
            lecture_id,
            {
                "embedding_status": "done",
                "process_progress": 100,
                "process_error": None,
            },
        )

        logger.info(
            "Document pipeline done for %s: %s words, %s chunks",
            lecture_id,
            doc.word_count,
            embed_result.get("chunks_stored"),
        )
        return {
            "status": "done",
            "word_count": doc.word_count,
            "page_count": doc.page_count,
            "chunks_stored": embed_result.get("chunks_stored", 0),
            "has_summary": bool(summary),
        }

    except Exception as e:
        _fail(supabase_admin, lecture_id, str(e))
        return {"status": "failed", "error": str(e)}
