"""
Quizzes Router - Phase 8: Quiz management and automatic grading.
"""

import logging
import random
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException

from app.config import get_settings
from app.models.schemas import (
    ApiResponse,
    QuizAutoGenerate,
    QuizCreate,
    QuizResponse,
    QuizResultResponse,
    QuizSubmission,
)
from app.services.grading_service import grade_quiz_submission
from app.utils.auth_helpers import (
    get_profile,
    get_token,
    get_user_from_token,
    require_lecture_access,
    require_quiz_access,
)
from app.utils.supabase_client import get_supabase_admin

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
        lecture_res = (
            supabase_admin.table("lectures")
            .select("id, teacher_id")
            .eq("id", body.lecture_id)
            .single()
            .execute()
        )

        if not lecture_res.data:
            raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

        if profile.get("role") == "teacher" and lecture_res.data.get("teacher_id") != user.id:
            raise HTTPException(
                status_code=403, detail="Không có quyền tạo đề thi cho bài giảng này"
            )

        question_ids = list(dict.fromkeys(body.question_ids))
        if not question_ids:
            raise HTTPException(status_code=400, detail="Đề thi phải có ít nhất một câu hỏi")
        questions_res = (
            supabase_admin.table("questions")
            .select("id")
            .eq("lecture_id", body.lecture_id)
            .in_("id", question_ids)
            .execute()
        )
        valid_ids = {question["id"] for question in questions_res.data or []}
        if valid_ids != set(question_ids):
            raise HTTPException(
                status_code=400,
                detail="Một hoặc nhiều câu hỏi không thuộc bài giảng này",
            )

        # 1. Insert quiz record
        quiz_res = (
            supabase_admin.table("quizzes")
            .insert(
                {
                    "lecture_id": body.lecture_id,
                    "title": body.title,
                    "time_limit_minutes": body.time_limit_minutes,
                    "total_questions": len(question_ids),
                    "is_published": True,
                }
            )
            .execute()
        )

        if not quiz_res.data:
            raise HTTPException(status_code=500, detail="Không thể tạo đề thi")

        quiz_id = quiz_res.data[0]["id"]

        # 2. Insert quiz_questions links
        links = []
        for idx, q_id in enumerate(question_ids):
            links.append({"quiz_id": quiz_id, "question_id": q_id, "order_index": idx})

        supabase_admin.table("quiz_questions").insert(links).execute()

        # Invalidate analytics cache when new quiz is created
        try:
            from app.utils.cache import get_analytics_cache

            cache = get_analytics_cache()
            cache.delete(f"analytics:overview:{user.id}")
            logger.info(f"Invalidated analytics cache for user {user.id}")
        except Exception as cache_err:
            logger.warning(f"Cache invalidation failed: {cache_err}")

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
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    query = supabase_admin.table("quizzes").select("*, lectures(teacher_id, is_published)")
    if lecture_id:
        query = query.eq("lecture_id", lecture_id)

    result = query.order("created_at", desc=True).execute()
    quizzes = result.data or []
    if profile.get("role") == "teacher":
        quizzes = [
            quiz
            for quiz in quizzes
            if (quiz.get("lectures") or {}).get("teacher_id") == user.id
        ]
    elif profile.get("role") == "student":
        enrollments = (
            supabase_admin.table("lecture_enrollments")
            .select("lecture_id")
            .eq("student_id", user.id)
            .execute()
        )
        enrolled_ids = {row["lecture_id"] for row in enrollments.data or []}
        quizzes = [
            quiz
            for quiz in quizzes
            if quiz.get("lecture_id") in enrolled_ids
            and quiz.get("is_published")
            and (quiz.get("lectures") or {}).get("is_published")
        ]
    return ApiResponse(success=True, data=quizzes)


# ──────────────────────────────────────────
# 2b. Auto-Generate Quiz (Random + Constraints)
# ──────────────────────────────────────────


