-- ================================================
-- Migration 002: pgvector similarity search function
-- Phase 7: RAG Chatbot
-- Run in Supabase SQL Editor AFTER 001_initial_schema.sql
-- ================================================

-- Add HNSW index on document_chunks for fast ANN search
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding
    ON document_chunks USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- ──────────────────────────────────────────────
-- RPC: match_document_chunks
-- Used by RAG service to find semantically similar chunks
-- ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION match_document_chunks(
    query_embedding    VECTOR(768),
    match_lecture_id   UUID,
    match_count        INT DEFAULT 5
)
RETURNS TABLE (
    id            UUID,
    chunk_text    TEXT,
    chunk_index   INT,
    page_number   INT,
    similarity    FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        dc.id,
        dc.chunk_text,
        dc.chunk_index,
        dc.page_number,
        1 - (dc.embedding <=> query_embedding) AS similarity
    FROM document_chunks dc
    WHERE
        dc.lecture_id = match_lecture_id
        AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- Grant execute permission to authenticated users (backend uses service key anyway)
GRANT EXECUTE ON FUNCTION match_document_chunks TO authenticated;
GRANT EXECUTE ON FUNCTION match_document_chunks TO service_role;

-- Add token_count column if not yet present (added by embedding_service.py)
ALTER TABLE document_chunks
    ADD COLUMN IF NOT EXISTS token_count INT;

RAISE NOTICE '✅ Migration 002: pgvector search function created successfully!';
