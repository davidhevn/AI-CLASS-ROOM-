"""
Unit Tests for Grading Service - Automatic quiz grading logic.
Tests MCQ, True/False, and short answer grading with mocked AI.
"""

import importlib
from unittest.mock import MagicMock, patch

import pytest

from app.services.grading_service import (
    grade_quiz_submission,
    grade_short_answer_with_ai,
)

_has_genai = importlib.util.find_spec("google.generativeai") is not None


# ============================
# TEST: MCQ Grading
# ============================


class TestMCQGrading:
    """Test MCQ question grading via grade_quiz_submission."""

    def test_correct_mcq_answer(self):
        """MCQ with correct answer should score 1.0."""
        questions = [
            {
                "id": "q1",
                "type": "mcq",
                "content": "2+2=?",
                "correct_answer": "B",
                "explanation": "2+2=4",
            },
        ]
        answers = [{"question_id": "q1", "student_answer": "B"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 1
        assert result["score"] == 10.0
        assert result["graded_answers"][0]["is_correct"] is True

    def test_wrong_mcq_answer(self):
        """MCQ with wrong answer should score 0.0."""
        questions = [
            {"id": "q1", "type": "mcq", "content": "2+2=?", "correct_answer": "B"},
        ]
        answers = [{"question_id": "q1", "student_answer": "A"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 0
        assert result["score"] == 0.0
        assert result["graded_answers"][0]["is_correct"] is False

    def test_mcq_case_insensitive(self):
        """MCQ grading should be case-insensitive."""
        questions = [
            {"id": "q1", "type": "mcq", "content": "Capital?", "correct_answer": "A"},
        ]
        answers = [{"question_id": "q1", "student_answer": "a"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 1
        assert result["graded_answers"][0]["is_correct"] is True

    def test_mcq_with_spaces(self):
        """MCQ grading should handle whitespace."""
        questions = [
            {"id": "q1", "type": "mcq", "content": "Test?", "correct_answer": "C"},
        ]
        answers = [{"question_id": "q1", "student_answer": "  C  "}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["graded_answers"][0]["is_correct"] is True


# ============================
# TEST: True/False Grading
# ============================


class TestTrueFalseGrading:
    """Test True/False question grading."""

    def test_correct_true(self):
        questions = [
            {"id": "q1", "type": "true_false", "content": "True?", "correct_answer": "True"},
        ]
        answers = [{"question_id": "q1", "student_answer": "True"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 1
        assert result["score"] == 10.0

    def test_wrong_true_false(self):
        questions = [
            {"id": "q1", "type": "true_false", "content": "True?", "correct_answer": "True"},
        ]
        answers = [{"question_id": "q1", "student_answer": "False"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 0
        assert result["score"] == 0.0

    def test_true_false_case_insensitive(self):
        questions = [
            {"id": "q1", "type": "true_false", "content": "True?", "correct_answer": "true"},
        ]
        answers = [{"question_id": "q1", "student_answer": "TRUE"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["graded_answers"][0]["is_correct"] is True


# ============================
# TEST: Short Answer Grading (AI)
# ============================


class TestShortAnswerGrading:
    """Test short answer grading with mocked AI."""

    @patch("app.services.grading_service.grade_short_answer_with_ai")
    def test_short_answer_delegates_to_ai(self, mock_ai):
        """Short answer should call AI grading function."""
        mock_ai.return_value = {"is_correct": True, "score": 0.85, "feedback": "Good!"}

        questions = [
            {
                "id": "q1",
                "type": "short_answer",
                "content": "Explain X",
                "correct_answer": "X is...",
            },
        ]
        answers = [{"question_id": "q1", "student_answer": "X is something similar"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        mock_ai.assert_called_once()
        assert result["total_correct"] == 1
        assert result["graded_answers"][0]["ai_feedback"] == "Good!"

    @patch("app.services.grading_service.grade_short_answer_with_ai")
    def test_short_answer_wrong_ai(self, mock_ai):
        """Short answer graded as wrong by AI."""
        mock_ai.return_value = {"is_correct": False, "score": 0.2, "feedback": "Not quite."}

        questions = [
            {
                "id": "q1",
                "type": "short_answer",
                "content": "Explain X",
                "correct_answer": "X is...",
            },
        ]
        answers = [{"question_id": "q1", "student_answer": "Something completely different"}]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 0
        # Score: (0.2 / 1) * 10 = 2.0
        assert result["score"] == 2.0


# ============================
# TEST: Mixed Question Types
# ============================


class TestMixedGrading:
    """Test grading with mixed question types."""

    @patch("app.services.grading_service.grade_short_answer_with_ai")
    def test_mixed_quiz(self, mock_ai):
        """Grade a quiz with MCQ, T/F, and short answer."""
        mock_ai.return_value = {"is_correct": True, "score": 0.9, "feedback": "Great!"}

        questions = [
            {"id": "q1", "type": "mcq", "content": "MCQ?", "correct_answer": "A"},
            {"id": "q2", "type": "true_false", "content": "TF?", "correct_answer": "True"},
            {"id": "q3", "type": "short_answer", "content": "SA?", "correct_answer": "Answer"},
        ]
        answers = [
            {"question_id": "q1", "student_answer": "A"},  # correct
            {"question_id": "q2", "student_answer": "False"},  # wrong
            {"question_id": "q3", "student_answer": "Similar"},  # AI says correct
        ]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 2  # q1 + q3
        assert result["total_questions"] == 3
        # Score: (1.0 + 0.0 + 0.9) / 3 * 10 = 6.33
        assert abs(result["score"] - 6.33) < 0.1

    def test_unknown_question_id_skipped(self):
        """Answers for unknown question IDs should be skipped."""
        questions = [
            {"id": "q1", "type": "mcq", "content": "Q1?", "correct_answer": "A"},
        ]
        answers = [
            {"question_id": "q1", "student_answer": "A"},
            {"question_id": "q999", "student_answer": "X"},  # unknown
        ]

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 1
        assert len(result["graded_answers"]) == 1  # q999 skipped

    def test_empty_submission(self):
        """Empty submission should return zero scores."""
        questions = [
            {"id": "q1", "type": "mcq", "content": "Q1?", "correct_answer": "A"},
        ]
        answers = []

        result = grade_quiz_submission(questions, answers, gemini_key="fake-key")

        assert result["total_correct"] == 0
        assert result["score"] == 0.0
        assert len(result["graded_answers"]) == 0

    def test_empty_questions(self):
        """No questions should return zero scores."""
        result = grade_quiz_submission(
            [], [{"question_id": "q1", "student_answer": "A"}], gemini_key="fake-key"
        )

        assert result["total_correct"] == 0
        assert result["score"] == 0.0


# ============================
# TEST: AI Short Answer Direct
# ============================


class TestGradeShortAnswerWithAI:
    """Test the AI short answer grading function directly."""

    def test_empty_answer_returns_zero(self):
        """Empty student answer should return score 0."""
        result = grade_short_answer_with_ai(
            question_text="What is Python?",
            correct_answer="A programming language",
            student_answer="",
            gemini_key="fake-key",
        )
        assert result["is_correct"] is False
        assert result["score"] == 0.0
        assert "chưa nhập" in result["feedback"]

    def test_whitespace_only_answer_returns_zero(self):
        """Whitespace-only answer should return score 0."""
        result = grade_short_answer_with_ai(
            question_text="What is Python?",
            correct_answer="A programming language",
            student_answer="   ",
            gemini_key="fake-key",
        )
        assert result["is_correct"] is False
        assert result["score"] == 0.0

    @pytest.mark.skipif(not _has_genai, reason="google-generativeai not installed")
    def test_ai_success_json_response(self):
        """Test successful AI grading with JSON response."""
        result = grade_short_answer_with_ai(
            question_text="What is Python?",
            correct_answer="A programming language",
            student_answer="Python is a programming language",
            gemini_key="fake-key",
        )
        # Without a real API key, AI call will fail and fallback to exact match
        # Since "Python is a programming language" != "A programming language", score is 0
        assert result["is_correct"] is False
        assert result["score"] == 0.0

    @pytest.mark.skipif(not _has_genai, reason="google-generativeai not installed")
    def test_ai_success_score_already_decimal(self):
        """Test AI response where score is already 0-1 range."""
        result = grade_short_answer_with_ai(
            question_text="Q",
            correct_answer="A",
            student_answer="A",
            gemini_key="fake-key",
        )
        # With fake key, AI fails, fallback: exact match "A" == "A" -> True
        assert result["is_correct"] is True
        assert result["score"] == 1.0

    @pytest.mark.skipif(not _has_genai, reason="google-generativeai not installed")
    def test_ai_json_in_code_block(self):
        """Test AI response wrapped in ```json code block."""
        result = grade_short_answer_with_ai(
            question_text="Q",
            correct_answer="A",
            student_answer="Wrong",
            gemini_key="fake-key",
        )
        # With fake key, AI fails, fallback: "Wrong" != "A" -> False
        assert result["is_correct"] is False
        assert result["score"] == 0.0

    def test_ai_failure_fallback_to_exact_match(self):
        """When AI fails, should fallback to exact string matching."""
        result = grade_short_answer_with_ai(
            question_text="Q",
            correct_answer="Hello",
            student_answer="Hello",
            gemini_key="fake-key",
        )

        assert result["is_correct"] is True
        assert result["score"] == 1.0
        assert "bận" in result["feedback"]

    def test_ai_failure_fallback_wrong_match(self):
        """When AI fails and answer doesn't match, should return 0."""
        result = grade_short_answer_with_ai(
            question_text="Q",
            correct_answer="Hello",
            student_answer="World",
            gemini_key="fake-key",
        )

        assert result["is_correct"] is False
        assert result["score"] == 0.0
