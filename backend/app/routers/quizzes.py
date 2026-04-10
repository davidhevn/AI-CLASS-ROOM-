"""
Quizzes Router - Phase 8: Quiz management and automatic grading.
"""

import logging
from typing import List, Optional
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import (
    ApiResponse, QuizCreate, QuizResponse, 
    QuizSubmission, QuizResultResponse,
    QuizAnalyticsResponse
)
from app.services.grading_service import grade_quiz_submission
from app.utils.auth_helpers import get_token, get_user_from_token, get_profile
from app.utils.supabase_client import get_supabase_admin
from app.config import get_settings

logger = logging.getLogger(__name__)
router = APIRouter()

# ──────────────────────────────────────────
# 1. Create a Quiz (Teacher only)
# ──────────────────────────────────────────

@router.post("/", response_model=ApiResponse)
async def create_quiz(
    body: QuizCreate,
    token: str = Depends(get_token),
):
    """Create a new quiz and associate selected questions."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)
    
    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền tạo đề thi")

    try:
        # 0. Verify lecture ownership (teacher can only create quiz for own lecture)
        lecture_res = supabase_admin.table("lectures").select("id, teacher_id").eq(
            "id", body.lecture_id
        ).single().execute()

        if not lecture_res.data:
            raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

        if profile.get("role") == "teacher" and lecture_res.data.get("teacher_id") != user.id:
            raise HTTPException(status_code=403, detail="Không có quyền tạo đề thi cho bài giảng này")

        # 1. Insert quiz record
        quiz_res = supabase_admin.table("quizzes").insert({
            "lecture_id": body.lecture_id,
            "title": body.title,
            "time_limit_minutes": body.time_limit_minutes,
            "total_questions": len(body.question_ids),
            "is_published": True
        }).execute()
        
        if not quiz_res.data:
            raise HTTPException(status_code=500, detail="Không thể tạo đề thi")
            
        quiz_id = quiz_res.data[0]["id"]
        
        # 2. Insert quiz_questions links
        links = []
        for idx, q_id in enumerate(body.question_ids):
            links.append({
                "quiz_id": quiz_id,
                "question_id": q_id,
                "order_index": idx
            })
            
        supabase_admin.table("quiz_questions").insert(links).execute()
        
        return ApiResponse(success=True, message="Đã tạo đề thi thành công", data=quiz_res.data[0])
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Create quiz error: {e}")
        raise HTTPException(status_code=500, detail=f"Lỗi: {e}")

# ──────────────────────────────────────────
# 2. List Quizzes
# ──────────────────────────────────────────

@router.get("/", response_model=ApiResponse)
async def list_quizzes(
    lecture_id: Optional[str] = None,
    token: str = Depends(get_token),
):
    """List quizzes, optionally filtered by lecture."""
    supabase_admin = get_supabase_admin()
    
    query = supabase_admin.table("quizzes").select("*")
    if lecture_id:
        query = query.eq("lecture_id", lecture_id)
        
    result = query.order("created_at", desc=True).execute()
    return ApiResponse(success=True, data=result.data or [])

# ──────────────────────────────────────────
# 3. Start a Quiz Session
# ──────────────────────────────────────────

@router.post("/{quiz_id}/start", response_model=ApiResponse)
async def start_quiz(
    quiz_id: str,
    token: str = Depends(get_token),
):
    """Initialize a quiz session for the student."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    
    # Check if quiz exists
    quiz = supabase_admin.table("quizzes").select("*").eq("id", quiz_id).single().execute()
    if not quiz.data:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi")

    # Create new session
    session_res = supabase_admin.table("quiz_sessions").insert({
        "student_id": user.id,
        "quiz_id": quiz_id,
        "status": "in_progress",
        "started_at": datetime.now(timezone.utc).isoformat()
    }).execute()
    
    if not session_res.data:
        raise HTTPException(status_code=500, detail="Không thể bắt đầu phiên làm bài")

    # Fetch questions for the quiz
    questions_res = supabase_admin.rpc("get_quiz_questions_details", {"p_quiz_id": quiz_id}).execute()
    
    # Fallback if RPC fails: use manual join
    questions = questions_res.data
    if not questions:
        q_ids_res = supabase_admin.table("quiz_questions").select("question_id").eq("quiz_id", quiz_id).execute()
        q_ids = [item["question_id"] for item in q_ids_res.data]
        if q_ids:
            # We hide correct_answer and explanation when sending to student
            questions = supabase_admin.table("questions").select("id, content, type, options, difficulty").in_("id", q_ids).execute().data

    return ApiResponse(
        success=True, 
        message="Bắt đầu làm bài", 
        data={
            "session_id": session_res.data[0]["id"],
            "quiz": quiz.data,
            "questions": questions
        }
    )

