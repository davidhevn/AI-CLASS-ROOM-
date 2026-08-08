"""
Analytics Router - Learning Analytics Dashboard.
Phase 10: System integration and analytics.
Updated with caching for better performance.
"""

import logging
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.models.schemas import ApiResponse
from app.utils.auth_helpers import get_profile, get_token, get_user_from_token
from app.utils.cache import get_analytics_cache
from app.utils.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)
router = APIRouter()

# Cache TTL settings (in seconds)
CACHE_TTL_OVERVIEW = 300  # 5 minutes
CACHE_TTL_LECTURE = 60  # 1 minute


@router.get("/overview", response_model=ApiResponse)
async def get_overview_analytics(
    token: str = Depends(get_token),
    force_refresh: bool = Query(False, description="Bypass cache"),
):
    """
    Get system-wide overview analytics for a teacher.
    Shows total lectures, quizzes, students, and recent activity.
    Results are cached for 5 minutes to improve performance.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên xem được thống kê")

    # Check cache first (unless force_refresh)
    cache = get_analytics_cache()
    cache_key = f"analytics:overview:{user.id}"

    if not force_refresh:
        cached_data = cache.get(cache_key)
        if cached_data:
            logger.info(f"Returning cached analytics for user {user.id}")
            return ApiResponse(success=True, data=cached_data, message="(cached)")

    try:
        # Total lectures
        lectures = (
            supabase.table("lectures")
            .select("id", count="exact")
            .eq("teacher_id", user.id)
            .execute()
        )
        total_lectures = lectures.count or 0

        # Total quizzes created
        quiz_lecture_ids = (
            supabase.table("lectures").select("id").eq("teacher_id", user.id).execute()
        )
        lecture_ids = [lec["id"] for lec in quiz_lecture_ids.data] if quiz_lecture_ids.data else []

        total_quizzes = 0
        if lecture_ids:
            quizzes = (
                supabase.table("quizzes")
                .select("id", count="exact")
                .in_("lecture_id", lecture_ids)
                .execute()
            )
            total_quizzes = quizzes.count or 0

        # Total students (unique students who took quizzes)
        total_students = 0
        if lecture_ids:
            # Get quiz IDs for these lectures first
            quiz_ids_result = (
                supabase.table("quizzes").select("id").in_("lecture_id", lecture_ids).execute()
            )
            quiz_ids = [q["id"] for q in quiz_ids_result.data] if quiz_ids_result.data else []

            if quiz_ids:
                sessions = (
                    supabase.table("quiz_sessions")
                    .select("student_id", count="exact")
                    .in_("quiz_id", quiz_ids)
                    .execute()
                )
                unique_students = set()
                for s in sessions.data or []:
                    if s.get("student_id"):
                        unique_students.add(s["student_id"])
                total_students = len(unique_students)

        # Recent lectures
        recent_lectures = (
            supabase.table("lectures")
            .select("id, title, created_at, embedding_status")
            .eq("teacher_id", user.id)
            .order("created_at", desc=True)
            .limit(5)
            .execute()
        )

        total_questions = 0
        if lecture_ids:
            questions = (
                supabase.table("questions")
                .select("id", count="exact")
                .in_("lecture_id", lecture_ids)
                .execute()
            )
            total_questions = questions.count or 0

        data = {
            "total_lectures": total_lectures,
            "total_quizzes": total_quizzes,
            "total_students": total_students,
            "total_questions": total_questions,
            "recent_lectures": recent_lectures.data or [],
        }

        # Store in cache
        cache.set(cache_key, data, CACHE_TTL_OVERVIEW)
        logger.info(f"Cached analytics for user {user.id} (ttl={CACHE_TTL_OVERVIEW}s)")

        return ApiResponse(success=True, data=data)
    except Exception as e:
        logger.error(f"Overview analytics error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/me", response_model=ApiResponse)
async def get_my_learning_stats(
    token: str = Depends(get_token),
):
    """Student-facing dashboard stats for the authenticated user."""
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)

    try:
        enrollments = (
            supabase.table("lecture_enrollments")
            .select("lecture_id", count="exact")
            .eq("student_id", user.id)
            .execute()
        )
        enrolled_lectures = enrollments.count or 0

        sessions = (
            supabase.table("quiz_sessions")
            .select("id, score, status")
            .eq("student_id", user.id)
            .eq("status", "completed")
            .execute()
        )
        completed = sessions.data or []
        completed_quiz_count = len(completed)
        scores = [float(s["score"]) for s in completed if s.get("score") is not None]
        avg_score = round(sum(scores) / len(scores), 1) if scores else None

        return ApiResponse(
            success=True,
            data={
                "enrolled_lectures": enrolled_lectures,
                "completed_quiz_count": completed_quiz_count,
                "avg_score": avg_score,
            },
        )
    except Exception as e:
        logger.error(f"Student analytics error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/lectures", response_model=ApiResponse)
async def get_lecture_analytics(
    lecture_id: Optional[str] = None,
    token: str = Depends(get_token),
):
    """
    Get analytics for one or all lectures.
    Includes video watch progress, quiz performance, student engagement.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên xem được thống kê")

    try:
        # Get lectures to analyze
        if lecture_id:
            lectures = (
                supabase.table("lectures")
                .select("id, title, teacher_id, video_url, embedding_status, created_at")
                .eq("id", lecture_id)
                .eq("teacher_id", user.id)
                .execute()
            )
        else:
            lectures = (
                supabase.table("lectures")
                .select("id, title, teacher_id, video_url, embedding_status, created_at")
                .eq("teacher_id", user.id)
                .execute()
            )

        if not lectures.data:
            return ApiResponse(success=True, data=[])

        results = []
        for lecture in lectures.data:
            lecture_id = lecture["id"]

            # Quiz stats
            quizzes = supabase.table("quizzes").select("id").eq("lecture_id", lecture_id).execute()
            quiz_count = len(quizzes.data or [])

            # Question count
            questions = (
                supabase.table("questions")
                .select("id", count="exact")
                .eq("lecture_id", lecture_id)
                .execute()
            )
            question_count = questions.count or 0

            # Quiz submissions & scores — join through quizzes table
            quiz_ids_for_lecture = [q["id"] for q in (quizzes.data or [])]
            sessions = []
            if quiz_ids_for_lecture:
                sessions_result = (
                    supabase.table("quiz_sessions")
                    .select("score, total_correct, total_questions, completed_at")
                    .in_("quiz_id", quiz_ids_for_lecture)
                    .eq("status", "completed")
                    .execute()
                )
                sessions = sessions_result.data or []

            total_submissions = len(sessions)
            avg_score = 0
            pass_rate = 0
            if sessions:
                scores = [s.get("score", 0) for s in sessions if s.get("score") is not None]
                if scores:
                    avg_score = round(sum(scores) / len(scores), 1)
                    pass_rate = round(len([s for s in scores if s >= 50]) / len(scores) * 100, 1)

            # Video watch stats
            video_progress = (
                supabase.table("video_progress")
                .select("completion_percent, watch_time_seconds")
                .eq("lecture_id", lecture_id)
                .execute()
            )

            avg_completion = 0
            total_watchers = len(video_progress.data or [])
            if video_progress.data:
                completions = [p.get("completion_percent", 0) for p in video_progress.data]
                avg_completion = round(sum(completions) / len(completions), 1) if completions else 0

            results.append(
                {
                    "lecture_id": lecture_id,
                    "title": lecture["title"],
                    "has_video": bool(lecture.get("video_url")),
                    "embedding_status": lecture.get("embedding_status"),
                    "quiz_count": quiz_count,
                    "question_count": question_count,
                    "total_submissions": total_submissions,
                    "avg_score": avg_score,
                    "pass_rate": pass_rate,
                    "video_watchers": total_watchers,
                    "avg_video_completion": avg_completion,
                    "created_at": lecture.get("created_at"),
                }
            )

        return ApiResponse(success=True, data=results)
    except Exception as e:
        logger.error(f"Lecture analytics error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/students", response_model=ApiResponse)
