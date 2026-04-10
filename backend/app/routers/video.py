"""
Video Router - Lip-sync video creation and management.
Phase 9 implementation: Integrates TTS and LivePortrait AI.
"""

import logging
import os
import uuid
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException

from app.models.schemas import ApiResponse
from app.services.tts_service import generate_speech
from app.services.video_service import cleanup_temp_files, create_lipsync_video
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()

# --- Auth Helper (Reused from lectures.py) ---
def get_token(authorization: Optional[str] = Header(None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token không hợp lệ")
    return authorization.replace("Bearer ", "")

async def run_video_pipeline(
    lecture_id: str,
    script_text: str,
    teacher_image_url: str,
    job_id: str,
    language: str = "vi"
):
    """
    Background Task: TTS -> Lip-sync -> Upload -> Update DB.
    """
    supabase = get_supabase_admin()
    
    # Paths for temp files
    temp_dir = "temp"
    audio_path = os.path.join(temp_dir, f"{job_id}.mp3")
    video_path = os.path.join(temp_dir, f"{job_id}.mp4")
    
    try:
        # Update job status: processing
        supabase.table("video_jobs").update({
            "status": "processing",
            "started_at": "now()"
        }).eq("id", job_id).execute()

        # 1. TTS: Text to Speech
        await generate_speech(script_text, audio_path, language=language)

        # 2. Lip-sync: Image + Audio to Video
        create_lipsync_video(teacher_image_url, audio_path, video_path)

        # 3. Upload video to Supabase Storage
        storage_path = f"videos/{lecture_id}/{job_id}.mp4"
        with open(video_path, "rb") as f:
            supabase.storage.from_("videos").upload(
                path=storage_path,
                file=f,
                file_options={"content-type": "video/mp4"}
            )
        
        video_url = supabase.storage.from_("videos").get_public_url(storage_path)

        # 4. Update DB
        supabase.table("video_jobs").update({
            "status": "completed",
            "output_video_url": video_url,
            "completed_at": "now()"
        }).eq("id", job_id).execute()

        # Update lecture video_url
        supabase.table("lectures").update({
            "video_url": video_url
        }).eq("id", lecture_id).execute()

        logger.info(f"Video Pipeline thành công cho Lecture {lecture_id}")

    except Exception as e:
        logger.error(f"Video Pipeline thất bại: {e}")
        supabase.table("video_jobs").update({
            "status": "failed",
            "error_message": str(e)
        }).eq("id", job_id).execute()
    
    finally:
        # Cleanup temp files
        cleanup_temp_files([audio_path, video_path])

@router.post("/{lecture_id}/create", response_model=ApiResponse)
async def create_video(
    lecture_id: str,
    script_text: str,
    teacher_image_url: str,
    background_tasks: BackgroundTasks,
    token: str = Depends(get_token)
):
    """
    Submit a video creation job. Runs as background task.
    """
    supabase = get_supabase_admin()
    
    # 1. Verify access (Teacher only - simplified here for demo)
    # In production, check if user is owner of the lecture
    
    # 2. Create job record
    job_id = str(uuid.uuid4())
    job_data = {
        "id": job_id,
        "lecture_id": lecture_id,
        "script_text": script_text,
        "teacher_image_url": teacher_image_url,
        "status": "queued"
    }
    
    try:
        supabase.table("video_jobs").insert(job_data).execute()
        
        # 3. Start pipeline in background
        background_tasks.add_task(
            run_video_pipeline, 
            lecture_id, 
            script_text, 
            teacher_image_url, 
            job_id
        )
        
        return ApiResponse(
            success=True,
            message="Đã nhận yêu cầu tạo video. Quá trình xử lý Lip-sync có thể mất vài phút.",
            data={"job_id": job_id, "status": "queued"}
        )
    except Exception as e:
        logger.error(f"Create video job error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/jobs/{job_id}/status", response_model=ApiResponse)
async def get_job_status(job_id: str):
    """Get video creation job status and result."""
    supabase = get_supabase_admin()
    result = supabase.table("video_jobs").select("*").eq("id", job_id).single().execute()
    
    if not result.data:
        raise HTTPException(status_code=404, detail="Không tìm thấy job")
        
    return ApiResponse(
        success=True,
        message="",
        data=result.data
    )
