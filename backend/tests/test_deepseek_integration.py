"""
Unit Tests for DeepSeek API Integration & 3-Tier Fallback Mechanism.
Conforms to TDD practices.
"""

from unittest.mock import MagicMock, patch

import pytest

from app.services.grading_service import grade_short_answer_with_ai
from app.services.llm_service import call_llm
from app.services.question_gen import generate_questions
from app.services.rag_service import call_rag_llm


class TestDeepSeekIntegration:
    """Test LLM service with DeepSeek + Fallbacks."""

    @patch("app.services.llm_service._call_deepseek")
    def test_call_llm_prefers_deepseek(self, mock_deepseek):
        """Should call DeepSeek first when prefer="deepseek" and key is provided."""
        mock_deepseek.return_value = "DeepSeek Response"

        res = call_llm(
            prompt="Hello",
            gemini_key="gemini-key",
            groq_key="groq-key",
            deepseek_key="deepseek-key",
            prefer="deepseek",
        )

        assert res == "DeepSeek Response"
        mock_deepseek.assert_called_once_with("Hello", "deepseek-key", model="deepseek-v4-flash")

    @patch("app.services.llm_service._call_deepseek")
    @patch("app.services.llm_service._call_gemini")
    def test_call_llm_fallback_to_gemini(self, mock_gemini, mock_deepseek):
        """Should fallback to Gemini when DeepSeek fails."""
        mock_deepseek.side_effect = RuntimeError("DeepSeek failed")
        mock_gemini.return_value = "Gemini Response"

        res = call_llm(
            prompt="Hello",
            gemini_key="gemini-key",
            groq_key="groq-key",
            deepseek_key="deepseek-key",
            prefer="deepseek",
        )

        assert res == "Gemini Response"
        mock_deepseek.assert_called_once()
        mock_gemini.assert_called_once_with("Hello", "gemini-key")

    @patch("app.services.llm_service._call_deepseek")
    @patch("app.services.llm_service._call_gemini")
    @patch("app.services.llm_service._call_groq")
    def test_call_llm_fallback_to_groq(self, mock_groq, mock_gemini, mock_deepseek):
        """Should fallback to Groq when DeepSeek and Gemini fail."""
        mock_deepseek.side_effect = RuntimeError("DeepSeek failed")
        mock_gemini.side_effect = RuntimeError("Gemini failed")
        mock_groq.return_value = "Groq Response"

        res = call_llm(
            prompt="Hello",
            gemini_key="gemini-key",
            groq_key="groq-key",
            deepseek_key="deepseek-key",
            prefer="deepseek",
        )

        assert res == "Groq Response"
        mock_deepseek.assert_called_once()
        mock_gemini.assert_called_once()
        mock_groq.assert_called_once_with("Hello", "groq-key")

    def test_call_llm_requires_keys(self):
        """Should raise RuntimeError when no keys are provided."""
        with pytest.raises(RuntimeError) as exc_info:
            call_llm(prompt="Hello")
        assert "No LLM API keys provided" in str(exc_info.value)


class TestDeepSeekGradingIntegration:
    """Test that Grading Service correctly uses DeepSeek V4 Pro."""

    @patch("app.services.grading_service.call_llm")
    def test_grading_uses_deepseek_pro(self, mock_call_llm):
        """grade_short_answer_with_ai should call call_llm with deepseek-v4-pro model."""
        mock_call_llm.return_value = '{"is_correct": true, "score": 90, "feedback": "Good job"}'

        result = grade_short_answer_with_ai(
            question_text="Q",
            correct_answer="A",
            student_answer="A",
            gemini_key="gemini-key",
            deepseek_key="deepseek-key",
        )

        assert result["is_correct"] is True
        assert result["score"] == 0.9
        assert result["feedback"] == "Good job"
        
        # Verify model used is deepseek-v4-pro
        mock_call_llm.assert_called_once()
        args, kwargs = mock_call_llm.call_args
        assert kwargs["deepseek_model"] == "deepseek-v4-pro"
        assert kwargs["prefer"] == "deepseek"


class TestDeepSeekRAGIntegration:
    """Test that RAG service correctly integrates DeepSeek fallback."""

    @patch("openai.OpenAI")
    def test_rag_calls_deepseek(self, mock_openai_cls):
        """call_rag_llm should instantiate OpenAI client for DeepSeek."""
        mock_client = MagicMock()
        mock_openai_cls.return_value = mock_client
        
        mock_resp = MagicMock()
        mock_resp.choices = [MagicMock()]
        mock_resp.choices[0].message.content = "RAG DeepSeek Response"
        mock_client.chat.completions.create.return_value = mock_resp

        res = call_rag_llm(
            question="What is the capital?",
            context="Lecture notes context...",
            history=[],
            deepseek_key="deepseek-key",
            prefer="deepseek",
        )

        assert res == "RAG DeepSeek Response"
        mock_openai_cls.assert_called_once_with(api_key="deepseek-key", base_url="https://api.deepseek.com")
        mock_client.chat.completions.create.assert_called_once()


class TestDeepSeekQuestionGenIntegration:
    """Test that question generation service prefers DeepSeek."""

    @patch("app.services.question_gen.call_llm")
    def test_question_gen_uses_deepseek(self, mock_call_llm):
        """generate_questions should call call_llm with prefer='deepseek'."""
        mock_call_llm.return_value = """
        [
          {
            "content": "Question 1?",
            "type": "mcq",
            "bloom_level": "remember",
            "options": ["A. Yes", "B. No", "C. Maybe", "D. None"],
            "correct_answer": "A",
            "explanation": "Exp",
            "difficulty": 2
          }
        ]
        """
        
        res = generate_questions(
            transcript="This is a test transcript for generating questions. It needs to be at least 50 characters long to avoid error.",
            count=1,
            gemini_key="gemini-key",
            deepseek_key="deepseek-key",
        )

        assert len(res) == 1
        assert res[0]["content"] == "Question 1?"
        mock_call_llm.assert_called_once()
        args, kwargs = mock_call_llm.call_args
        assert kwargs["deepseek_key"] == "deepseek-key"
        assert kwargs["prefer"] == "deepseek"
