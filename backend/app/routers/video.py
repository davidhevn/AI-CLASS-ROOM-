"""
Video Router - Lip-sync video creation and management.
Phase 9: Full pipeline with TTS, LivePortrait, post-processing.
"""

import asyncio
import ipaddress
import logging
import os
import socket
import uuid
from datetime import datetime, timezone
from typing import Optional
from urllib.parse import urlparse

from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException, Query

from app.models.schemas import ApiResponse
from app.services.tts_service import generate_speech, get_available_voices
from app.services.video_postprocess import (
    add_watermark,
    burn_subtitles,
    check_ffmpeg,
    reencode_video,
)
from app.services.video_service import check_space_status, cleanup_temp_files, create_lipsync_video
from app.utils.auth_helpers import (
    get_profile,
    get_token,
    get_user_from_token,
    require_lecture_access,
)
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()

# Temp directory
TEMP_DIR = "temp"


def validate_public_image_url(image_url: str) -> str:
    """Reject local/private targets before sending an image URL to an external worker."""
    parsed = urlparse(image_url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail="Image URL must be a public HTTPS URL")

    try:
        addresses = {
            info[4][0]
            for info in socket.getaddrinfo(parsed.hostname, parsed.port or 443, type=socket.SOCK_STREAM)
        }
    except socket.gaierror:
        raise HTTPException(status_code=400, detail="Image host could not be resolved")

    for address in addresses:
        ip = ipaddress.ip_address(address)
        if not ip.is_global:
            raise HTTPException(status_code=400, detail="Private or local image hosts are blocked")

    extension = os.path.splitext(parsed.path.lower())[1]
    if extension not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(status_code=400, detail="Image must be JPG, PNG, or WebP")
    return image_url


def attach_signed_video_url(job: dict, supabase) -> dict:
    """Replace a stored private path with a short-lived URL for an authorized caller."""
    item = dict(job)
    stored = item.get("output_video_url")
    if stored and not str(stored).startswith(("http://", "https://")):
        signed = supabase.storage.from_("videos").create_signed_url(stored, 3600)
        item["output_video_url"] = signed.get("signedURL") or signed.get("signed_url")
    return item


