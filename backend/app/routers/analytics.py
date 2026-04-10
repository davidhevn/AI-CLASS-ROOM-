import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import ApiResponse
from app.utils.auth_helpers import get_token, get_user_from_token, get_profile, require_teacher
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()

@router.get("/", response_model=ApiResponse)
async def get_dashboard_analytics(token: str = Depends(get_token)):
    """
    Get dashboard analytics for the current user.
    If Teacher: get stats for all their lectures and students taking them.
    If Student: get stats for their progress and quiz scores.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    try:
        if profile["role"] == "teacher":
            # Teacher Analytics
            lectures_res = supabase.table("lectures").select("id").eq("teacher_id", user.id).execute()
            lecture_ids = [l["id"] for l in (lectures_res.data or [])]

            total_lectures = len(lecture_ids)
            total_questions = 0
            total_quizzes = 0
            total_students = 0

            if lecture_ids:
                q_res = supabase.table("questions").select("id").in_("lecture_id", lecture_ids).execute()
                total_questions = len(q_res.data or [])

                quiz_res = supabase.table("quizzes").select("id").in_("lecture_id", lecture_ids).execute()
                total_quizzes = len(quiz_res.data or [])

                # Count unique students who have taken quizzes from this teacher's lectures
                quiz_ids = [q["id"] for q in (quiz_res.data or [])]
                if quiz_ids:
                    sessions_res = supabase.table("quiz_sessions").select("student_id").in_("quiz_id", quiz_ids).execute()
                    student_ids = set([s["student_id"] for s in (sessions_res.data or [])])
                    total_students = len(student_ids)

            return ApiResponse(success=True, message="Success", data={
                "role": "teacher",
                "total_lectures": total_lectures,
                "total_questions": total_questions,
                "total_quizzes": total_quizzes,
                "total_students": total_students
            })

        else:
            # Student Analytics
            sessions_res = supabase.table("quiz_sessions").select("score, status").eq("student_id", user.id).execute()
            sessions = sessions_res.data or []

            completed_sessions = [s for s in sessions if s.get("status") == "completed"]
            total_quizzes_done = len(completed_sessions)

            avg_score = 0
            if total_quizzes_done > 0:
                total_score = sum(float(s.get("score") or 0) for s in completed_sessions)
                avg_score = round(total_score / total_quizzes_done, 2)

            # Count unique lectures accessed (via video_progress or quiz_sessions)
            # Simplified: just count quizzes done for now, or fetch from a video_progress table if implemented

            return ApiResponse(success=True, message="Success", data={
                "role": "student",
                "total_quizzes_done": total_quizzes_done,
                "avg_score": avg_score,
                "completed_lectures": 0, # Placeholder
                "streak_days": 1 # Placeholder
            })

    except Exception as e:
        logger.error(f"Analytics error: {e}")
        raise HTTPException(status_code=500, detail="Lỗi khi lấy dữ liệu phân tích")
