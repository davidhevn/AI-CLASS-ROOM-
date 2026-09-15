"""
Unit and Integration Tests for Bloom Taxonomy Question Generation Service.
Tests prompt assembly, output JSON parsing, question validation, deduplication, and difficulty bounds.
"""

from unittest.mock import patch
import pytest

from app.services.question_gen import (
    _chunk_text,
    _get_bloom_desc,
    _validate_question,
    generate_questions,
    BLOOM_DESCRIPTIONS,
)


# ============================
# TEST: Bloom & Prompts
# ============================

class TestBloomDescriptions:
    """Test Bloom taxonomy descriptions for prompt generation."""

    def test_known_bloom_levels_vi(self):
        assert "nhớ" in _get_bloom_desc("remember", "vi").lower()
        assert "giải thích" in _get_bloom_desc("understand", "vi").lower() or "understand" in _get_bloom_desc("understand", "vi").lower()

    def test_known_bloom_levels_en(self):
        assert "recall" in _get_bloom_desc("remember", "en")
        assert "explain" in _get_bloom_desc("understand", "en")

    def test_mixed_or_none_bloom(self):
        desc_vi = _get_bloom_desc(None, "vi")
        assert "hỗn hợp" in desc_vi


# ============================
# TEST: Question Validation
# ============================

class TestQuestionValidation:
    """Test question validation, sanitization, and fallback clamping."""

    def test_valid_mcq_question(self):
        raw = {
            "content": "Python là ngôn ngữ thông dịch đúng hay sai?",
            "type": "mcq",
            "bloom_level": "understand",
            "options": ["A. Đúng", "B. Sai", "C. Cả hai", "D. Không rõ"],
            "correct_answer": "A",
            "explanation": "Python là interpreted language.",
            "difficulty": 2,
        }
        res = _validate_question(raw, "mcq", "understand")
        assert res is not None
        assert res["content"] == raw["content"]
        assert res["type"] == "mcq"
        assert res["difficulty"] == 2
        assert len(res["options"]) == 4

    def test_invalid_too_short_content(self):
        raw = {"content": "2+2?", "type": "mcq"}
        res = _validate_question(raw, "mcq", "understand")
        assert res is None

    def test_clamp_difficulty_bounds(self):
        raw_high = {"content": "Câu hỏi với độ khó quá cao vượt khung", "difficulty": 99}
        res_high = _validate_question(raw_high, "mcq", None)
        assert res_high["difficulty"] == 5

        raw_low = {"content": "Câu hỏi với độ khó âm dưới khung chuẩn", "difficulty": -10}
        res_low = _validate_question(raw_low, "mcq", None)
        assert res_low["difficulty"] == 1


# ============================
# TEST: Generator Pipeline
# ============================

class TestGenerateQuestions:
    """Test end-to-end question generation with mocked LLM."""

    def test_transcript_too_short_raises_value_error(self):
        with pytest.raises(ValueError, match="Transcript quá ngắn"):
            generate_questions("Ngắn", count=5)

    @patch("app.services.question_gen.call_llm")
    def test_successful_generation(self, mock_llm):
        mock_llm.return_value = """
        [
          {
            "content": "Tại sao cần chuẩn hóa dữ liệu?",
            "type": "mcq",
            "bloom_level": "understand",
            "options": ["A. Tăng tốc", "B. Giảm lỗi", "C. Tiết kiệm bộ nhớ", "D. Tất cả"],
            "correct_answer": "D",
            "explanation": "Chuẩn hóa giúp mô hình hội tụ nhanh hơn.",
            "difficulty": 3
          },
          {
            "content": "Hàm kích hoạt ReLU có công thức là gì?",
            "type": "mcq",
            "bloom_level": "remember",
            "options": ["A. max(0, x)", "B. min(0, x)", "C. sigmoid(x)", "D. tanh(x)"],
            "correct_answer": "A",
            "explanation": "ReLU(x) = max(0, x)",
            "difficulty": 2
          }
        ]
        """

        sample_transcript = "Nội dung bài giảng về mạng thần kinh nhân tạo và các hàm kích hoạt sâu..." * 3
        questions = generate_questions(
            sample_transcript,
            count=2,
            question_type="mcq",
            gemini_key="fake-key",
        )

        assert len(questions) == 2
        assert questions[0]["content"] == "Tại sao cần chuẩn hóa dữ liệu?"
        assert questions[1]["content"] == "Hàm kích hoạt ReLU có công thức là gì?"

    @patch("app.services.question_gen.call_llm", side_effect=RuntimeError("LLM Provider down"))
    def test_llm_failure_raises_runtime_error(self, mock_llm):
        sample_transcript = "Nội dung bài giảng về mạng thần kinh nhân tạo..." * 5
        with pytest.raises(RuntimeError, match="không sinh được câu hỏi"):
            generate_questions(sample_transcript, count=5, gemini_key="fake-key")

    @patch("app.services.question_gen.call_llm")
    def test_token_overlap_deduplication(self, mock_llm):
        # Two questions with almost identical words (different punctuation or minor suffix)
        mock_llm.return_value = """
        [
          {
            "content": "What is the primary definition of supervised learning?",
            "type": "mcq",
            "bloom_level": "remember",
            "options": ["A", "B", "C", "D"],
            "correct_answer": "A",
            "explanation": "Exp 1",
            "difficulty": 2
          },
          {
            "content": "What is the primary definition of supervised learning in AI?",
            "type": "mcq",
            "bloom_level": "remember",
            "options": ["A", "B", "C", "D"],
            "correct_answer": "A",
            "explanation": "Exp 2",
            "difficulty": 2
          },
          {
            "content": "How does gradient descent optimize neural network weights?",
            "type": "mcq",
            "bloom_level": "understand",
            "options": ["A", "B", "C", "D"],
            "correct_answer": "B",
            "explanation": "Exp 3",
            "difficulty": 3
          }
        ]
        """
        sample_transcript = "Machine learning transcript content for testing purposes..." * 3
        questions = generate_questions(sample_transcript, count=3, gemini_key="fake-key")
        # The near-duplicate question should be filtered out
        assert len(questions) == 2
        contents = [q["content"] for q in questions]
        assert "What is the primary definition of supervised learning?" in contents
        assert "How does gradient descent optimize neural network weights?" in contents
        assert "What is the primary definition of supervised learning in AI?" not in contents