async def run_video_pipeline(
    lecture_id: str,
    script_text: str,
    teacher_image_url: str,
    job_id: str,
    language: str = "vi",
    voice_overide: Optional[str] = None,
    add_subtitles: bool = True,
    add_watermark_text: Optional[str] = None,
):
    """
    Background Task: TTS → Lip-sync → Post-process → Upload → Update DB.
    """
    supabase = get_supabase_admin()
    temp_dir = TEMP_DIR

    # Ensure temp directory exists
    os.makedirs(temp_dir, exist_ok=True)

    # File paths
    audio_path = os.path.join(temp_dir, f"{job_id}.mp3")
    subtitle_path = os.path.join(temp_dir, f"{job_id}.srt")
    raw_video_path = os.path.join(temp_dir, f"{job_id}_raw.mp4")
    final_video_path = os.path.join(temp_dir, f"{job_id}.mp4")

    files_to_cleanup = [audio_path, subtitle_path, raw_video_path, final_video_path]

    try:
        logger.info(f"VIDEO: Starting pipeline for job {job_id}")

        # Update job status
        current_job = (
            supabase.table("video_jobs")
            .select("attempt_count")
            .eq("id", job_id)
            .single()
            .execute()
        )
        attempt_count = int((current_job.data or {}).get("attempt_count") or 0) + 1
        supabase.table("video_jobs").update(
            {
                "status": "processing",
                "started_at": datetime.now(timezone.utc).isoformat(),
                "attempt_count": attempt_count,
                "error_message": None,
            }
        ).eq("id", job_id).execute()

        # Step 1: TTS
        logger.info("VIDEO: Step 1 - Generating speech...")
        tts_result = await generate_speech(
            script_text,
            audio_path,
            language=language,
            voice=voice_overide,
            generate_subtitles=add_subtitles,
        )
        generated_subtitle_path = tts_result.get("subtitle_path")
        if generated_subtitle_path:
            files_to_cleanup.append(generated_subtitle_path)

        # Step 2: Lip-sync with LivePortrait
        logger.info("VIDEO: Step 2 - Lip-sync...")
        create_lipsync_video(
            teacher_image_url,
            audio_path,
            raw_video_path,
        )

        # Step 3: Post-processing (if FFmpeg available)
        if check_ffmpeg():
            logger.info("VIDEO: Step 3 - Post-processing...")
            postprocess_source = raw_video_path
            if add_subtitles and generated_subtitle_path:
                subtitled_path = os.path.join(temp_dir, f"{job_id}_subtitled.mp4")
                burn_subtitles(raw_video_path, generated_subtitle_path, subtitled_path)
                files_to_cleanup.append(subtitled_path)
                postprocess_source = subtitled_path

            watermark_path = os.path.join(temp_dir, f"{job_id}_watermark.mp4")
            add_watermark(
                postprocess_source,
                watermark_path,
                watermark_text=add_watermark_text or "AI Class Room",
            )
            files_to_cleanup.append(watermark_path)

            # Re-encode
            reencode_video(
                watermark_path,
                final_video_path,
                resolution=(1280, 720),
            )
        else:
            raise RuntimeError("FFmpeg is required to apply the mandatory watermark")

        # Step 4: Upload to Supabase Storage
        logger.info("VIDEO: Step 4 - Uploading to storage...")
        storage_path = f"{lecture_id}/{job_id}.mp4"

        with open(final_video_path, "rb") as f:
            supabase.storage.from_("videos").upload(
                path=storage_path,
                file=f.read(),
                file_options={"content-type": "video/mp4"},
            )

        # Step 5: Update DB
        supabase.table("video_jobs").update(
            {
                "status": "completed",
                "output_video_url": storage_path,
                "completed_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("id", job_id).execute()

        supabase.table("lectures").update(
            {"video_path": storage_path, "video_url": None}
        ).eq("id", lecture_id).execute()

        logger.info(f"VIDEO: Pipeline completed for {job_id}")

    except Exception as e:
        logger.error(f"VIDEO: Pipeline failed: {e}")
        supabase.table("video_jobs").update(
            {
                "status": "failed",
                "error_message": str(e),
            }
        ).eq("id", job_id).execute()

    finally:
        # Cleanup
        cleanup_temp_files(files_to_cleanup)


async def recover_incomplete_video_jobs():
    """Resume durable queued/processing jobs after a web process restart."""
    supabase = get_supabase_admin()
    try:
        result = (
            supabase.table("video_jobs")
            .select("*")
            .in_("status", ["queued", "processing"])
            .order("created_at")
            .limit(5)
            .execute()
        )
        for job in result.data or []:
            if int(job.get("attempt_count") or 0) >= 3:
                supabase.table("video_jobs").update(
                    {"status": "failed", "error_message": "Maximum retry count reached"}
                ).eq("id", job["id"]).execute()
                continue
            asyncio.create_task(
                run_video_pipeline(
                    job["lecture_id"],
                    job["script_text"],
                    job["teacher_image_url"],
                    job["id"],
                    job.get("language") or "vi",
                    job.get("voice"),
                    bool(job.get("add_subtitles", True)),
                    job.get("watermark_text") or "AI Class Room",
                )
            )
    except Exception:
        logger.exception("Could not recover incomplete video jobs")


@router.get("/check", response_model=ApiResponse)
async def check_video_system():
    """
    Check if video creation system is available.
    """
    ffmpeg_ok = check_ffmpeg()
    hf_status = check_space_status()

    return ApiResponse(
        success=True,
        message="Video system status",
        data={
            "ffmpeg_available": ffmpeg_ok,
            "huggingface_space": hf_status,
        },
    )


@router.get("/voices", response_model=ApiResponse)
async def list_voices(language: str = Query("vi", pattern="(vi|en)")):
    """
    Get available TTS voices.
    """
    voices = get_available_voices(language)
    return ApiResponse(success=True, data=voices)


@router.post("/{lecture_id}/create", response_model=ApiResponse)
async def create_video(
    lecture_id: str,
    background_tasks: BackgroundTasks,
    token: str = Depends(get_token),
    language: str = Query("vi", pattern="(vi|en)"),
    voice: Optional[str] = None,
    add_subtitles: bool = True,
    watermark_text: Optional[str] = None,
    body: dict = None,  # Accept JSON body
):
    """
    Submit a video creation job.

    Args:
        lecture_id: UUID of the lecture
        language: Language code (vi/en)
        voice: Specific voice ID (optional)
        add_subtitles: Whether to add burnt-in subtitles
        watermark_text: Optional watermark text
        body: JSON body with script_text and teacher_image_url
    """
    # Extract from body
    if not body:
        raise HTTPException(status_code=400, detail="Request body required")
    script_text = body.get("script_text", "")
    teacher_image_url = body.get("teacher_image_url", "")

    supabase = get_supabase_admin()

    # Verify token and get user
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    # Only teachers can create videos
    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền tạo video")

    # Verify lecture exists and ownership
    lecture = (
        supabase.table("lectures")
        .select("id, teacher_id, title")
        .eq("id", lecture_id)
        .single()
        .execute()
    )

    if not lecture.data:
        raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

    if profile.get("role") == "teacher" and lecture.data["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền tạo video cho bài giảng này")

    # Validate inputs
    if not script_text.strip():
        raise HTTPException(status_code=400, detail="Script text cannot be empty")

    if not teacher_image_url.strip():
        raise HTTPException(status_code=400, detail="Teacher image is required")

    image_url = validate_public_image_url(teacher_image_url.strip())

    if len(script_text) > 10000:
        raise HTTPException(status_code=400, detail="Script too long (max 10000 chars)")

    # Create job
    job_id = str(uuid.uuid4())
    job_data = {
        "id": job_id,
        "lecture_id": lecture_id,
        "teacher_id": user.id,
        "script_text": script_text,
        "teacher_image_url": image_url,
        "status": "queued",
        "language": language,
        "voice": voice,
        "add_subtitles": add_subtitles,
        "watermark_text": watermark_text or "AI Class Room",
        "attempt_count": 0,
    }

    try:
        supabase.table("video_jobs").insert(job_data).execute()

        # Start background pipeline
        background_tasks.add_task(
            run_video_pipeline,
            lecture_id,
            script_text,
            image_url,
            job_id,
            language,
            voice,
            add_subtitles,
            watermark_text,
        )

        return ApiResponse(
            success=True,
            message="Video creation started. This may take several minutes.",
            data={
                "job_id": job_id,
                "status": "queued",
                "estimated_time": "2-5 minutes",
            },
        )

    except Exception as e:
        logger.error(f"Create video error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/jobs/{job_id}/retry", response_model=ApiResponse)
async def retry_video_job(
    job_id: str,
    background_tasks: BackgroundTasks,
    token: str = Depends(get_token),
):
    """Retry a failed video job, up to three total attempts."""
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)
    result = supabase.table("video_jobs").select("*").eq("id", job_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")
    job = result.data
    if job.get("teacher_id") != user.id and profile.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    if job.get("status") != "failed":
        raise HTTPException(status_code=409, detail="Only failed jobs can be retried")
    if int(job.get("attempt_count") or 0) >= 3:
        raise HTTPException(status_code=409, detail="Maximum retry count reached")

    supabase.table("video_jobs").update({"status": "queued", "error_message": None}).eq(
        "id", job_id
    ).execute()
    background_tasks.add_task(
        run_video_pipeline,
        job["lecture_id"],
        job["script_text"],
        job["teacher_image_url"],
        job_id,
        job.get("language") or "vi",
        job.get("voice"),
        bool(job.get("add_subtitles", True)),
        job.get("watermark_text") or "AI Class Room",
    )
    return ApiResponse(success=True, message="Video job queued for retry", data={"job_id": job_id})


@router.get("/jobs/{job_id}/status", response_model=ApiResponse)
async def get_job_status(
    job_id: str,
    token: str = Depends(get_token),
):
    """Get video creation job status."""
    supabase = get_supabase_admin()

    # Verify user
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)
    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới xem được video jobs")

    result = supabase.table("video_jobs").select("*").eq("id", job_id).single().execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")

    job = result.data

    # Check ownership (teacher can see own jobs, students can only see if associated)
    if job.get("teacher_id") != user.id and profile.get("role") not in ["admin"]:
        # Students = check if they have a session for this lecture
        raise HTTPException(status_code=403, detail="Not authorized")

    return ApiResponse(success=True, data=attach_signed_video_url(job, supabase))


@router.get("/jobs", response_model=ApiResponse)
async def list_jobs(
    lecture_id: Optional[str] = None,
    status_filter: Optional[str] = None,
    token: str = Depends(get_token),
):
    """List video jobs."""
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    query = supabase.table("video_jobs").select("*")

    # Teachers see their own jobs
    if profile.get("role") == "teacher":
        query = query.eq("teacher_id", user.id)

    if lecture_id:
        query = query.eq("lecture_id", lecture_id)

    if status_filter:
        query = query.eq("status", status_filter)

    result = query.order("created_at", desc=True).limit(20).execute()

    return ApiResponse(
        success=True,
        data=[attach_signed_video_url(job, supabase) for job in result.data or []],
    )


# ============================
# VIDEO PROGRESS TRACKING
# ============================


@router.post("/{lecture_id}/watch-progress", response_model=ApiResponse)
async def update_watch_progress(
    lecture_id: str,
    watch_time_seconds: int = Query(0, ge=0),
    last_position_seconds: int = Query(0, ge=0),
    total_duration_seconds: int = Query(0, ge=0),
    token: str = Depends(get_token),
):
    """
    Update video watch progress for a student.

    Args:
        watch_time_seconds: Total seconds watched in session
        last_position_seconds: Current position in video
        total_duration_seconds: Total video duration (from video metadata)
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)
    if profile.get("role") != "student":
        raise HTTPException(status_code=403, detail="Chỉ sinh viên mới cập nhật tiến độ")
    lecture = require_lecture_access(lecture_id, user.id, profile, supabase)

    if not lecture.get("video_url") and not lecture.get("video_path"):
        raise HTTPException(status_code=400, detail="Bài giảng chưa có video")
    if total_duration_seconds <= 0:
        raise HTTPException(status_code=400, detail="Thời lượng video không hợp lệ")
    if last_position_seconds > total_duration_seconds:
        raise HTTPException(status_code=400, detail="Vị trí xem vượt quá thời lượng video")

    previous = (
        supabase.table("video_progress")
        .select("*")
        .eq("student_id", user.id)
        .eq("lecture_id", lecture_id)
        .limit(1)
        .execute()
    )
    previous_row = previous.data[0] if previous.data else {}
    previous_watch = int(previous_row.get("watch_time_seconds") or 0)
    elapsed_allowance = 15
    if previous_row.get("updated_at"):
        try:
            previous_update = datetime.fromisoformat(
                str(previous_row["updated_at"]).replace("Z", "+00:00")
            )
            elapsed_allowance = max(
                15,
                int((datetime.now(timezone.utc) - previous_update).total_seconds() * 1.5),
            )
        except ValueError:
            pass
    verified_watch_time = min(
        total_duration_seconds,
        max(previous_watch, min(watch_time_seconds, previous_watch + elapsed_allowance)),
    )
    completion_percent = round(
        min(last_position_seconds, verified_watch_time) / total_duration_seconds * 100,
        2,
    )

    # Upsert progress
    progress_data = {
        "student_id": user.id,
        "lecture_id": lecture_id,
        "watch_time_seconds": verified_watch_time,
        "last_position_seconds": last_position_seconds,
        "total_duration_seconds": total_duration_seconds,
        "completion_percent": completion_percent,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    try:
        # Try to update first
        result = (
            supabase.table("video_progress")
            .update(progress_data)
            .eq("student_id", user.id)
            .eq("lecture_id", lecture_id)
            .execute()
        )

        # If no rows updated, insert new
        if not result.data:
            supabase.table("video_progress").insert(progress_data).execute()

        return ApiResponse(
            success=True,
            message="Đã cập nhật tiến độ xem",
            data={
                "last_position": last_position_seconds,
                "completion_percent": completion_percent,
            },
        )
    except Exception as e:
        logger.error(f"Update progress error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{lecture_id}/watch-progress", response_model=ApiResponse)
async def get_watch_progress(
    lecture_id: str,
    token: str = Depends(get_token),
):
    """Get video watch progress for current user."""
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)
    require_lecture_access(lecture_id, user.id, profile, supabase)

    result = (
        supabase.table("video_progress")
        .select("*")
        .eq("student_id", user.id)
        .eq("lecture_id", lecture_id)
        .single()
        .execute()
    )

    if not result.data:
        return ApiResponse(
            success=True,
            message="Chưa có tiến độ",
            data={
                "watch_time_seconds": 0,
                "last_position_seconds": 0,
                "completion_percent": 0,
                "total_duration_seconds": 0,
            },
        )

    return ApiResponse(success=True, data=result.data)


@router.get("/{lecture_id}/video-stats", response_model=ApiResponse)
async def get_video_stats(
    lecture_id: str,
    token: str = Depends(get_token),
):
    """
    Get video watching statistics (Teacher only).
    Shows how many students watched and completion rates.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    # Only teachers can see stats
    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới xem được thống kê")

    # Verify lecture ownership
    lecture = (
        supabase.table("lectures").select("teacher_id").eq("id", lecture_id).single().execute()
    )

    if not lecture.data:
        raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

    if profile.get("role") == "teacher" and lecture.data["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền xem thống kê")

    # Get all progress records
    result = (
        supabase.table("video_progress")
        .select("*, profiles!video_progress_student_id_fkey(full_name)")
        .eq("lecture_id", lecture_id)
        .execute()
    )

    progress_records = result.data or []

    if not progress_records:
        return ApiResponse(
            success=True,
            data={
                "total_watchers": 0,
                "avg_completion": 0,
                "completed_count": 0,
                "students": [],
            },
        )

    # Calculate stats
    total = len(progress_records)
    completed = sum(1 for p in progress_records if p.get("completion_percent", 0) >= 90)
    avg_completion = sum(p.get("completion_percent", 0) for p in progress_records) / total

    students = [
        {
            "student_id": p.get("student_id"),
            "full_name": (p.get("profiles") or {}).get("full_name", "N/A"),
            "completion_percent": p.get("completion_percent", 0),
            "watch_time_seconds": p.get("watch_time_seconds", 0),
            "last_watched": p.get("updated_at"),
        }
        for p in progress_records
    ]

    return ApiResponse(
        success=True,
        data={
            "total_watchers": total,
            "avg_completion": round(avg_completion, 1),
            "completed_count": completed,
            "students": students,
        },
    )