async def get_student_progress(
    token: str = Depends(get_token),
):
    """
    Get all students' progress across all lectures.
    Shows individual student's quiz scores and video completion.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên xem được thống kê")

    try:
        # Get all lectures owned by teacher
        lecture_ids_result = (
            supabase.table("lectures").select("id").eq("teacher_id", user.id).execute()
        )
        lecture_ids = (
            [lec["id"] for lec in lecture_ids_result.data] if lecture_ids_result.data else []
        )

        if not lecture_ids:
            return ApiResponse(success=True, data=[])

        # Get quiz IDs for these lectures
        quiz_ids_result = (
            supabase.table("quizzes")
            .select("id, lecture_id, title")
            .in_("lecture_id", lecture_ids)
            .execute()
        )
        quiz_map = {
            q["id"]: {"lecture_id": q["lecture_id"], "title": q.get("title", "")}
            for q in quiz_ids_result.data or []
        }
        quiz_ids = list(quiz_map.keys())

        if not quiz_ids:
            return ApiResponse(success=True, data=[])

        # Get all quiz sessions for these quizzes
        sessions = (
            supabase.table("quiz_sessions")
            .select("id, student_id, score, completed_at, quiz_id")
            .in_("quiz_id", quiz_ids)
            .eq("status", "completed")
            .execute()
        )

        # Group by student
        student_data: dict = {}
        for session in sessions.data or []:
            student_id = session.get("student_id")
            if not student_id:
                continue

            if student_id not in student_data:
                student_data[student_id] = {
                    "student_id": student_id,
                    "total_quizzes_taken": 0,
                    "avg_score": [],
                    "lectures_completed": set(),
                    "last_active": None,
                }

            student_data[student_id]["total_quizzes_taken"] += 1
            if session.get("score") is not None:
                student_data[student_id]["avg_score"].append(session["score"])

            quiz_id = session.get("quiz_id")
            quiz_info = quiz_map.get(quiz_id, {}) if quiz_id else {}
            if quiz_info.get("lecture_id"):
                student_data[student_id]["lectures_completed"].add(quiz_info["lecture_id"])

            completed_at = session.get("completed_at")
            if completed_at:
                if (
                    not student_data[student_id]["last_active"]
                    or completed_at > student_data[student_id]["last_active"]
                ):
                    student_data[student_id]["last_active"] = completed_at

        # Get student names
        student_ids = list(student_data.keys())
        if student_ids:
            profiles = (
                supabase.table("profiles").select("id, full_name").in_("id", student_ids).execute()
            )
            profile_map = {p["id"]: p["full_name"] for p in profiles.data}
        else:
            profile_map = {}

        # Format results
        results = []
        for student_id, data in student_data.items():
            avg_scores = data["avg_score"]
            avg = round(sum(avg_scores) / len(avg_scores), 1) if avg_scores else 0

            results.append(
                {
                    "student_id": student_id,
                    "full_name": profile_map.get(student_id, "Unknown"),
                    "total_quizzes": data["total_quizzes_taken"],
                    "avg_score": avg,
                    "lectures_accessed": len(data["lectures_completed"]),
                    "last_active": data["last_active"],
                }
            )

        # Sort by avg score descending
        results.sort(key=lambda x: x["avg_score"], reverse=True)

        return ApiResponse(success=True, data=results)
    except Exception as e:
        logger.error(f"Student analytics error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/quiz/{quiz_id}/detailed", response_model=ApiResponse)
async def get_quiz_detailed_analytics(
    quiz_id: str,
    token: str = Depends(get_token),
):
    """
    Get detailed analytics for a specific quiz.
    Includes question-level analysis.
    """
    supabase = get_supabase_admin()
    user = get_user_from_token(token, supabase)
    profile = get_profile(user.id, supabase)

    if profile.get("role") not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Chỉ giảng viên xem được thống kê")

    try:
        # Get quiz info
        quiz = (
            supabase.table("quizzes")
            .select("*, lectures(title, teacher_id)")
            .eq("id", quiz_id)
            .single()
            .execute()
        )

        if not quiz.data:
            raise HTTPException(status_code=404, detail="Quiz không tồn tại")

        lecture = quiz.data.get("lectures") or {}
        if lecture.get("teacher_id") != user.id and profile.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Không có quyền")

        # Get all sessions
        sessions = (
            supabase.table("quiz_sessions")
            .select(
                "id, student_id, score, total_correct, total_questions, completed_at, profiles(full_name)"
            )
            .eq("quiz_id", quiz_id)
            .eq("status", "completed")
            .execute()
        )

        total_students = len(sessions.data or [])
        if total_students == 0:
            return ApiResponse(
                success=True,
                data={
                    "quiz": quiz.data,
                    "summary": {
                        "total_students": 0,
                        "avg_score": 0,
                        "pass_rate": 0,
                        "score_distribution": [],
                    },
                    "students": [],
                    "question_analysis": [],
                },
            )

        # Calculate summary
        scores = [s.get("score", 0) for s in sessions.data if s.get("score") is not None]
        avg_score = round(sum(scores) / len(scores), 1) if scores else 0
        pass_count = len([s for s in scores if s >= 50])
        pass_rate = round(pass_count / len(scores) * 100, 1) if scores else 0

        # Score distribution
        buckets = [0, 0, 0, 0, 0]
        bucket_labels = ["0-20%", "20-40%", "40-60%", "60-80%", "80-100%"]
        for s in scores:
            idx = min(int(s) // 20, 4)
            buckets[idx] += 1

        score_distribution = [{"label": bucket_labels[i], "count": buckets[i]} for i in range(5)]

        # Student details
        students = []
        for s in sessions.data:
            prof = s.get("profiles") or {}
            students.append(
                {
                    "student_id": s.get("student_id"),
                    "full_name": prof.get("full_name", "Unknown"),
                    "score": s.get("score", 0),
                    "correct": s.get("total_correct", 0),
                    "total": s.get("total_questions", 0),
                    "completed_at": s.get("completed_at"),
                }
            )

        # Question analysis - get from student_answers
        answers = (
            supabase.table("student_answers")
            .select("question_id, is_correct, questions(content, type, bloom_level)")
            .in_("session_id", [s["id"] for s in sessions.data])
            .execute()
        )

        question_stats: dict = {}
        for a in answers.data or []:
            qid = a.get("question_id")
            if qid not in question_stats:
                q_info = a.get("questions") or {}
                question_stats[qid] = {
                    "question_id": qid,
                    "content": q_info.get("content", "")[:100],
                    "type": q_info.get("type"),
                    "bloom_level": q_info.get("bloom_level"),
                    "total_attempts": 0,
                    "correct_count": 0,
                }
            question_stats[qid]["total_attempts"] += 1
            if a.get("is_correct"):
                question_stats[qid]["correct_count"] += 1

        # Calculate wrong rate for each question
        question_analysis = []
        for qs in question_stats.values():
            wrong_rate = (
                round((qs["total_attempts"] - qs["correct_count"]) / qs["total_attempts"] * 100, 1)
                if qs["total_attempts"] > 0
                else 0
            )
            question_analysis.append(
                {
                    **qs,
                    "correct_rate": round(100 - wrong_rate, 1),
                    "wrong_rate": wrong_rate,
                }
            )

        # Sort by wrong rate descending
        question_analysis.sort(key=lambda x: x["wrong_rate"], reverse=True)

        return ApiResponse(
            success=True,
            data={
                "quiz": quiz.data,
                "summary": {
                    "total_students": total_students,
                    "avg_score": avg_score,
                    "pass_rate": pass_rate,
                    "score_distribution": score_distribution,
                },
                "students": students,
                "question_analysis": question_analysis[:10],
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Quiz detailed analytics error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
