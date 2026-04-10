"""
Embedding Service - Chunk text and generate vector embeddings via Gemini API.
Stores chunks in Supabase document_chunks table (pgvector).
"""

import logging
from typing import Optional

logger = logging.getLogger(__name__)

# Chunk settings
CHUNK_SIZE     = 800   # characters per chunk
CHUNK_OVERLAP  = 100   # overlap to preserve context
EMBEDDING_MODEL = "models/gemini-embedding-001"  # Gemini embedding model


def chunk_text(text: str) -> list[str]:
    """
    Split text into overlapping chunks using LangChain splitter.
    Falls back to simple split if LangChain unavailable.
    """
    try:
        from langchain_text_splitters import RecursiveCharacterTextSplitter

        splitter = RecursiveCharacterTextSplitter(
            chunk_size=CHUNK_SIZE,
            chunk_overlap=CHUNK_OVERLAP,
            separators=["\n\n", "\n", ".", " ", ""],
        )
        chunks = splitter.split_text(text)
        return [c.strip() for c in chunks if c.strip()]
    except ImportError:
        logger.warning("LangChain not available — falling back to simple chunking")
        return _simple_chunk(text, CHUNK_SIZE, CHUNK_OVERLAP)


def _simple_chunk(text: str, size: int, overlap: int) -> list[str]:
    """Simple character-based chunking fallback."""
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        chunks.append(text[start:end].strip())
        start += size - overlap
    return [c for c in chunks if c]


def embed_text(text: str) -> Optional[list[float]]:
    """
    Generate embedding vector for a single text chunk via Gemini API.
    Returns list of floats (768 dimensions) or None on error.
    """
    try:
        import google.generativeai as genai

        from app.config import get_settings

        settings = get_settings()
        genai.configure(api_key=settings.GEMINI_API_KEY)

        result = genai.embed_content(
            model=EMBEDDING_MODEL,
            content=text,
            task_type="retrieval_document",
            output_dimensionality=768,  # Thu nhỏ từ 3072 về 768 chiều cho phù hợp DB
        )
        return result["embedding"]
    except Exception as e:
        logger.error(f"Embedding error: {e}")
        return None


def embed_and_store(
    lecture_id: str,
    transcript: str,
    supabase_admin,
) -> dict:
    """
    Full pipeline: chunk transcript → embed → store in document_chunks.

    Args:
        lecture_id: UUID of the lecture
        transcript: Full extracted text from document
        supabase_admin: Supabase admin client (bypasses RLS)

    Returns:
        dict with {chunks_total, chunks_stored, status}
    """
    # Update status to processing
    supabase_admin.table("lectures").update(
        {"embedding_status": "processing"}
    ).eq("id", lecture_id).execute()

    try:
        # 1. Chunk the text
        chunks = chunk_text(transcript)
        logger.info(f"Lecture {lecture_id}: {len(chunks)} chunks created")

        if not chunks:
            raise ValueError("Transcript rỗng, không thể tạo embeddings")

        # 2. Delete old chunks if re-embedding
        supabase_admin.table("document_chunks").delete().eq(
            "lecture_id", lecture_id
        ).execute()

        # 3. Embed and store each chunk
        stored = 0
        for idx, chunk_text_content in enumerate(chunks):
            embedding = embed_text(chunk_text_content)

            row = {
                "lecture_id": lecture_id,
                "chunk_index": idx,
                "chunk_text": chunk_text_content,
            }

            # Only store embedding if available
            if embedding:
                row["embedding"] = embedding

            supabase_admin.table("document_chunks").insert(row).execute()
            stored += 1

        # 4. Update lecture status to done
        supabase_admin.table("lectures").update(
            {"embedding_status": "done"}
        ).eq("id", lecture_id).execute()

        logger.info(f"Lecture {lecture_id}: embedding complete ({stored}/{len(chunks)})")

        return {
            "chunks_total": len(chunks),
            "chunks_stored": stored,
            "status": "done",
        }

    except Exception as e:
        logger.error(f"Embedding pipeline error for {lecture_id}: {e}")

        # Mark as failed
        supabase_admin.table("lectures").update(
            {"embedding_status": "failed"}
        ).eq("id", lecture_id).execute()

        raise
