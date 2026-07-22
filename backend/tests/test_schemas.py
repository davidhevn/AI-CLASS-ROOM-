"""
Unit Tests for Pydantic Schemas - Input validation and model behavior.
"""

from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.models.schemas import (
    ApiResponse,
    BloomLevel,
    ChatMessage,
    ChatResponse,
    GenerateQuestionsRequest,
    GradedAnswer,
    JobStatus,
    LectureCreate,
    LectureResponse,
    LoginRequest,
    QuestionCreate,
    QuestionType,
    QuestionUpdate,
    QuizCreate,
    QuizResponse,
    QuizResultResponse,
    QuizSubmission,
    RegisterRequest,
    StudentAnswerSubmission,
    UserProfile,
    UserRole,
    VideoCreateRequest,
    VideoJobResponse,
)

# ============================
# TEST: Enums
# ============================


class TestEnums:
    """Test enum values are correct."""

    def test_user_role_values(self):
        assert UserRole.TEACHER == "teacher"
        assert UserRole.STUDENT == "student"
        assert UserRole.ADMIN == "admin"

    def test_question_type_values(self):
        assert QuestionType.MCQ == "mcq"
        assert QuestionType.SHORT_ANSWER == "short_answer"
        assert QuestionType.TRUE_FALSE == "true_false"

    def test_bloom_level_values(self):
        assert BloomLevel.REMEMBER == "remember"
        assert BloomLevel.UNDERSTAND == "understand"
        assert BloomLevel.APPLY == "apply"
        assert BloomLevel.ANALYZE == "analyze"
        assert BloomLevel.EVALUATE == "evaluate"
        assert BloomLevel.CREATE == "create"

    def test_job_status_values(self):
        assert JobStatus.QUEUED == "queued"
        assert JobStatus.PROCESSING == "processing"
        assert JobStatus.COMPLETED == "completed"
        assert JobStatus.FAILED == "failed"


# ============================
# TEST: ApiResponse
# ============================


class TestApiResponse:
    """Test generic API response model."""

    def test_default_values(self):
        resp = ApiResponse()
        assert resp.success is True
        assert resp.message == ""
        assert resp.data is None

    def test_with_data(self):
        resp = ApiResponse(success=True, message="OK", data={"key": "value"})
        assert resp.success is True
        assert resp.message == "OK"
        assert resp.data == {"key": "value"}

    def test_failure_response(self):
        resp = ApiResponse(success=False, message="Error occurred")
        assert resp.success is False
        assert resp.message == "Error occurred"


# ============================
# TEST: Auth Schemas
# ============================


class TestRegisterRequest:
    """Test registration request validation."""

    def test_valid_register(self):
        req = RegisterRequest(
            email="test@example.com",
            password="Test123456!",
            full_name="Nguyen Van A",
            role=UserRole.TEACHER,
        )
        assert req.email == "test@example.com"
        assert req.role == UserRole.TEACHER

    def test_default_role_is_student(self):
        req = RegisterRequest(
            email="test@example.com",
            password="Test123456!",
            full_name="Nguyen Van A",
        )
        assert req.role == UserRole.STUDENT

    def test_missing_email_raises(self):
        with pytest.raises(ValidationError):
            RegisterRequest(
                password="Test123456!",
                full_name="Nguyen Van A",
            )

    def test_missing_password_raises(self):
        with pytest.raises(ValidationError):
            RegisterRequest(
                email="test@example.com",
                full_name="Nguyen Van A",
            )

    def test_missing_full_name_raises(self):
        with pytest.raises(ValidationError):
            RegisterRequest(
                email="test@example.com",
                password="Test123456!",
            )


class TestLoginRequest:
    """Test login request validation."""

    def test_valid_login(self):
        req = LoginRequest(email="test@example.com", password="pass123")
        assert req.email == "test@example.com"
        assert req.password == "pass123"

    def test_missing_email_raises(self):
        with pytest.raises(ValidationError):
            LoginRequest(password="pass123")

    def test_missing_password_raises(self):
        with pytest.raises(ValidationError):
            LoginRequest(email="test@example.com")


class TestUserProfile:
    """Test user profile model."""

    def test_valid_profile(self):
        profile = UserProfile(
            id="uuid-123",
            full_name="Test User",
            role=UserRole.STUDENT,
            created_at=datetime.now(timezone.utc),
        )
        assert profile.id == "uuid-123"
        assert profile.avatar_url is None

    def test_with_avatar(self):
        profile = UserProfile(
            id="uuid-123",
            full_name="Test User",
            role=UserRole.TEACHER,
            avatar_url="https://example.com/avatar.jpg",
            created_at=datetime.now(timezone.utc),
        )
        assert profile.avatar_url == "https://example.com/avatar.jpg"


# ============================
# TEST: Lecture Schemas
# ============================


class TestLectureCreate:
    """Test lecture creation request."""

    def test_valid_lecture(self):
        lec = LectureCreate(title="Bài 1", description="Mô tả")
        assert lec.title == "Bài 1"
        assert lec.description == "Mô tả"

    def test_default_description(self):
        lec = LectureCreate(title="Bài 1")
        assert lec.description == ""

    def test_missing_title_raises(self):
        with pytest.raises(ValidationError):
            LectureCreate()


