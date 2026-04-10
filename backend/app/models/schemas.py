"""
Pydantic Schemas - Request/Response models.
Shared across routers for input validation and API documentation.
"""

from datetime import datetime
from enum import Enum
from typing import Optional, List, Dict, Any

from pydantic import BaseModel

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
    email: str
    password: str
    full_name: str
    role: UserRole = UserRole.STUDENT


class LoginRequest(BaseModel):
    email: str
    password: str


class UserProfile(BaseModel):
    id: str
    full_name: str
    role: UserRole
    avatar_url: Optional[str] = None
    created_at: datetime


# ========================
# Lecture Schemas
# ========================

class LectureCreate(BaseModel):
    title: str
    description: Optional[str] = ""


class LectureResponse(BaseModel):
    id: str
    teacher_id: str
    title: str
    description: Optional[str] = None
    pdf_url: Optional[str] = None
    video_url: Optional[str] = None
    transcript: Optional[str] = None
    embedding_status: str = "pending"
    created_at: datetime
    updated_at: datetime


# ========================
# Question Schemas
# ========================

class QuestionCreate(BaseModel):
    content: str
    type: QuestionType = QuestionType.MCQ
    bloom_level: BloomLevel
    options: Optional[List[str]] = None
    correct_answer: str
    explanation: Optional[str] = None
    difficulty: int = 3


class QuestionUpdate(BaseModel):
    content: Optional[str] = None
    type: Optional[QuestionType] = None
    bloom_level: Optional[BloomLevel] = None
    options: Optional[List[str]] = None
    correct_answer: Optional[str] = None
    explanation: Optional[str] = None
    difficulty: Optional[int] = None


class GenerateQuestionsRequest(BaseModel):
    count: int = 10
    question_type: QuestionType = QuestionType.MCQ
    bloom_level: Optional[BloomLevel] = None
    language: str = "vi"


# ========================
# Chat Schemas
# ========================

class ChatMessage(BaseModel):
    message: str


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
    title: str
    time_limit_minutes: int = 15
    total_questions: int = 10
    question_ids: List[str]  # List of IDs from question bank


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
    student_answer: str


class QuizSubmission(BaseModel):
    session_id: str
    answers: List[StudentAnswerSubmission]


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


# ========================
# Analytics Schemas (Phase 10)
# ========================

class DifficultQuestion(BaseModel):
    question_id: str
    content: str
    correct_percentage: float
    total_attempts: int


class ScoreDistribution(BaseModel):
    range: str
    count: int


class QuizAnalyticsResponse(BaseModel):
    quiz_id: str
    total_submissions: int
    average_score: float
    highest_score: float
    lowest_score: float
    difficult_questions: List[DifficultQuestion]
    score_distribution: List[ScoreDistribution]
