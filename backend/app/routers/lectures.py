"""
Lectures Router - Full CRUD + Document Upload + Embedding pipeline + Question Generation.
Phase 5 & 6 implementation.
"""

import logging
from typing import Optional

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Header,
    HTTPException,
    Query,
    UploadFile,
)

from app.middleware.sanitization import InputSanitizer
from app.models.schemas import (
    ApiResponse,
    GenerateQuestionsRequest,
    LectureCreate,
    LectureResponse,
)
from app.services.document_pipeline import process_lecture_document
from app.services.document_service import get_max_upload_mb, validate_upload
from app.services.embedding_service import embed_and_store
from app.utils.auth_helpers import (
    get_profile,
    get_token,
    get_user_from_token,
    require_lecture_access,
    require_teacher,
)
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()


def _attach_signed_media_urls(lecture: dict, supabase_admin) -> dict:
    """Add short-lived media URLs after the caller's lecture access was checked."""
    item = dict(lecture)
    for path_field, url_field, bucket in (
        ("document_path", "pdf_url", "documents"),
        ("video_path", "video_url", "videos"),
    ):
        storage_path = item.get(path_field)
        if not storage_path:
            continue
        try:
            signed = supabase_admin.storage.from_(bucket).create_signed_url(storage_path, 3600)
            item[url_field] = signed.get("signedURL") or signed.get("signed_url")
        except Exception as error:
            logger.warning("Could not sign %s path: %s", bucket, error)
            item[url_field] = None
    return item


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
            .select("*, profiles!lectures_teacher_id_fkey(full_name)")
            .order("created_at", desc=True)
        )

        if profile.get("role") == "teacher":
            query = query.eq("teacher_id", user.id)
        elif profile.get("role") == "student":
            enrollments = (
                supabase_admin.table("lecture_enrollments")
                .select("lecture_id")
                .eq("student_id", user.id)
                .execute()
            )
            lecture_ids = [row["lecture_id"] for row in enrollments.data or []]
            if not lecture_ids:
                return ApiResponse(
                    success=True,
                    message="",
                    data={"lectures": [], "total": 0},
                )
            query = query.eq("is_published", True).in_("id", lecture_ids)

        result = query.execute()
        lectures = [
            _attach_signed_media_urls(lecture, supabase_admin)
            for lecture in result.data or []
        ]
        return ApiResponse(
            success=True,
            message="",
            data={"lectures": lectures, "total": len(lectures)},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{lecture_id}", response_model=ApiResponse)
async def get_lecture(lecture_id: str, token: str = Depends(get_token)):
    """Get lecture detail."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    try:
        require_lecture_access(lecture_id, user.id, profile, supabase_admin)
        result = (
            supabase_admin.table("lectures")
            .select("*, profiles!lectures_teacher_id_fkey(full_name, avatar_url)")
            .eq("id", lecture_id)
            .single()
            .execute()
        )

        if not result.data:
            raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

        return ApiResponse(
            success=True,
            message="",
            data=_attach_signed_media_urls(result.data, supabase_admin),
        )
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


@router.put("/{lecture_id}/publish", response_model=ApiResponse)
async def publish_lecture(
    lecture_id: str,
    published: bool = Query(...),
    token: str = Depends(get_token),
):
    """Publish or unpublish a lecture owned by the current teacher."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_lecture_access(
        lecture_id,
        user.id,
        profile,
        supabase_admin,
        owner_only=profile.get("role") != "admin",
    )
    result = (
        supabase_admin.table("lectures")
        .update({"is_published": published})
        .eq("id", lecture_id)
        .execute()
    )
    return ApiResponse(
        success=True,
        message="Đã công bố bài giảng" if published else "Đã ẩn bài giảng",
        data=result.data[0] if result.data else {},
    )


