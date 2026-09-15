"""
RAG Service - Retrieval-Augmented Generation for lecture Q&A.

Pipeline:
  1. Embed user query via Gemini text-embedding-004
  2. pgvector cosine similarity search → top-k chunks
  3. Build context window from retrieved chunks
  4. Call Gemini (fallback Groq) with system prompt constraining answer to lecture content
  5. Return answer + source references
"""

import logging
from typing import Optional

logger = logging.getLogger(__name__)

# ──────── Constants ────────
EMBEDDING_MODEL = "models/gemini-embedding-001"
TOP_K_INITIAL = 10  # number of chunks to retrieve before re-ranking
TOP_K_FINAL = 5  # number of chunks after re-ranking
MAX_CONTEXT_CHARS = 6000  # max chars fed to LLM as context
SYSTEM_PROMPT = """Bạn là trợ lý AI thông minh hỗ trợ học tập tại AI Class Room. \
Nhiệm vụ của bạn là giải thích các khái niệm trong bài giảng một cách dễ hiểu, sư phạm.

Cấu trúc câu trả lời ưu tiên:
1. **Tóm tắt ngắn gọn**: Câu trả lời trực tiếp cho câu hỏi (1-2 câu).
2. **Giải thích chi tiết**: Trình bày các ý chính, định nghĩa hoặc quy trình (sử dụng danh sách gạch đầu dòng nếu cần).
3. **Liên hệ bài giảng**: Nhấn mạnh phần kiến thức này nằm ở đâu hoặc quan trọng thế nào.

**Lưu ý quan trọng**:
- Chỉ trả lời dựa trên nội dung bài giảng được cung cấp (tóm tắt + các đoạn nguồn).
- Khi dùng thông tin từ đoạn nguồn [N], hãy đánh dấu [N] ngay sau ý liên quan.
- Nếu không tìm thấy thông tin, hãy nói: "Tôi không tìm thấy thông tin này trong bài giảng. Vui lòng hỏi giảng viên hoặc xem thêm tài liệu bổ trợ."
- Sử dụng định dạng Markdown (đậm, nghiêng, danh sách) để câu trả lời dễ đọc.
- Giữ tông giọng thân thiện, khuyến khích học tập.

Trả lời bằng ngôn ngữ phù hợp với câu hỏi (Tiếng Việt hoặc Tiếng Anh)."""

EXCERPT_MAX_CHARS = 240


# ─────────────────────────────────────────────
# 1. Build query embedding
# ─────────────────────────────────────────────