# ──────────────────────────────────────────
# 4. Submit and Grade Quiz
# ──────────────────────────────────────────

@router.post("/{quiz_id}/submit", response_model=ApiResponse)
async def submit_quiz(
    quiz_id: str,
    body: QuizSubmission,
    token: str = Depends(get_token),
):
    """Submit answers, perform auto-grading, and save results."""
    settings = get_settings()
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    
    # 1. Verify session
    session = supabase_admin.table("quiz_sessions").select("*").eq("id", body.session_id).single().execute()
    if not session.data or session.data["student_id"] != user.id:
        raise HTTPException(status_code=403, detail="Phiên làm bài không hợp lệ")
        
    if session.data["status"] == "completed":
        raise HTTPException(status_code=400, detail="Bài thi này đã được nộp trước đó")

    # 2. Get original questions with correct answers
    q_ids = [a.question_id for a in body.answers]
    full_questions = supabase_admin.table("questions").select("*").in_("id", q_ids).execute().data
    
    # 3. Grade the submission
    grading_result = grade_quiz_submission(
        quiz_questions=full_questions,
        student_answers=[a.dict() for a in body.answers],
        gemini_key=settings.GEMINI_API_KEY
    )
    
    # 4. Update session
    now = datetime.now(timezone.utc).isoformat()
    supabase_admin.table("quiz_sessions").update({
        "status": "completed",
        "completed_at": now,
        "score": grading_result["score"],
        "total_correct": grading_result["total_correct"],
        "total_questions": grading_result["total_questions"]
    }).eq("id", body.session_id).execute()
    
    # 5. Save detailed answers
    answer_records = []
    for g_ans in grading_result["graded_answers"]:
        answer_records.append({
            "session_id": body.session_id,
            "question_id": g_ans["question_id"],
            "student_answer": g_ans["student_answer"],
            "is_correct": g_ans["is_correct"],
            "ai_feedback": g_ans["ai_feedback"]
        })
    
    if answer_records:
        supabase_admin.table("student_answers").insert(answer_records).execute()
        
    return ApiResponse(
        success=True, 
        message="Nộp bài thành công", 
        data={
            "score": grading_result["score"],
            "total_correct": grading_result["total_correct"],
            "graded_answers": grading_result["graded_answers"]
        }
    )

# ──────────────────────────────────────────
# 5. Get Quiz Results
# ──────────────────────────────────────────

