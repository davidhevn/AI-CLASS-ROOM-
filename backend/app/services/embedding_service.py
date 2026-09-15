"""
Embedding Service - Chunk text and generate vector embeddings via Gemini API.
Stores chunks in Supabase document_chunks table (pgvector).
"""

from __future__ import annotations

import logging
import time
from typing import Optional

logger = logging.getLogger(__name__)

# Token-ish chunk settings (~4 chars/token for mixed VN/EN prose)
CHARS_PER_TOKEN = 4
CHUNK_TOKENS = 450
OVERLAP_TOKENS = 55
CHUNK_SIZE = CHUNK_TOKENS * CHARS_PER_TOKEN  # ~1800 chars
CHUNK_OVERLAP = OVERLAP_TOKENS * CHARS_PER_TOKEN  # ~220 chars
EMBEDDING_MODEL = "models/gemini-embedding-001"
EMBED_MAX_RETRIES = 3
EMBED_RETRY_DELAY = 1.5
DB_INSERT_BATCH = 10
# After a quota/rate-limit hit, cool down before the next chunk.
EMBED_QUOTA_COOLDOWN = 8.0
# Small gap between successful embeds to reduce free-tier 429s on large PDFs.
EMBED_SUCCESS_GAP = 0.25


def chunk_text(text: str) -> list[str]:
    """Split text into overlapping chunks using a token-ish character budget."""
    return _simple_chunk(text, CHUNK_SIZE, CHUNK_OVERLAP)


def _simple_chunk(text: str, size: int, overlap: int) -> list[str]:
    """Simple character-based chunking with overlap."""
    if size <= 0:
        return []
    overlap = max(0, min(overlap, size - 1))
    chunks = []
    start = 0
    length = len(text)
    while start < length:
        end = min(start + size, length)
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= length:
            break
        start = end - overlap
    return chunks