def embed_query(query: str, gemini_key: str) -> Optional[list[float]]:
    """Embed a user query for similarity search (task_type=retrieval_query). Uses Voyage AI if configured."""
    from app.config import get_settings

    settings = get_settings()
    if settings.VOYAGE_API_KEY:
        try:
            import httpx

            headers = {
                "Authorization": f"Bearer {settings.VOYAGE_API_KEY}",
                "Content-Type": "application/json",
            }
            payload = {
                "input": [query],
                "model": settings.VOYAGE_MODEL or "voyage-4",
                "input_type": "query",
            }
            with httpx.Client(timeout=30.0) as client:
                res = client.post("https://api.voyageai.com/v1/embeddings", headers=headers, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    return data["data"][0]["embedding"]
                logger.error("Voyage AI query embed error %s: %s", res.status_code, res.text[:200])
        except Exception as e:
            logger.error("Voyage AI query embedding error: %s", e)

    try:
        import google.generativeai as genai

        genai.configure(api_key=gemini_key)
        result = genai.embed_content(
            model=EMBEDDING_MODEL,
            content=query,
            task_type="retrieval_query",
            output_dimensionality=768,
        )
        return result["embedding"]
    except Exception as e:
        logger.error(f"Query embedding error: {e}")
        return None


# ─────────────────────────────────────────────
# 2. Retrieve relevant chunks from pgvector
# ─────────────────────────────────────────────


def retrieve_chunks(
    lecture_id: str,
    query_embedding: list[float],
    supabase_admin,
    top_k: int = TOP_K_INITIAL,
    query_text: str = "",
) -> list[dict]:
    """
    Perform Hybrid Search (Vector + Keyword).
    1. Vector search via `match_document_chunks` RPC.
    2. Keyword search via Supabase FTS (ilike fallback).
    3. Merge and deduplicate results.
    """
    all_chunks = []
    seen_ids = set()

    # 1. Vector Search
    try:
        vector_res = supabase_admin.rpc(
            "match_document_chunks",
            {
                "query_embedding": query_embedding,
                "match_lecture_id": lecture_id,
                "match_count": top_k,
            },
        ).execute()
        for c in vector_res.data or []:
            if c["id"] not in seen_ids:
                all_chunks.append(c)
                seen_ids.add(c["id"])
    except Exception as e:
        logger.warning(f"Vector search failed: {e}")

    # 2. Keyword Search (Supabase FTS)
    if query_text:
        try:
            # We use a simple ilike for cross-lecture safety if FTS index is not perfect
            # but ideally use .text_search('chunk_text', query_text)
            kw_res = (
                supabase_admin.table("document_chunks")
                .select("id, chunk_text, chunk_index, page_number")
                .eq("lecture_id", lecture_id)
                .ilike("chunk_text", f"%{query_text}%")
                .limit(5)
                .execute()
            )

            for c in kw_res.data or []:
                if c["id"] not in seen_ids:
                    c["similarity"] = 0.5  # Artificial similarity for keyword matches
                    all_chunks.append(c)
                    seen_ids.add(c["id"])
        except Exception as e:
            logger.warning(f"Keyword search failed: {e}")

    if not all_chunks:
        # Final fallback
        result = (
            supabase_admin.table("document_chunks")
            .select("id, chunk_text, chunk_index, page_number")
            .eq("lecture_id", lecture_id)
            .order("chunk_index")
            .limit(top_k)
            .execute()
        )
        return result.data or []

    return all_chunks


# ─────────────────────────────────────────────
# 3. Build context string from chunks
# ─────────────────────────────────────────────


def _make_excerpt(text: str, max_chars: int = EXCERPT_MAX_CHARS) -> str:
    cleaned = " ".join((text or "").split())
    if len(cleaned) <= max_chars:
        return cleaned
    return cleaned[: max_chars - 1].rstrip() + "…"


def build_context(
    chunks: list[dict],
    lecture_summary: str = "",
) -> tuple[str, list[dict]]:
    """
    Build LLM context from dense summary + retrieved chunks.
    Returns (context_text, source_refs with excerpts).
    """
    parts: list[str] = []
    sources: list[dict] = []
    total_chars = 0

    summary = (lecture_summary or "").strip()
    if summary:
        summary_block = f"[Tóm tắt bài giảng]\n{summary}"
        # Reserve room for chunk evidence
        budget = min(len(summary_block), max(800, MAX_CONTEXT_CHARS // 3))
        clipped = summary_block[:budget]
        parts.append(clipped)
        total_chars += len(clipped)

    for ord_idx, chunk in enumerate(chunks, start=1):
        text = chunk.get("chunk_text", "")
        labeled = f"[{ord_idx}] {text}"
        if total_chars + len(labeled) > MAX_CONTEXT_CHARS:
            break
        parts.append(labeled)
        total_chars += len(labeled)
        sources.append(
            {
                "chunk_index": chunk.get("chunk_index"),
                "page_number": chunk.get("page_number"),
                "similarity": chunk.get("similarity"),
                "excerpt": _make_excerpt(text),
                "ord": ord_idx,
            }
        )

    context = "\n\n---\n\n".join(parts)
    return context, sources


# ─────────────────────────────────────────────
# 3b. Re-ranking (LLM-based)
# ─────────────────────────────────────────────


def re_rank_chunks(
    query: str,
    chunks: list[dict],
    gemini_key: str,
    top_k: int = TOP_K_FINAL,
) -> list[dict]:
    """
    Use Gemini to re-rank chunks based on relevance to the query.
    This helps filter out semantically similar but irrelevant chunks.
    """
    if len(chunks) <= top_k:
        return chunks

    try:
        import google.generativeai as genai

        genai.configure(api_key=gemini_key)
        model = genai.GenerativeModel("gemini-1.5-flash-8b")  # Use smaller model for speed

        # Build re-ranking prompt
        candidates = []
        for i, c in enumerate(chunks):
            candidates.append(f"[{i}] {c['chunk_text'][:300]}...")

        candidates_str = "\n\n".join(candidates)

        prompt = f"""Bạn là chuyên gia thẩm định thông tin. Hãy chọn ra {top_k} đoạn văn bản liên quan nhất đến câu hỏi của người dùng.

Câu hỏi: "{query}"

Danh sách các đoạn văn bản:
{candidates_str}

Trả về danh sách ID (0, 1, 2...) của các đoạn văn bản tốt nhất, phân cách bằng dấu phẩy. CHỈ TRẢ VỀ ID, KHÔNG GIẢI THÍCH."""

        response = model.generate_content(prompt)
        raw_ids = response.text.strip()

        # Parse IDs
        import re

        ids = [int(idx) for idx in re.findall(r"\d+", raw_ids)]

        # Filter and maintain order
        ranked_chunks = []
        for idx in ids:
            if 0 <= idx < len(chunks):
                ranked_chunks.append(chunks[idx])
            if len(ranked_chunks) >= top_k:
                break

        return ranked_chunks if ranked_chunks else chunks[:top_k]
    except Exception as e:
        logger.warning(f"Re-ranking failed: {e}")
        return chunks[:top_k]


# ─────────────────────────────────────────────
# 4. Call LLM with RAG context
# ─────────────────────────────────────────────


def call_rag_llm(
    question: str,
    context: str,
    history: list[dict],
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
    prefer: str = "deepseek",
) -> str:
    """
    Send question + context to LLM with 3-tier fallback support.
    Includes last N turns of chat history for multi-turn support.
    """
    user_prompt = f"Nội dung bài giảng:\n{context}\n\n---\n\nCâu hỏi: {question}"

    # Build message list (last 6 turns max to stay within context)
    messages = []
    for turn in history[-6:]:
        messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": user_prompt})

    # Fallback list ordering
    all_providers = ["deepseek", "gemini", "groq"]
    if prefer in all_providers:
        providers = [prefer] + [p for p in all_providers if p != prefer]
    else:
        providers = all_providers

    key_map = {
        "deepseek": deepseek_key,
        "gemini": gemini_key,
        "groq": groq_key,
    }

    tried = []
    for provider in providers:
        key = key_map.get(provider)
        if not key:
            continue

        tried.append(provider)
        try:
            if provider == "deepseek":
                logger.info("LLM RAG: Trying DeepSeek (deepseek-v4-flash)...")
                from openai import OpenAI
                client = OpenAI(api_key=key, base_url="https://api.deepseek.com")
                
                deepseek_messages = [{"role": "system", "content": SYSTEM_PROMPT}]
                deepseek_messages.extend(messages)
                
                resp = client.chat.completions.create(
                    model="deepseek-v4-flash",
                    messages=deepseek_messages,
                    temperature=0.3,
                    max_tokens=1536,
                )
                return resp.choices[0].message.content.strip()

            elif provider == "gemini":
                logger.info("LLM RAG: Trying Gemini (gemini-2.0-flash)...")
                import google.generativeai as genai

                genai.configure(api_key=key)

                model = genai.GenerativeModel(
                    model_name="gemini-2.0-flash",
                    system_instruction=SYSTEM_PROMPT,
                )

                # Convert history to Gemini format
                gemini_history = []
                for msg in messages[:-1]:
                    role = "user" if msg["role"] == "user" else "model"
                    gemini_history.append({"role": role, "parts": [msg["content"]]})

                chat = model.start_chat(history=gemini_history)
                response = chat.send_message(messages[-1]["content"])
                return response.text.strip()

            elif provider == "groq":
                logger.info("LLM RAG: Trying Groq (llama-3.1-8b-instant)...")
                from groq import Groq

                client = Groq(api_key=key)

                groq_messages = [{"role": "system", "content": SYSTEM_PROMPT}]
                groq_messages.extend(messages)

                resp = client.chat.completions.create(
                    model="llama-3.1-8b-instant",
                    messages=groq_messages,
                    temperature=0.3,
                    max_tokens=1024,
                )
                return resp.choices[0].message.content.strip()

        except Exception as e:
            logger.warning(f"LLM RAG provider {provider} failed: {e}")
            continue

    raise RuntimeError(
        f"Không thể kết nối với bất kỳ AI provider nào. Đã thử: {', '.join(tried)}. Vui lòng thử lại sau."
    )


# ─────────────────────────────────────────────
# 5. Main entry point
# ─────────────────────────────────────────────


def rag_answer(
    lecture_id: str,
    question: str,
    history: list[dict],
    supabase_admin,
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
    prefer: str = "deepseek",
) -> dict:
    """
    Full RAG pipeline. Returns:
        {
            "answer": str,
            "sources": list[{chunk_index, page_number, similarity}],
            "used_context": bool,
        }
    """
    # 1. Embed query (using Gemini embedding model, which is free/cheap)
    # We require gemini_key for query embedding as it matches stored chunk embeddings.
    query_vec = embed_query(question, gemini_key)

    sources: list[dict] = []
    context = ""
    lecture_summary = ""

    try:
        lec = (
            supabase_admin.table("lectures")
            .select("summary")
            .eq("id", lecture_id)
            .single()
            .execute()
        )
        lecture_summary = (lec.data or {}).get("summary") or ""
    except Exception as e:
        logger.warning("Could not load lecture summary: %s", e)

    if query_vec:
        # 2. Retrieve chunks (get more candidates for re-ranking)
        chunks = retrieve_chunks(
            lecture_id=lecture_id,
            query_embedding=query_vec,
            supabase_admin=supabase_admin,
            top_k=TOP_K_INITIAL,
            query_text=question,
        )

        # 2b. Re-rank
        if chunks:
            chunks = re_rank_chunks(question, chunks, gemini_key)

        # 3. Build context (summary + chunks)
        if chunks or lecture_summary:
            context, sources = build_context(chunks or [], lecture_summary)

    # 4. Call LLM (DeepSeek as preference, fallback to Gemini / Groq)
    answer = call_rag_llm(
        question=question,
        context=context or "(Không có nội dung bài giảng phù hợp)",
        history=history,
        gemini_key=gemini_key,
        groq_key=groq_key,
        deepseek_key=deepseek_key,
        prefer=prefer,
    )

    return {
        "answer": answer,
        "sources": sources,
        "used_context": bool(context),
    }