@router.get("/{quiz_id}/results", response_model=ApiResponse)
async def get_results(
    quiz_id: str,
    session_id: Optional[str] = None,
    token: str = Depends(get_token),
):
    """Fetch results for a specific quiz session."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    
    # Get session
    query = supabase_admin.table("quiz_sessions").select("*").eq("quiz_id", quiz_id).eq("student_id", user.id)
    if session_id:
        query = query.eq("id", session_id)
        
    session = query.order("completed_at", desc=True).limit(1).execute()
    
    if not session.data:
        raise HTTPException(status_code=404, detail="Chưa có kết quả cho bài thi này")
        
    s_id = session.data[0]["id"]
    
    # Get answers + question details
    answers = supabase_admin.table("student_answers").select(
        "*, questions(content, correct_answer, explanation, type)"
    ).eq("session_id", s_id).execute()
    
    # Format response
    formatted_answers = []
    for a in answers.data:
        q = a.get("questions", {})
        formatted_answers.append({
            "question_id": a["question_id"],
            "student_answer": a["student_answer"],
            "is_correct": a["is_correct"],
            "content": q.get("content"),
            "type": q.get("type"),
            "correct_answer": q.get("correct_answer"),
            "explanation": q.get("explanation"),
            "ai_feedback": a["ai_feedback"]
        })

    return ApiResponse(
        success=True, 
        data={
            "session": session.data[0],
            "answers": formatted_answers
        }
    )

# ──────────────────────────────────────────
# 6. Quiz Analytics (Phase 10)
# ──────────────────────────────────────────

@router.get("/{quiz_id}/analytics", response_model=ApiResponse)
async def get_analytics(
    quiz_id: str,
    token: str = Depends(get_token),
):
    """Get quiz analytics for teacher dashboard."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền xem thống kê")

    # 1. Verify quiz and ownership
    try:
        quiz_res = supabase_admin.table("quizzes").select("*, lectures!inner(teacher_id)").eq("id", quiz_id).single().execute()
        if not quiz_res.data:
            raise HTTPException(status_code=404, detail="Không tìm thấy đề thi")
    except Exception as e:
        if "HTTPException" in str(type(e)):
            raise
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi")

    if profile.get("role") == "teacher" and quiz_res.data["lectures"]["teacher_id"] != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền xem thống kê của đề thi này")

    # 2. Get all completed sessions
    sessions_res = supabase_admin.table("quiz_sessions").select("*").eq("quiz_id", quiz_id).eq("status", "completed").execute()
    sessions = sessions_res.data

    total_submissions = len(sessions)
    if total_submissions == 0:
        return ApiResponse(success=True, message="Chưa có lượt nộp bài nào", data=None)

    # 3. Calculate basic score metrics
    scores = [s.get("score") for s in sessions if s.get("score") is not None]
    average_score = sum(scores) / len(scores) if scores else 0.0
    highest_score = max(scores) if scores else 0.0
    lowest_score = min(scores) if scores else 0.0

    # 4. Calculate score distribution dynamically based on max score if needed, using standard 10 scale for now
    max_possible = quiz_res.data.get("total_questions", 10) # assuming 1 point per question if not specified
    # We will stick to 10 points for simplicity, scale if needed.
    distribution = {"0-20%": 0, "20-40%": 0, "40-60%": 0, "60-80%": 0, "80-100%": 0}
    for score in scores:
        percentage = (score / max_possible) * 100 if max_possible > 0 else 0
        if percentage <= 20:
            distribution["0-20%"] += 1
        elif percentage <= 40:
            distribution["20-40%"] += 1
        elif percentage <= 60:
            distribution["40-60%"] += 1
        elif percentage <= 80:
            distribution["60-80%"] += 1
        else:
            distribution["80-100%"] += 1

    score_distribution = [{"range": k, "count": v} for k, v in distribution.items()]

    # 5. Get difficult questions
    session_ids = [s["id"] for s in sessions]
    if not session_ids:
        difficult_questions = []
    else:
        answers_res = supabase_admin.table("student_answers").select("question_id, is_correct, questions(content)").in_("session_id", session_ids).execute()
        answers = answers_res.data

        q_stats = {}
        for ans in answers:
            q_id = ans["question_id"]
            if q_id not in q_stats:
                q_stats[q_id] = {
                    "question_id": q_id,
                    "content": ans.get("questions", {}).get("content", ""),
                    "correct": 0,
                    "total": 0
                }
            q_stats[q_id]["total"] += 1
            if ans.get("is_correct"):
                q_stats[q_id]["correct"] += 1

        difficult_questions = []
        for stat in q_stats.values():
            correct_percentage = (stat["correct"] / stat["total"]) * 100 if stat["total"] > 0 else 0
            difficult_questions.append({
                "question_id": stat["question_id"],
                "content": stat["content"],
                "correct_percentage": round(correct_percentage, 2),
                "total_attempts": stat["total"]
            })

        difficult_questions.sort(key=lambda x: x["correct_percentage"])
        difficult_questions = difficult_questions[:5]

    analytics_data = QuizAnalyticsResponse(
        quiz_id=quiz_id,
        total_submissions=total_submissions,
        average_score=round(average_score, 2),
        highest_score=round(highest_score, 2),
        lowest_score=round(lowest_score, 2),
        score_distribution=score_distribution,
        difficult_questions=difficult_questions
    )

    return ApiResponse(
        success=True,
        data=analytics_data
    )
