"""
Pydantic Schemas - Request/Response models.
Shared across routers for input validation and API documentation.
"""

from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field

# ========================
# Enums
# ========================


class UserRole(str, Enum):
    TEACHER = "teacher"
    STUDENT = "student"
    ADMIN = "admin"


class QuestionType(str, Enum):
    MCQ = "mcq"
    SHORT_ANSWER = "short_answer"
    TRUE_FALSE = "true_false"


class BloomLevel(str, Enum):
    REMEMBER = "remember"
    UNDERSTAND = "understand"
    APPLY = "apply"
    ANALYZE = "analyze"
    EVALUATE = "evaluate"
    CREATE = "create"


class JobStatus(str, Enum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


# ========================
# Generic Responses
# ========================


class ApiResponse(BaseModel):
    success: bool = True
    message: str = ""
    data: Optional[Any] = None


# ========================
# Auth Schemas
# ========================


class RegisterRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: UserRole = UserRole.STUDENT


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)


class UserProfile(BaseModel):
    id: str
    full_name: str
    role: UserRole
    avatar_url: Optional[str] = None
    created_at: datetime


class AdminCreateUserRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: UserRole = UserRole.TEACHER


class AdminUpdateRoleRequest(BaseModel):
    role: UserRole


class AdminUpdateUserRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    role: UserRole


# ========================
# Lecture Schemas
# ========================


class LectureCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default="", max_length=2000)


class LectureResponse(BaseModel):
    id: str
    teacher_id: str
    title: str
    description: Optional[str] = None
    pdf_url: Optional[str] = None
    video_url: Optional[str] = None
    transcript: Optional[str] = None
    summary: Optional[str] = None
    embedding_status: str = "pending"
    process_error: Optional[str] = None
    process_progress: int = 0
    created_at: datetime
    updated_at: datetime


# ========================
# Question Schemas
# ========================


class QuestionCreate(BaseModel):
    content: str = Field(min_length=10, max_length=1000)
    type: QuestionType = QuestionType.MCQ
    bloom_level: BloomLevel
    options: Optional[List[str]] = None
    correct_answer: str = Field(min_length=1, max_length=1000)
    explanation: Optional[str] = Field(default=None, max_length=2000)
    difficulty: int = Field(default=3, ge=1, le=5)


class QuestionUpdate(BaseModel):
    content: Optional[str] = Field(default=None, min_length=10, max_length=1000)
    type: Optional[QuestionType] = None
    bloom_level: Optional[BloomLevel] = None
    options: Optional[List[str]] = None
    correct_answer: Optional[str] = Field(default=None, min_length=1, max_length=1000)
    explanation: Optional[str] = Field(default=None, max_length=2000)
    difficulty: Optional[int] = Field(default=None, ge=1, le=5)


class GenerateQuestionsRequest(BaseModel):
    count: int = Field(default=10, ge=1, le=30)
    question_type: QuestionType = QuestionType.MCQ
    bloom_level: Optional[BloomLevel] = None
    language: str = Field(default="vi", pattern="^(vi|en)$")


# ========================
# Chat Schemas
# ========================


class ChatMessage(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    reply: str
    sources: Optional[List[Dict[str, Any]]] = None


# ========================
# Video Schemas
# ========================


class VideoCreateRequest(BaseModel):
    script_text: str
    teacher_image_url: str
    language: str = "vi"


class VideoJobResponse(BaseModel):
    job_id: str
    status: JobStatus
    output_video_url: Optional[str] = None
    error_message: Optional[str] = None


# ========================
# Quiz & Grading Schemas (Phase 8)
# ========================


class QuizCreate(BaseModel):
    lecture_id: str
    title: str = Field(min_length=1, max_length=200)
    time_limit_minutes: int = Field(default=15, ge=1, le=240)
    total_questions: int = Field(default=10, ge=1, le=100)
    question_ids: List[str] = Field(min_length=1, max_length=100)


class QuizAutoGenerate(BaseModel):
    """Auto-generate quiz with random questions and constraints."""

    lecture_id: str
    title: str = Field(min_length=1, max_length=200)
    time_limit_minutes: int = Field(default=15, ge=1, le=240)
    total_questions: int = Field(default=10, ge=1, le=100)
    question_type: Optional[QuestionType] = None  # Filter by type (None = all)
    bloom_levels: Optional[List[BloomLevel]] = None  # Filter by bloom levels
    difficulty_range: Optional[List[int]] = None  # [min, max] difficulty
    language: str = Field(default="vi", pattern="^(vi|en)$")


class QuizResponse(BaseModel):
    id: str
    lecture_id: str
    title: str
    time_limit_minutes: int
    total_questions: int
    is_published: bool
    created_at: datetime


class QuizSessionStart(BaseModel):
    quiz_id: str


class StudentAnswerSubmission(BaseModel):
    question_id: str
    student_answer: str = Field(default="", max_length=5000)


class QuizSubmission(BaseModel):
    session_id: str
    answers: List[StudentAnswerSubmission] = Field(max_length=100)


class QuizSessionResponse(BaseModel):
    id: str
    student_id: str
    quiz_id: str
    status: str
    score: Optional[float] = None
    total_correct: int = 0
    total_questions: int = 0
    started_at: datetime
    completed_at: Optional[datetime] = None


class GradedAnswer(BaseModel):
    question_id: str
    student_answer: str
    is_correct: bool
    correct_answer: str
    explanation: Optional[str] = None
    ai_feedback: Optional[str] = None


class QuizResultResponse(BaseModel):
    session: QuizSessionResponse
    answers: List[GradedAnswer]