@router.post("/auto-generate", response_model=ApiResponse)
async def auto_generate_quiz(
    body: QuizAutoGenerate,
    token: str = Depends(get_token),
):
    """Auto-generate a quiz with random questions based on constraints."""
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền tạo đề thi")

    try:
        # 1. Verify lecture ownership
        lecture_res = (
            supabase_admin.table("lectures")
            .select("id, teacher_id")
            .eq("id", body.lecture_id)
            .single()
            .execute()
        )

        if not lecture_res.data:
            raise HTTPException(status_code=404, detail="Bài giảng không tồn tại")

        if profile.get("role") == "teacher" and lecture_res.data.get("teacher_id") != user.id:
            raise HTTPException(
                status_code=403, detail="Không có quyền tạo đề thi cho bài giảng này"
            )

        # 2. Fetch all questions for this lecture with filters
        query = supabase_admin.table("questions").select("*").eq("lecture_id", body.lecture_id)

        if body.question_type:
            query = query.eq("type", body.question_type.value)

        if body.bloom_levels:
            bloom_values = [bl.value for bl in body.bloom_levels]
            query = query.in_("bloom_level", bloom_values)

        if body.difficulty_range and len(body.difficulty_range) == 2:
            min_diff, max_diff = body.difficulty_range
            query = query.gte("difficulty", min_diff).lte("difficulty", max_diff)

        questions_res = query.execute()
        all_questions = questions_res.data or []

        if len(all_questions) == 0:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy câu hỏi phù hợp với bộ lọc. Hãy sinh câu hỏi trước.",
            )

        # 3. Randomly select questions (no duplicates)
        num_to_select = min(body.total_questions, len(all_questions))
        selected = random.sample(all_questions, num_to_select)

        # 4. Create quiz record
        quiz_res = (
            supabase_admin.table("quizzes")
            .insert(
                {
                    "lecture_id": body.lecture_id,
                    "title": body.title,
                    "time_limit_minutes": body.time_limit_minutes,
                    "total_questions": num_to_select,
                    "is_published": True,
                }
            )
            .execute()
        )

        if not quiz_res.data:
            raise HTTPException(status_code=500, detail="Không thể tạo đề thi")

        quiz_id = quiz_res.data[0]["id"]

        # 5. Link selected questions to quiz
        links = [
            {"quiz_id": quiz_id, "question_id": q["id"], "order_index": idx}
            for idx, q in enumerate(selected)
        ]
        supabase_admin.table("quiz_questions").insert(links).execute()

        # 6. Invalidate analytics cache
        try:
            from app.utils.cache import get_analytics_cache

            cache = get_analytics_cache()
            cache.delete(f"analytics:overview:{user.id}")
        except Exception:
            pass

        return ApiResponse(
            success=True,
            message=f"Đã tự động tạo đề thi với {num_to_select} câu hỏi (từ {len(all_questions)} câu khả dụng)",
            data={
                "quiz": quiz_res.data[0],
                "selected_count": num_to_select,
                "available_count": len(all_questions),
                "filters_applied": {
                    "question_type": body.question_type.value if body.question_type else None,
                    "bloom_levels": [bl.value for bl in body.bloom_levels]
                    if body.bloom_levels
                    else None,
                    "difficulty_range": body.difficulty_range,
                },
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Auto-generate quiz error: {e}")
        raise HTTPException(status_code=500, detail=f"Lỗi: {e}")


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
    profile = get_profile(user.id, supabase_admin)

    if profile.get("role") != "student":
        raise HTTPException(status_code=403, detail="Chỉ sinh viên mới có thể làm bài")
    # Shareable take-links auto-enroll students into published lectures.
    quiz = require_quiz_access(
        quiz_id, user.id, profile, supabase_admin, auto_enroll=True
    )

    existing_session = (
        supabase_admin.table("quiz_sessions")
        .select("*")
        .eq("student_id", user.id)
        .eq("quiz_id", quiz_id)
        .eq("status", "in_progress")
        .limit(1)
        .execute()
    )
    if existing_session.data:
        session_data = existing_session.data[0]
    else:
        session_res = (
            supabase_admin.table("quiz_sessions")
            .insert(
                {
                    "student_id": user.id,
                    "quiz_id": quiz_id,
                    "status": "in_progress",
                    "started_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            .execute()
        )
        if not session_res.data:
            raise HTTPException(status_code=500, detail="Không thể bắt đầu phiên làm bài")
        session_data = session_res.data[0]

    links = (
        supabase_admin.table("quiz_questions")
        .select("question_id, order_index")
        .eq("quiz_id", quiz_id)
        .order("order_index")
        .execute()
    )
    ordered_ids = [item["question_id"] for item in links.data or []]
    questions = []
    if ordered_ids:
        safe_rows = (
            supabase_admin.table("questions")
            .select("id, content, type, options, difficulty, bloom_level")
            .in_("id", ordered_ids)
            .execute()
            .data
            or []
        )
        by_id = {row["id"]: row for row in safe_rows}
        questions = [by_id[qid] for qid in ordered_ids if qid in by_id]

    return ApiResponse(
        success=True,
        message="Bắt đầu làm bài",
        data={"session_id": session_data["id"], "quiz": quiz, "questions": questions},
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
    profile = get_profile(user.id, supabase_admin)
    if profile.get("role") != "student":
        raise HTTPException(status_code=403, detail="Chỉ sinh viên mới có thể nộp bài")
    quiz = require_quiz_access(quiz_id, user.id, profile, supabase_admin)

    # 1. Verify session
    session = (
        supabase_admin.table("quiz_sessions")
        .select("*")
        .eq("id", body.session_id)
        .single()
        .execute()
    )
    if (
        not session.data
        or session.data["student_id"] != user.id
        or session.data.get("quiz_id") != quiz_id
    ):
        raise HTTPException(status_code=403, detail="Phiên làm bài không hợp lệ")

    if session.data["status"] == "completed":
        raise HTTPException(status_code=400, detail="Bài thi này đã được nộp trước đó")
    if session.data["status"] != "in_progress":
        raise HTTPException(status_code=409, detail="Phiên làm bài không còn hiệu lực")

    started_at = datetime.fromisoformat(str(session.data["started_at"]).replace("Z", "+00:00"))
    deadline = started_at + timedelta(minutes=int(quiz.get("time_limit_minutes") or 15), seconds=30)
    if datetime.now(timezone.utc) > deadline:
        supabase_admin.table("quiz_sessions").update({"status": "abandoned"}).eq(
            "id", body.session_id
        ).execute()
        raise HTTPException(status_code=409, detail="Đã hết thời gian làm bài")

    links = (
        supabase_admin.table("quiz_questions")
        .select("question_id")
        .eq("quiz_id", quiz_id)
        .execute()
    )
    quiz_question_ids = [row["question_id"] for row in links.data or []]
    submitted = {answer.question_id: answer.student_answer for answer in body.answers}
    if len(submitted) != len(body.answers) or not set(submitted).issubset(set(quiz_question_ids)):
        raise HTTPException(status_code=400, detail="Danh sách câu trả lời không hợp lệ")

    full_questions = (
        supabase_admin.table("questions")
        .select("*")
        .in_("id", quiz_question_ids)
        .execute()
        .data
        or []
    )
    normalized_answers = [
        {"question_id": question_id, "student_answer": submitted.get(question_id, "")}
        for question_id in quiz_question_ids
    ]

    # 3. Grade the submission
    grading_result = grade_quiz_submission(
        quiz_questions=full_questions,
        student_answers=normalized_answers,
        gemini_key=settings.GEMINI_API_KEY,
        groq_key=settings.GROQ_API_KEY,
        deepseek_key=settings.DEEPSEEK_API_KEY,
    )

    # 4. Update session
    now = datetime.now(timezone.utc).isoformat()
    supabase_admin.table("quiz_sessions").update(
        {
            "status": "completed",
            "completed_at": now,
            "score": grading_result["score"],
            "total_correct": grading_result["total_correct"],
            "total_questions": grading_result["total_questions"],
        }
    ).eq("id", body.session_id).execute()

    # 5. Save detailed answers
    answer_records = []
    for g_ans in grading_result["graded_answers"]:
        answer_records.append(
            {
                "session_id": body.session_id,
                "question_id": g_ans["question_id"],
                "student_answer": g_ans["student_answer"],
                "is_correct": g_ans["is_correct"],
                "ai_feedback": g_ans["ai_feedback"],
            }
        )

    if answer_records:
        supabase_admin.table("student_answers").upsert(
            answer_records,
            on_conflict="session_id,question_id",
        ).execute()

        # Invalidate analytics cache when quiz is submitted
        try:
            from app.utils.cache import get_analytics_cache

            cache = get_analytics_cache()
            # Invalidate overview cache (we don't have user.id here, so invalidate by prefix)
            cache.invalidate_prefix("analytics:overview:")
            logger.info("Invalidated analytics cache after quiz submission")
        except Exception as cache_err:
            logger.warning(f"Cache invalidation failed: {cache_err}")

    return ApiResponse(
        success=True,
        message="Nộp bài thành công",
        data={
            "score": grading_result["score"],
            "total_correct": grading_result["total_correct"],
            "graded_answers": grading_result["graded_answers"],
        },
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
    query = (
        supabase_admin.table("quiz_sessions")
        .select("*")
        .eq("quiz_id", quiz_id)
        .eq("student_id", user.id)
    )
    if session_id:
        query = query.eq("id", session_id)

    session = query.order("completed_at", desc=True).limit(1).execute()

    if not session.data:
        raise HTTPException(status_code=404, detail="Chưa có kết quả cho bài thi này")

    s_id = session.data[0]["id"]

    # Get answers + question details
    answers = (
        supabase_admin.table("student_answers")
        .select("*, questions(content, correct_answer, explanation, type)")
        .eq("session_id", s_id)
        .execute()
    )

    # Format response
    formatted_answers = []
    for a in answers.data:
        q = a.get("questions", {})
        formatted_answers.append(
            {
                "question_id": a["question_id"],
                "student_answer": a["student_answer"],
                "is_correct": a["is_correct"],
                "content": q.get("content"),
                "type": q.get("type"),
                "correct_answer": q.get("correct_answer"),
                "explanation": q.get("explanation"),
                "ai_feedback": a["ai_feedback"],
            }
        )

    return ApiResponse(
        success=True, data={"session": session.data[0], "answers": formatted_answers}
    )


# ──────────────────────────────────────────
# 6. Quiz Analytics (Teacher Dashboard)
# ──────────────────────────────────────────


@router.get("/{quiz_id}/analytics", response_model=ApiResponse)
async def get_quiz_analytics(
    quiz_id: str,
    token: str = Depends(get_token),
):
    """
    Get analytics for a quiz — teacher only.
    Returns: average score, pass rate, score distribution,
    per-student results, and most-missed questions.
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền xem analytics")

    try:
        require_quiz_access(
            quiz_id,
            user.id,
            profile,
            supabase_admin,
            owner_only=profile.get("role") != "admin",
        )
        # 1. Get all completed sessions for this quiz
        sessions_res = (
            supabase_admin.table("quiz_sessions")
            .select(
                "id, student_id, score, total_correct, total_questions, completed_at, "
                "profiles!quiz_sessions_student_id_fkey(full_name)"
            )
            .eq("quiz_id", quiz_id)
            .eq("status", "completed")
            .order("completed_at", desc=True)
            .execute()
        )

        sessions = sessions_res.data or []

        if not sessions:
            return ApiResponse(
                success=True,
                message="Chưa có sinh viên nào hoàn thành bài thi này.",
                data={
                    "total_submissions": 0,
                    "avg_score": 0,
                    "pass_rate": 0,
                    "score_distribution": [],
                    "students": [],
                    "most_missed": [],
                },
            )

        # 2. Calculate stats
        scores = [s["score"] for s in sessions if s.get("score") is not None]
        avg_score = round(sum(scores) / len(scores), 1) if scores else 0
        pass_count = sum(1 for s in scores if s >= 50)
        pass_rate = round((pass_count / len(scores)) * 100, 1) if scores else 0

        # Score distribution (buckets: 0-20, 20-40, 40-60, 60-80, 80-100)
        buckets = [0, 0, 0, 0, 0]
        bucket_labels = ["0-20%", "20-40%", "40-60%", "60-80%", "80-100%"]
        for s in scores:
            idx = min(int(s) // 20, 4)
            buckets[idx] += 1
        score_distribution = [{"label": bucket_labels[i], "count": buckets[i]} for i in range(5)]

        # 3. Per-student results
        students = []
        for s in sessions:
            students.append(
                {
                    "student_id": s["student_id"],
                    "full_name": (s.get("profiles") or {}).get("full_name", "N/A"),
                    "score": s.get("score", 0),
                    "total_correct": s.get("total_correct", 0),
                    "total_questions": s.get("total_questions", 0),
                    "completed_at": s.get("completed_at"),
                }
            )

        # 4. Most-missed questions
        session_ids = [s["id"] for s in sessions]
        most_missed = []
        if session_ids:
            answers_res = (
                supabase_admin.table("student_answers")
                .select("question_id, is_correct, questions(content, type)")
                .in_("session_id", session_ids)
                .execute()
            )

            answers = answers_res.data or []

            # Aggregate by question_id
            question_stats: dict = {}
            for a in answers:
                qid = a["question_id"]
                if qid not in question_stats:
                    q_info = a.get("questions") or {}
                    question_stats[qid] = {
                        "question_id": qid,
                        "content": q_info.get("content", ""),
                        "type": q_info.get("type", ""),
                        "total_attempts": 0,
                        "wrong_count": 0,
                    }
                question_stats[qid]["total_attempts"] += 1
                if not a.get("is_correct"):
                    question_stats[qid]["wrong_count"] += 1

            # Sort by wrong rate descending
            for qs in question_stats.values():
                qs["wrong_rate"] = (
                    round((qs["wrong_count"] / qs["total_attempts"]) * 100, 1)
                    if qs["total_attempts"] > 0
                    else 0
                )

            most_missed = sorted(
                question_stats.values(), key=lambda x: x["wrong_rate"], reverse=True
            )[:10]  # Top 10 most missed

        return ApiResponse(
            success=True,
            data={
                "total_submissions": len(sessions),
                "avg_score": avg_score,
                "pass_rate": pass_rate,
                "score_distribution": score_distribution,
                "students": students,
                "most_missed": most_missed,
            },
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Quiz analytics error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ──────────────────────────────────────────
# 7. Export to LMS (Moodle)
# ──────────────────────────────────────────

@router.get("/{quiz_id}/export-moodle")
async def export_moodle_csv(
    quiz_id: str,
    token: str = Depends(get_token),
):
    """
    Export quiz results to Moodle Gradebook CSV format.
    Teacher only.
    """
    from fastapi import Response
    import csv
    import io

    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên mới có quyền xuất điểm")

    require_quiz_access(
        quiz_id,
        user.id,
        profile,
        supabase_admin,
        owner_only=profile.get("role") != "admin",
    )

    # Fetch sessions
    sessions_res = (
        supabase_admin.table("quiz_sessions")
        .select(
            "student_id, score, profiles!quiz_sessions_student_id_fkey(full_name, email)"
        )
        .eq("quiz_id", quiz_id)
        .eq("status", "completed")
        .execute()
    )

    sessions = sessions_res.data or []

    # Generate CSV
    output = io.StringIO()
    # Write BOM for Excel compatibility with UTF-8
    output.write('\ufeff')
    writer = csv.writer(output)
    
    # Header required by Moodle
    writer.writerow(["First name", "Last name", "Email address", "Grade"])

    for s in sessions:
        prof = s.get("profiles") or {}
        full_name = prof.get("full_name", "Unknown")
        email = prof.get("email", "no-email@domain.com")
        
        # Try to split first/last name
        name_parts = full_name.split(" ", 1)
        if len(name_parts) > 1:
            first_name, last_name = name_parts[1], name_parts[0]
        else:
            first_name, last_name = full_name, ""
            
        score = s.get("score", 0)
        writer.writerow([first_name, last_name, email, score])

    csv_content = output.getvalue()
    
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="quiz_{quiz_id}_moodle.csv"'}
    )


# ──────────────────────────────────────────
# Flashcard: Student's Wrong Answers
# ──────────────────────────────────────────

@router.get("/my-wrong-answers", response_model=ApiResponse)
async def get_my_wrong_answers(
    lecture_id: str | None = None,
    token: str = Depends(get_token),
):
    """
    Return questions a student answered incorrectly, for use in Flashcard review.
    Optionally filter by lecture_id.
    """
    supabase_admin = get_supabase_admin()
    user = get_user_from_token(token, supabase_admin)
    profile = get_profile(user.id, supabase_admin)

    if profile.get("role") != "student":
        raise HTTPException(
            status_code=403,
            detail="Tính năng Flashcard chỉ dành cho sinh viên",
        )

    try:
        # Get all completed quiz sessions for this student
        sessions_query = (
            supabase_admin.table("quiz_sessions")
            .select("id, quiz_id")
            .eq("student_id", user.id)
            .eq("status", "completed")
        )
        sessions_res = sessions_query.execute()
        sessions = sessions_res.data or []

        if not sessions:
            return ApiResponse(success=True, message="", data=[])

        session_ids = [s["id"] for s in sessions]

        # Get answers where is_correct = false
        answers_query = (
            supabase_admin.table("quiz_answers")
            .select("question_id, student_answer, questions(id, content, options, correct_answer, explanation, lecture_id)")
            .in_("session_id", session_ids)
            .eq("is_correct", False)
        )
        if lecture_id:
            answers_query = answers_query.eq("questions.lecture_id", lecture_id)

        answers_res = answers_query.execute()
        raw_answers = answers_res.data or []

        # Deduplicate by question_id and shape for flashcard
        seen = {}
        for a in raw_answers:
            q = a.get("questions")
            if not q:
                continue
            qid = q.get("id")
            if not qid or qid in seen:
                continue
            # Filter by lecture_id if provided (since inner filter may not work in all versions)
            if lecture_id and q.get("lecture_id") != lecture_id:
                continue
            seen[qid] = {
                "question_id": qid,
                "content": q.get("content", ""),
                "options": q.get("options", []),
                "correct_answer": q.get("correct_answer", ""),
                "explanation": q.get("explanation", ""),
                "your_answer": a.get("student_answer", ""),
            }

        flashcards = list(seen.values())
        return ApiResponse(success=True, message=f"{len(flashcards)} flashcard(s) cần ôn tập", data=flashcards)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"get_my_wrong_answers error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

