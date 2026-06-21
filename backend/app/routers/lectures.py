"""
Lectures Router - Full CRUD + Document Upload + Embedding pipeline + Question Generation.
Phase 5 & 6 implementation.
"""

import logging
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Header, HTTPException, UploadFile

from app.models.schemas import (
    ApiResponse,
    GenerateQuestionsRequest,
    LectureCreate,
    LectureResponse,
)
from app.services.document_service import extract_text, validate_upload
from app.services.embedding_service import embed_and_store
from app.utils.auth_helpers import get_profile, get_token, get_user_from_token, require_teacher
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()


# ──────────────────────────────
# CRUD Endpoints
# ──────────────────────────────


@router.post("/", response_model=ApiResponse)
async def create_lecture(
    body: LectureCreate,
    token: str = Depends(get_token),
):
    """Create a new lecture. Teacher only."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    try:
        result = (
            supabase_admin.table("lectures")
            .insert(
                {
                    "teacher_id": user.id,
                    "title": body.title,
                    "description": body.description or "",
                    "embedding_status": "pending",
                }
            )
            .execute()
        )

        lecture = result.data[0] if result.data else {}

        # Invalidate analytics cache when new lecture is created
        try:
            from app.utils.cache import get_analytics_cache

            cache = get_analytics_cache()
            cache.delete(f"analytics:overview:{user.id}")
            logger.info(f"Invalidated analytics cache for user {user.id}")
        except Exception as cache_err:
            logger.warning(f"Cache invalidation failed: {cache_err}")

        return ApiResponse(
            success=True,
            message="Tạo bài giảng thành công",
            data=lecture,
        )
    except Exception as e:
        logger.error(f"Create lecture error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/", response_model=ApiResponse)
async def list_lectures(token: str = Depends(get_token)):
    """
    List lectures.
    - Teacher: only their own lectures
    - Student: all lectures (all teachers)
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    try:
        query = (
            supabase_admin.table("lectures")
            .select("*, profiles(full_name)")
            .order("created_at", desc=True)
        )

        if profile.get("role") == "teacher":
            query = query.eq("teacher_id", user.id)

        result = query.execute()
        return ApiResponse(
            success=True,
            message="",
            data={"lectures": result.data or [], "total": len(result.data or [])},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{lecture_id}", response_model=ApiResponse)
async def get_lecture(lecture_id: str, token: str = Depends(get_token)):
    """Get lecture detail."""
    supabase_admin = get_supabase_admin()
    get_user_from_token(token, supabase_admin)  # just verify auth

    try:
        result = (
            supabase_admin.table("lectures")
            .select("*, profiles(full_name, avatar_url)")
            .eq("id", lecture_id)
            .single()
            .execute()
        )

        if not result.data:
            raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

        return ApiResponse(success=True, message="", data=result.data)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{lecture_id}", response_model=ApiResponse)
async def update_lecture(
    lecture_id: str,
    body: LectureCreate,
    token: str = Depends(get_token),
):
    """Update lecture. Teacher (owner) only."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    try:
        # Verify ownership
        existing = (
            supabase_admin.table("lectures")
            .select("teacher_id")
            .eq("id", lecture_id)
            .single()
            .execute()
        )

        if not existing.data or existing.data["teacher_id"] != user.id:
            raise HTTPException(status_code=403, detail="Không có quyền chỉnh sửa bài giảng này")

        result = (
            supabase_admin.table("lectures")
            .update(
                {
                    "title": body.title,
                    "description": body.description or "",
                }
            )
            .eq("id", lecture_id)
            .execute()
        )

        return ApiResponse(
            success=True,
            message="Cập nhật bài giảng thành công",
            data=result.data[0] if result.data else {},
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{lecture_id}", response_model=ApiResponse)
async def delete_lecture(lecture_id: str, token: str = Depends(get_token)):
    """Delete lecture and all related data. Teacher (owner) only."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    try:
        existing = (
            supabase_admin.table("lectures")
            .select("teacher_id")
            .eq("id", lecture_id)
            .single()
            .execute()
        )

        if not existing.data or existing.data["teacher_id"] != user.id:
            raise HTTPException(status_code=403, detail="Không có quyền xóa bài giảng này")

        supabase_admin.table("lectures").delete().eq("id", lecture_id).execute()
        return ApiResponse(success=True, message="Xóa bài giảng thành công")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ──────────────────────────────
# Upload & Embed Endpoints
# ──────────────────────────────


@router.post("/{lecture_id}/upload", response_model=ApiResponse)
async def upload_document(
    lecture_id: str,
    file: UploadFile = File(...),
    token: str = Depends(get_token),
):
    """
    Upload PDF/DOCX/PPTX → extract text → save transcript to DB.
    Also uploads raw file to Supabase Storage.
    Teacher (owner) only.
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    # Verify lecture ownership
    existing = (
        supabase_admin.table("lectures")
        .select("teacher_id")
        .eq("id", lecture_id)
        .single()
        .execute()
    )
    if not existing.data or existing.data["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền upload cho bài giảng này")

    # Read file
    file_bytes = await file.read()
    filename = file.filename or "upload"

    # Validate
    try:
        validate_upload(filename, len(file_bytes))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Upload to Supabase Storage
    storage_path = f"{user.id}/{lecture_id}/{filename}"
    pdf_url = None
    try:
        supabase_admin.storage.from_("documents").upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": file.content_type or "application/octet-stream"},
        )
        # Get public URL (if bucket is public)
        url_resp = supabase_admin.storage.from_("documents").get_public_url(storage_path)
        pdf_url = url_resp
    except Exception as e:
        logger.warning(f"Storage upload failed (continuing): {e}")

    # Extract text
    try:
        doc = extract_text(filename, file_bytes)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    # Save transcript + pdf_url to DB
    update_data = {
        "transcript": doc.text,
        "embedding_status": "pending",
    }
    if pdf_url:
        update_data["pdf_url"] = pdf_url

    supabase_admin.table("lectures").update(update_data).eq("id", lecture_id).execute()

    # Invalidate question cache for this lecture when new document is uploaded
    try:
        from app.utils.cache import get_question_cache

        cache = get_question_cache()
        cache.invalidate_prefix(f"q_cache:{lecture_id}")
        logger.info(f"Invalidated question cache for lecture {lecture_id}")
    except Exception as cache_err:
        logger.warning(f"Question cache invalidation failed: {cache_err}")

    return ApiResponse(
        success=True,
        message=f"Upload thành công! Trích xuất được {doc.word_count} từ từ {doc.page_count} trang.",
        data={
            "file_type": doc.file_type,
            "page_count": doc.page_count,
            "char_count": doc.char_count,
            "word_count": doc.word_count,
            "preview": doc.text[:500] + "..." if len(doc.text) > 500 else doc.text,
            "pdf_url": pdf_url,
        },
    )


@router.post("/{lecture_id}/embed", response_model=ApiResponse)
async def create_embeddings(
    lecture_id: str,
    background_tasks: BackgroundTasks,
    token: str = Depends(get_token),
):
    """
    Generate vector embeddings from lecture transcript.
    Runs as background task to avoid timeout.
    Teacher (owner) only.
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    # Get lecture & transcript
    result = (
        supabase_admin.table("lectures")
        .select("teacher_id, transcript, embedding_status")
        .eq("id", lecture_id)
        .single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

    lecture = result.data
    if lecture["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền")

    if not lecture.get("transcript"):
        raise HTTPException(
            status_code=400, detail="Chưa có transcript. Vui lòng upload tài liệu trước."
        )

    if lecture.get("embedding_status") == "processing":
        raise HTTPException(status_code=400, detail="Đang xử lý embedding, vui lòng chờ...")

    # Run embedding in background
    background_tasks.add_task(
        embed_and_store,
        lecture_id,
        lecture["transcript"],
        supabase_admin,
    )

    return ApiResponse(
        success=True,
        message="Bắt đầu tạo embeddings! Quá trình này mất vài phút. Refresh lại trang để kiểm tra trạng thái.",
        data={"status": "processing"},
    )


# ──────────────────────────────
# Generate Questions (Phase 6)
# ──────────────────────────────


@router.post("/{lecture_id}/generate-questions", response_model=ApiResponse)
async def generate_questions_from_lecture(
    lecture_id: str,
    body: GenerateQuestionsRequest,
    token: str = Depends(get_token),
):
    """
    Generate questions from lecture transcript using Gemini/Groq LLM.
    Saves generated questions to the questions table.
    Teacher (owner) only.
    """
    from app.config import get_settings
    from app.services.question_gen import generate_questions

    settings = get_settings()
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    # Get lecture & transcript
    result = (
        supabase_admin.table("lectures")
        .select("teacher_id, transcript, title")
        .eq("id", lecture_id)
        .single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

    lecture = result.data
    if lecture["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền")

    if not lecture.get("transcript"):
        raise HTTPException(
            status_code=400,
            detail="Chưa có nội dung bài giảng. Vui lòng upload tài liệu trước.",
        )

    # Clamp count to reasonable range
    count = max(1, min(30, body.count))

    # 1. Check Cache
    from app.utils.cache import get_question_cache

    cache = get_question_cache()
    bloom_str = body.bloom_level.value if body.bloom_level else "mixed"
    cache_key = (
        f"q_cache:{lecture_id}:{count}:{body.question_type.value}:{bloom_str}:{body.language}"
    )

    cached_questions = cache.get(cache_key)
    if cached_questions:
        logger.info(f"QUESTIONS: Cache HIT for {cache_key}")
        return ApiResponse(
            success=True,
            message=f"Lấy {len(cached_questions)} câu hỏi từ cache.",
            data={"questions": cached_questions, "total": len(cached_questions)},
        )

    # Log start
    logger.info(f"QUESTIONS: Starting generation for lecture {lecture_id}")
    logger.info(f"QUESTIONS: Transcript length = {len(lecture['transcript'])} chars")
    logger.info(
        f"QUESTIONS: count={count}, type={body.question_type.value}, bloom={body.bloom_level}"
    )

    # Check API keys
    if not settings.GEMINI_API_KEY and not settings.GROQ_API_KEY and not settings.DEEPSEEK_API_KEY:
        logger.error("QUESTIONS: No LLM API keys configured")
        raise HTTPException(
            status_code=503,
            detail="Dịch vụ AI chưa được cấu hình. Vui lòng liên hệ admin để cấu hình DEEPSEEK_API_KEY, GEMINI_API_KEY hoặc GROQ_API_KEY",
        )

    try:
        questions = generate_questions(
            transcript=lecture["transcript"],
            count=count,
            question_type=body.question_type.value,
            bloom_level=body.bloom_level.value if body.bloom_level else None,
            language=body.language,
            gemini_key=settings.GEMINI_API_KEY,
            groq_key=settings.GROQ_API_KEY,
            deepseek_key=settings.DEEPSEEK_API_KEY,
        )
        logger.info(f"QUESTIONS: Generated {len(questions)} questions successfully")
    except ValueError as e:
        logger.error(f"QUESTIONS: Validation error: {e}")
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        logger.error(f"QUESTIONS: LLM error: {e}")
        raise HTTPException(
            status_code=502, detail=f"Lỗi từ dịch vụ AI: {str(e)}. Vui lòng thử lại sau."
        )
    except Exception as e:
        logger.error(f"QUESTIONS: Unexpected error: {e}")
        raise HTTPException(status_code=500, detail=f"Lỗi sinh câu hỏi: {str(e)}")

    # Save to DB
    rows = [{"lecture_id": lecture_id, **q} for q in questions]
    try:
        insert_result = supabase_admin.table("questions").insert(rows).execute()
        saved = insert_result.data or []
    except Exception as e:
        logger.error(f"DB insert questions error: {e}")
        raise HTTPException(status_code=500, detail=f"Lỗi lưu câu hỏi vào DB: {e}")

    # 4. Save to Cache
    if saved:
        cache.set(cache_key, saved)

    return ApiResponse(
        success=True,
        message=f"Đã sinh và lưu {len(saved)} câu hỏi vào ngân hàng câu hỏi.",
        data={"questions": saved, "total": len(saved)},
    )


# ──────────────────────────────
# Question Bank (Phase 6/8)
# ──────────────────────────────


@router.get("/{lecture_id}/questions", response_model=ApiResponse)
async def list_lecture_questions(
    lecture_id: str,
    token: str = Depends(get_token),
):
    """List all questions generated for a specific lecture."""
    supabase_admin = get_supabase_admin()
    get_user_from_token(token, supabase_admin)  # just verify auth

    try:
        result = (
            supabase_admin.table("questions")
            .select("*")
            .eq("lecture_id", lecture_id)
            .order("created_at", desc=True)
            .execute()
        )

        return ApiResponse(success=True, message="", data=result.data or [])
    except Exception as e:
        logger.error(f"list_lecture_questions error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