@router.post("/{lecture_id}/enroll/{student_id}", response_model=ApiResponse)
async def enroll_student(
    lecture_id: str,
    student_id: str,
    token: str = Depends(get_token),
):
    """Enroll a verified student into a teacher-owned lecture."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_lecture_access(
        lecture_id,
        user.id,
        profile,
        supabase_admin,
        owner_only=profile.get("role") != "admin",
    )
    student = (
        supabase_admin.table("profiles")
        .select("id, role")
        .eq("id", student_id)
        .single()
        .execute()
    )
    if not student.data or student.data.get("role") != "student":
        raise HTTPException(status_code=400, detail="Tài khoản sinh viên không hợp lệ")
    result = (
        supabase_admin.table("lecture_enrollments")
        .upsert({"lecture_id": lecture_id, "student_id": student_id})
        .execute()
    )
    return ApiResponse(success=True, message="Đã ghi danh sinh viên", data=result.data)


@router.post("/{lecture_id}/enroll", response_model=ApiResponse)
async def enroll_student_by_email(
    lecture_id: str,
    email: str = Query(..., min_length=3, max_length=320),
    token: str = Depends(get_token),
):
    """Enroll a student by their verified account email."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_lecture_access(
        lecture_id,
        user.id,
        profile,
        supabase_admin,
        owner_only=profile.get("role") != "admin",
    )
    student = (
        supabase_admin.table("profiles")
        .select("id, role")
        .ilike("email", email.strip())
        .single()
        .execute()
    )
    if not student.data or student.data.get("role") != "student":
        raise HTTPException(status_code=404, detail="Không tìm thấy tài khoản sinh viên")
    result = (
        supabase_admin.table("lecture_enrollments")
        .upsert({"lecture_id": lecture_id, "student_id": student.data["id"]})
        .execute()
    )
    return ApiResponse(success=True, message="Đã ghi danh sinh viên", data=result.data)


@router.delete("/{lecture_id}/enroll/{student_id}", response_model=ApiResponse)
async def remove_student_enrollment(
    lecture_id: str,
    student_id: str,
    token: str = Depends(get_token),
):
    """Remove a student from a teacher-owned lecture."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_lecture_access(
        lecture_id,
        user.id,
        profile,
        supabase_admin,
        owner_only=profile.get("role") != "admin",
    )
    supabase_admin.table("lecture_enrollments").delete().eq("lecture_id", lecture_id).eq(
        "student_id", student_id
    ).execute()
    return ApiResponse(success=True, message="Đã hủy ghi danh")


# ──────────────────────────────
# Upload & Embed Endpoints
# ──────────────────────────────


@router.post("/{lecture_id}/upload", response_model=ApiResponse)
async def upload_document(
    lecture_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    token: str = Depends(get_token),
):
    """
    Thin upload: store PDF/DOCX/PPTX on Storage, queue async extract→summary→embed.
    Teacher (owner) only.
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    # Verify lecture ownership
    existing = (
        supabase_admin.table("lectures")
        .select("teacher_id, embedding_status")
        .eq("id", lecture_id)
        .single()
        .execute()
    )
    if not existing.data or existing.data["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền upload cho bài giảng này")

    if existing.data.get("embedding_status") == "processing":
        raise HTTPException(
            status_code=400,
            detail="Đang xử lý tài liệu. Vui lòng chờ hoàn tất hoặc thử lại sau.",
        )

    # Read file
    file_bytes = await file.read()
    filename = InputSanitizer.sanitize_filename(file.filename or "upload")

    # Validate
    try:
        validate_upload(filename, len(file_bytes))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Upload to InsForge Storage (presigned S3 on Cloud)
    storage_path = f"{user.id}/{lecture_id}/{filename}"
    pdf_url = None
    try:
        upload_meta = supabase_admin.storage.from_("documents").upload(
            path=storage_path,
            file=file_bytes,
            file_options={
                "content-type": file.content_type or "application/octet-stream",
                "upsert": "true",
            },
        )
        # Strategy may return a canonical key — persist that for reprocess/download.
        if isinstance(upload_meta, dict) and upload_meta.get("key"):
            storage_path = upload_meta["key"]
        signed = supabase_admin.storage.from_("documents").create_signed_url(storage_path, 3600)
        pdf_url = signed.get("signedURL") or signed.get("signed_url")
    except Exception as e:
        logger.error(f"Storage upload failed: {e}")
        detail = "Không thể lưu tài liệu. Vui lòng thử lại."
        err = str(e)
        if err:
            detail = f"{detail} ({err[:180]})"
        raise HTTPException(status_code=503, detail=detail)

    # Queue processing — do not extract in-request
    supabase_admin.table("lectures").update(
        {
            "document_path": storage_path,
            "pdf_url": None,
            "transcript": None,
            "summary": None,
            "embedding_status": "queued",
            "process_error": "",
            "process_progress": 0,
        }
    ).eq("id", lecture_id).execute()

    background_tasks.add_task(process_lecture_document, lecture_id)

    # Invalidate question cache for this lecture when new document is uploaded
    try:
        from app.utils.cache import get_question_cache

        cache = get_question_cache()
        cache.invalidate_prefix(f"q_cache:{lecture_id}")
        logger.info(f"Invalidated question cache for lecture {lecture_id}")
    except Exception as cache_err:
        logger.warning(f"Question cache invalidation failed: {cache_err}")

    max_mb = get_max_upload_mb()
    return ApiResponse(
        success=True,
        message="Upload thành công! Đang xử lý tài liệu ở nền (trích xuất → tóm tắt → embeddings).",
        data={
            "status": "queued",
            "file_type": filename.rsplit(".", 1)[-1].lower() if "." in filename else "",
            "page_count": 0,
            "char_count": 0,
            "word_count": 0,
            "preview": "",
            "pdf_url": pdf_url,
            "max_upload_mb": max_mb,
        },
    )