def embed_text(text: str) -> Optional[list[float]]:
    """
    Generate embedding vector for a single text chunk.
    Prioritizes Voyage AI (e.g. voyage-4) if VOYAGE_API_KEY is configured,
    otherwise falls back to Gemini API.
    """
    from app.config import get_settings

    settings = get_settings()

    # 1. Voyage AI
    if settings.VOYAGE_API_KEY:
        try:
            import httpx

            headers = {
                "Authorization": f"Bearer {settings.VOYAGE_API_KEY}",
                "Content-Type": "application/json",
            }
            payload = {
                "input": [text],
                "model": settings.VOYAGE_MODEL or "voyage-4",
                "input_type": "document",
            }
            with httpx.Client(timeout=30.0) as client:
                res = client.post("https://api.voyageai.com/v1/embeddings", headers=headers, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    return data["data"][0]["embedding"]
                logger.error("Voyage AI error %s: %s", res.status_code, res.text[:200])
        except Exception as e:
            logger.error("Voyage AI embedding error: %s", e)

    # 2. Gemini fallback
    try:
        import google.generativeai as genai

        if not settings.GEMINI_API_KEY:
            logger.error("Embedding error: GEMINI_API_KEY missing")
            return None

        genai.configure(api_key=settings.GEMINI_API_KEY)

        last_error = None
        for attempt in range(EMBED_MAX_RETRIES):
            try:
                result = genai.embed_content(
                    model=EMBEDDING_MODEL,
                    content=text,
                    task_type="retrieval_document",
                    output_dimensionality=768,
                )
                return result["embedding"]
            except Exception as e:
                last_error = e
                err = str(e)
                logger.warning(
                    "Embedding attempt %s failed: %s", attempt + 1, e
                )
                # Rate limit / quota: backoff harder, then give up this chunk.
                if "429" in err or "quota" in err.lower() or "rate" in err.lower():
                    time.sleep(EMBED_QUOTA_COOLDOWN * (attempt + 1))
                elif attempt < EMBED_MAX_RETRIES - 1:
                    time.sleep(EMBED_RETRY_DELAY * (attempt + 1))
        logger.error("Embedding error after retries: %s", last_error)
        return None
    except Exception as e:
        logger.error(f"Embedding error: {e}")
        return None


def embed_and_store(
    lecture_id: str,
    transcript: str,
    supabase_admin,
    manage_status: bool = True,
) -> dict:
    """
    Full pipeline: chunk transcript → embed → store in document_chunks.

    Args:
        lecture_id: UUID of the lecture
        transcript: Full extracted text from document
        supabase_admin: Supabase admin client (bypasses RLS)
        manage_status: When True, set embedding_status processing/done/failed.
                       Set False when an outer pipeline owns status fields.

    Returns:
        dict with {chunks_total, chunks_stored, status}
    """
    if manage_status:
        supabase_admin.table("lectures").update({"embedding_status": "processing"}).eq(
            "id", lecture_id
        ).execute()

    try:
        chunks = chunk_text(transcript)
        logger.info(f"Lecture {lecture_id}: {len(chunks)} chunks created")

        if not chunks:
            raise ValueError("Transcript rỗng, không thể tạo embeddings")

        supabase_admin.table("document_chunks").delete().eq("lecture_id", lecture_id).execute()

        stored = 0
        batch_rows: list[dict] = []

        from app.utils.text_sanitize import sanitize_db_text

        embedded_count = 0
        consecutive_embed_failures = 0
        for idx, raw_chunk in enumerate(chunks):
            chunk_text_content = sanitize_db_text(raw_chunk)
            if not chunk_text_content:
                continue
            embedding = embed_text(chunk_text_content)
            if embedding:
                embedded_count += 1
                consecutive_embed_failures = 0
                time.sleep(EMBED_SUCCESS_GAP)
            else:
                consecutive_embed_failures += 1
                # Abort early on sustained Gemini quota/network failures.
                if consecutive_embed_failures >= 3 and embedded_count == 0:
                    raise ValueError(
                        "Không tạo được embeddings (Gemini quota/rate-limit hoặc API key). "
                        "Vui lòng kiểm tra GEMINI_API_KEY / hạn mức rồi bấm Thử lại xử lý."
                    )

            # InsForge batch insert requires identical keys on every object.
            row = {
                "lecture_id": lecture_id,
                "chunk_index": stored,
                "chunk_text": chunk_text_content,
                "token_count": max(1, len(chunk_text_content) // CHARS_PER_TOKEN),
                "embedding": embedding,
            }

            batch_rows.append(row)
            stored += 1

            if len(batch_rows) >= DB_INSERT_BATCH:
                supabase_admin.table("document_chunks").insert(batch_rows).execute()
                batch_rows = []

            # Light progress while outer pipeline owns status
            if not manage_status and stored > 0 and stored % 20 == 0:
                progress = min(95, 70 + int(25 * stored / max(len(chunks), 1)))
                supabase_admin.table("lectures").update(
                    {"process_progress": progress}
                ).eq("id", lecture_id).execute()

        if batch_rows:
            supabase_admin.table("document_chunks").insert(batch_rows).execute()

        if stored == 0:
            raise ValueError("Không còn đoạn văn hợp lệ sau khi làm sạch văn bản")

        if embedded_count == 0:
            raise ValueError(
                "Không tạo được embeddings (Gemini quota/rate-limit hoặc API key). "
                "Vui lòng kiểm tra GEMINI_API_KEY / hạn mức rồi bấm Thử lại xử lý."
            )

        if embedded_count < stored:
            logger.warning(
                "Lecture %s: only %s/%s chunks have embeddings",
                lecture_id,
                embedded_count,
                stored,
            )

        if manage_status:
            supabase_admin.table("lectures").update({"embedding_status": "done"}).eq(
                "id", lecture_id
            ).execute()

        logger.info(f"Lecture {lecture_id}: embedding complete ({stored}/{len(chunks)})")

        return {
            "chunks_total": len(chunks),
            "chunks_stored": stored,
            "status": "done",
        }

    except Exception as e:
        logger.error(f"Embedding pipeline error for {lecture_id}: {e}")
        if manage_status:
            supabase_admin.table("lectures").update({"embedding_status": "failed"}).eq(
                "id", lecture_id
            ).execute()
        raise
