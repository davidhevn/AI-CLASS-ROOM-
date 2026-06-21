"""
Grading Service - Phase 8: Automatic quiz grading.
Supports MCQ, True/False, and AI-powered Short Answer scoring.
"""

import json
import logging
from typing import Any, Dict, List

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────
# AI Grading for Short Answers
# ─────────────────────────────────────────────


from app.services.llm_service import call_llm

def grade_short_answer_with_ai(
    question_text: str,
    correct_answer: str,
    student_answer: str,
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
) -> Dict[str, Any]:
    """
    Use call_llm (with DeepSeek / Gemini / Groq fallback) to grade a short answer question.
    Returns {is_correct: bool, score: float (0-1), feedback: str}.
    """
    if not student_answer.strip():
        return {"is_correct": False, "score": 0.0, "feedback": "Bạn chưa nhập câu trả lời."}

    prompt = f"""Bạn là một giáo viên công bằng. Hãy chấm điểm câu trả lời của sinh viên dựa trên đáp án mẫu.

Câu hỏi: {question_text}
Đáp án mẫu: {correct_answer}
Câu trả lời của sinh viên: {student_answer}

Yêu cầu chấm điểm:
1. Chấm theo thang điểm 100 (tương đương 0.0 đến 1.0).
2. Nếu ý nghĩa tương đồng trên 70%, hãy coi là đúng (is_correct = true).
3. Đưa ra một nhận xét ngắn gọn, khích lệ (phản hồi bằng tiếng Việt).

Trả về định dạng JSON duy nhất:
{{
  "is_correct": bool,
  "score": float,
  "feedback": "..."
}}
"""

    try:
        raw_response = call_llm(
            prompt=prompt,
            gemini_key=gemini_key,
            groq_key=groq_key,
            deepseek_key=deepseek_key,
            prefer="deepseek",
            deepseek_model="deepseek-v4-pro",
        )
        
        text = raw_response.strip()
        if "```json" in text:
            text = text.split("```json")[1].split("```")[0].strip()
        elif "```" in text:
            text = text.split("```")[1].split("```")[0].strip()

        data = json.loads(text)
        return {
            "is_correct": data.get("is_correct", False),
            "score": data.get("score", 0.0) / 100.0
            if data.get("score", 0) > 1
            else data.get("score", 0.0),
            "feedback": data.get("feedback", "Đã hoàn thành chấm điểm."),
        }
    except Exception as e:
        logger.error(f"AI Grading error: {e}")
        # Fallback to simple matching if AI fails
        is_same = student_answer.strip().lower() == correct_answer.strip().lower()
        return {
            "is_correct": is_same,
            "score": 1.0 if is_same else 0.0,
            "feedback": "Hệ thống đang bận, đã chấm điểm bằng phương pháp so khớp thủ công.",
        }


# ─────────────────────────────────────────────
# Main Grading Pipeline
# ─────────────────────────────────────────────


def grade_quiz_submission(
    quiz_questions: List[Dict[str, Any]],
    student_answers: List[Dict[str, Any]],
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
) -> Dict[str, Any]:
    """
    Grade a full quiz submission.
    Returns:
    {
        "total_correct": int,
        "score": float (0-10),
        "graded_answers": List[GradedAnswer]
    }
    """
    # Map questions by ID for easy lookup
    q_map = {q["id"]: q for q in quiz_questions}

    graded_list = []
    total_score = 0.0
    correct_count = 0

    for ans in student_answers:
        q_id = ans["question_id"]
        s_val = ans["student_answer"].strip()

        if q_id not in q_map:
            continue

        q = q_map[q_id]
        q_type = q.get("type", "mcq")
        correct_val = q.get("correct_answer", "").strip()

        is_correct = False
        score = 0.0
        feedback = ""

        if q_type in ["mcq", "true_false"]:
            # Simple case-insensitive match for MCQ and T/F
            is_correct = s_val.upper() == correct_val.upper()
            score = 1.0 if is_correct else 0.0
            feedback = "Chính xác!" if is_correct else f"Đáp án đúng là {correct_val}."

        elif q_type == "short_answer":
            # AI-powered semantic grading
            result = grade_short_answer_with_ai(
                question_text=q["content"],
                correct_answer=correct_val,
                student_answer=s_val,
                gemini_key=gemini_key,
                groq_key=groq_key,
                deepseek_key=deepseek_key,
            )
            is_correct = result["is_correct"]
            score = result["score"]
            feedback = result["feedback"]

        graded_list.append(
            {
                "question_id": q_id,
                "student_answer": s_val,
                "is_correct": is_correct,
                "correct_answer": correct_val,
                "explanation": q.get("explanation"),
                "ai_feedback": feedback,
            }
        )

        if is_correct:
            correct_count += 1
        total_score += score

    # Calculate final score out of 10
    total_q = len(quiz_questions)
    final_score = (total_score / total_q) * 10 if total_q > 0 else 0.0

    return {
        "total_correct": correct_count,
        "total_questions": total_q,
        "score": round(final_score, 2),
        "graded_answers": graded_list,
    }