@router.post("/{lecture_id}/reprocess", response_model=ApiResponse)
async def reprocess_document(
    lecture_id: str,
    background_tasks: BackgroundTasks,
    token: str = Depends(get_token),
):
    """
    Re-run extract → summary → embed from an existing document_path.
    Teacher (owner) only. Idempotent retry after failure or stuck jobs.
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    result = (
        supabase_admin.table("lectures")
        .select("teacher_id, document_path, embedding_status")
        .eq("id", lecture_id)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")
    lecture = result.data
    if lecture["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền")

    if not lecture.get("document_path"):
        raise HTTPException(
            status_code=400,
            detail="Chưa có tài liệu trên Storage. Vui lòng upload trước.",
        )

    if lecture.get("embedding_status") == "processing":
        raise HTTPException(status_code=400, detail="Đang xử lý, vui lòng chờ...")

    supabase_admin.table("lectures").update(
        {
            "embedding_status": "queued",
            "process_error": "",
            "process_progress": 0,
        }
    ).eq("id", lecture_id).execute()

    background_tasks.add_task(process_lecture_document, lecture_id)

    return ApiResponse(
        success=True,
        message="Đã xếp hàng xử lý lại tài liệu.",
        data={"status": "queued"},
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
        questions = [
            sanitized
            for question in questions
            if (sanitized := InputSanitizer.sanitize_question(question)) is not None
        ]
        if not questions:
            raise ValueError("Dịch vụ AI không trả về câu hỏi hợp lệ")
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


@router.post("/{lecture_id}/generate-script", response_model=ApiResponse)
async def generate_script_from_lecture(
    lecture_id: str,
    token: str = Depends(get_token),
):
    """
    Generate a short video script from lecture transcript using LLM.
    Teacher (owner) only.
    """
    from app.config import get_settings
    from app.services.script_gen import generate_script

    settings = get_settings()
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    # Get lecture & transcript
    result = (
        supabase_admin.table("lectures")
        .select("teacher_id, transcript")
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

    # Check API keys
    if not settings.GEMINI_API_KEY and not settings.GROQ_API_KEY and not settings.DEEPSEEK_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Dịch vụ AI chưa được cấu hình.",
        )

    try:
        script_text = generate_script(
            transcript=lecture["transcript"],
            gemini_key=settings.GEMINI_API_KEY,
            groq_key=settings.GROQ_API_KEY,
            deepseek_key=settings.DEEPSEEK_API_KEY,
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        logger.error(f"SCRIPT_GEN: Unexpected error: {e}")
        raise HTTPException(status_code=500, detail=f"Lỗi sinh kịch bản: {str(e)}")

    return ApiResponse(
        success=True,
        message="Sinh kịch bản thành công",
        data={"script": script_text},
    )

@router.post("/{lecture_id}/generate-script-stream")
async def generate_script_stream_endpoint(
    lecture_id: str,
    token: str = Depends(get_token),
):
    from fastapi.responses import StreamingResponse
    from app.config import get_settings
    from app.services.script_gen import generate_script_stream

    settings = get_settings()
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    require_teacher(profile)

    result = (
        supabase_admin.table("lectures")
        .select("teacher_id, transcript")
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

    if not settings.DEEPSEEK_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Streaming yêu cầu DEEPSEEK_API_KEY.",
        )

    def event_generator():
        try:
            generator = generate_script_stream(
                transcript=lecture["transcript"],
                deepseek_key=settings.DEEPSEEK_API_KEY,
            )
            for chunk in generator:
                if chunk:
                    # Escape newlines for SSE
                    escaped = chunk.replace("\\", "\\\\").replace("\\n", "\\\\n").replace('"', '\\"')
                    yield f'data: {{"text": "{escaped}"}}\n\n'
            yield 'data: {"done": true}\n\n'
        except Exception as e:
            logger.error(f"STREAM_GEN Error: {e}")
            yield f'data: {{"error": "{str(e)}"}}\n\n'

    return StreamingResponse(event_generator(), media_type="text/event-stream")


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
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    
    # allow students to access if they are enrolled (handled by require_lecture_access)
    require_lecture_access(lecture_id, user.id, profile, supabase_admin)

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
