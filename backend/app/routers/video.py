"""
Video Router - Lip-sync video creation and management.
"""

from fastapi import APIRouter

router = APIRouter()


@router.post("/{lecture_id}/create")
async def create_video(lecture_id: str):
    """Submit async video creation job (TTS + lip-sync)."""
    # TODO: Phase 9.2
    return {"message": f"Create video for {lecture_id} - Coming in Phase 9"}


@router.get("/jobs/{job_id}/status")
async def get_job_status(job_id: str):
    """Get video creation job status."""
    # TODO: Phase 9.2
    return {"message": f"Job status {job_id} - Coming in Phase 9"}


@router.post("/{lecture_id}/watch-progress")
async def update_watch_progress(lecture_id: str):
    """Update student video watch progress."""
    # TODO: Phase 9.3
    return {"message": f"Watch progress for {lecture_id} - Coming in Phase 9"}