class TestLectureResponse:
    """Test lecture response model."""

    def test_valid_response(self):
        resp = LectureResponse(
            id="lec-1",
            teacher_id="t-1",
            title="Bài giảng",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        assert resp.embedding_status == "pending"
        assert resp.pdf_url is None


# ============================
# TEST: Question Schemas
# ============================


class TestQuestionCreate:
    """Test question creation request."""

    def test_valid_mcq(self):
        q = QuestionCreate(
            content="Câu hỏi MCQ",
            type=QuestionType.MCQ,
            bloom_level=BloomLevel.REMEMBER,
            options=["A", "B", "C", "D"],
            correct_answer="A",
        )
        assert q.type == QuestionType.MCQ
        assert q.difficulty == 3

    def test_valid_short_answer(self):
        q = QuestionCreate(
            content="Câu hỏi tự luận",
            type=QuestionType.SHORT_ANSWER,
            bloom_level=BloomLevel.ANALYZE,
            correct_answer="Đáp án mẫu",
        )
        assert q.options is None

    def test_missing_content_raises(self):
        with pytest.raises(ValidationError):
            QuestionCreate(
                type=QuestionType.MCQ,
                bloom_level=BloomLevel.REMEMBER,
                correct_answer="A",
            )

    def test_missing_correct_answer_raises(self):
        with pytest.raises(ValidationError):
            QuestionCreate(
                content="Câu hỏi",
                type=QuestionType.MCQ,
                bloom_level=BloomLevel.REMEMBER,
            )


class TestQuestionUpdate:
    """Test question update - all fields optional."""

    def test_empty_update(self):
        update = QuestionUpdate()
        assert update.content is None
        assert update.type is None

    def test_partial_update(self):
        update = QuestionUpdate(content="Nội dung mới", difficulty=5)
        assert update.content == "Nội dung mới"
        assert update.difficulty == 5
        assert update.type is None


class TestGenerateQuestionsRequest:
    """Test question generation request."""

    def test_defaults(self):
        req = GenerateQuestionsRequest()
        assert req.count == 10
        assert req.question_type == QuestionType.MCQ
        assert req.bloom_level is None
        assert req.language == "vi"

    def test_custom_params(self):
        req = GenerateQuestionsRequest(
            count=5,
            question_type=QuestionType.TRUE_FALSE,
            bloom_level=BloomLevel.APPLY,
            language="en",
        )
        assert req.count == 5
        assert req.language == "en"


# ============================
# TEST: Chat Schemas
# ============================


class TestChatMessage:
    """Test chat message validation."""

    def test_valid_message(self):
        msg = ChatMessage(message="Xin chào!")
        assert msg.message == "Xin chào!"

    def test_empty_message(self):
        with pytest.raises(ValidationError):
            ChatMessage(message="")

    def test_missing_message_raises(self):
        with pytest.raises(ValidationError):
            ChatMessage()


class TestChatResponse:
    """Test chat response model."""

    def test_with_sources(self):
        resp = ChatResponse(
            reply="Trả lời",
            sources=[{"content": "source text", "score": 0.9}],
        )
        assert len(resp.sources) == 1

    def test_without_sources(self):
        resp = ChatResponse(reply="Trả lời")
        assert resp.sources is None


# ============================
# TEST: Video Schemas
# ============================


class TestVideoCreateRequest:
    """Test video creation request."""

    def test_valid_request(self):
        req = VideoCreateRequest(
            script_text="Nội dung script",
            teacher_image_url="https://example.com/teacher.jpg",
        )
        assert req.language == "vi"

    def test_english_language(self):
        req = VideoCreateRequest(
            script_text="Script text",
            teacher_image_url="https://example.com/teacher.jpg",
            language="en",
        )
        assert req.language == "en"


class TestVideoJobResponse:
    """Test video job response."""

    def test_completed_job(self):
        resp = VideoJobResponse(
            job_id="job-123",
            status=JobStatus.COMPLETED,
            output_video_url="https://example.com/video.mp4",
        )
        assert resp.error_message is None

    def test_failed_job(self):
        resp = VideoJobResponse(
            job_id="job-456",
            status=JobStatus.FAILED,
            error_message="TTS failed",
        )
        assert resp.output_video_url is None


# ============================
# TEST: Quiz Schemas
# ============================


class TestQuizCreate:
    """Test quiz creation request."""

    def test_valid_quiz(self):
        quiz = QuizCreate(
            lecture_id="lec-1",
            title="Quiz 1",
            question_ids=["q1", "q2", "q3"],
        )
        assert quiz.time_limit_minutes == 15
        assert quiz.total_questions == 10

    def test_custom_time_limit(self):
        quiz = QuizCreate(
            lecture_id="lec-1",
            title="Quiz 1",
            time_limit_minutes=30,
            total_questions=5,
            question_ids=["q1", "q2", "q3", "q4", "q5"],
        )
        assert quiz.time_limit_minutes == 30


class TestQuizSubmission:
    """Test quiz submission."""

    def test_valid_submission(self):
        sub = QuizSubmission(
            session_id="session-1",
            answers=[
                StudentAnswerSubmission(question_id="q1", student_answer="A"),
                StudentAnswerSubmission(question_id="q2", student_answer="True"),
            ],
        )
        assert len(sub.answers) == 2

    def test_empty_answers(self):
        sub = QuizSubmission(session_id="session-1", answers=[])
        assert len(sub.answers) == 0


class TestGradedAnswer:
    """Test graded answer model."""

    def test_correct_answer(self):
        ans = GradedAnswer(
            question_id="q1",
            student_answer="A",
            is_correct=True,
            correct_answer="A",
            explanation="Đáp án A đúng vì...",
        )
        assert ans.ai_feedback is None

    def test_wrong_answer_with_feedback(self):
        ans = GradedAnswer(
            question_id="q2",
            student_answer="B",
            is_correct=False,
            correct_answer="C",
            ai_feedback="Bạn cần ôn lại phần này.",
        )
        assert ans.is_correct is False
