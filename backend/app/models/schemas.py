"""
Pydantic Schemas - Request/Response models.
Shared across routers for input validation and API documentation.
"""

from datetime import datetime
from enum import Enum
from typing import Optional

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
    email: str
    full_name: str
    role: UserRole
    avatar_url: Optional[str] = None
    created_at: datetime


# ========================
# Lecture Schemas
# ========================

class LectureCreate(BaseModel):
    title: str
    description: Optional[str] = None


class LectureResponse(BaseModel):
    id: str
    teacher_id: str
    title: str
    description: Optional[str] = None
    pdf_url: Optional[str] = None
    video_url: Optional[str] = None
    embedding_status: str = "pending"
    created_at: datetime


# ========================
# Question Schemas
# ========================

class QuestionCreate(BaseModel):
    content: str
    type: QuestionType = QuestionType.MCQ
    bloom_level: BloomLevel
    options: Optional[list] = None
    correct_answer: str
    explanation: Optional[str] = None
    difficulty: int = 3


class QuestionResponse(BaseModel):
    id: str
    lecture_id: str
    content: str
    type: QuestionType
    bloom_level: BloomLevel
    options: Optional[list] = None
    correct_answer: str
    explanation: Optional[str] = None
    difficulty: int
    created_at: datetime


class GenerateQuestionsRequest(BaseModel):
    """Request to generate questions from lecture content."""
    count: int = 10
    question_type: QuestionType = QuestionType.MCQ
    bloom_level: Optional[BloomLevel] = None
    language: str = "vi"  # vi = Vietnamese, en = English


# ========================
# Quiz Schemas
# ========================

class QuizCreate(BaseModel):
    lecture_id: str
    title: str
    time_limit_minutes: int = 15
    total_questions: int = 10


class QuizSubmission(BaseModel):
    answers: list[dict]  # [{question_id: str, answer: str}]


# ========================
# Chat Schemas
# ========================

class ChatMessage(BaseModel):
    message: str
    lecture_id: str


class ChatResponse(BaseModel):
    reply: str
    sources: Optional[list] = None  # [{chunk_text, page_number}]


# ========================
# Video Schemas
# ========================

class VideoCreateRequest(BaseModel):
    lecture_id: str
    script_text: str
    voice: str = "vi-VN-HoaiMyNeural"  # Edge-TTS voice name


class VideoJobResponse(BaseModel):
    job_id: str
    status: JobStatus
    output_video_url: Optional[str] = None
    error_message: Optional[str] = None


# ========================
# Generic
# ========================

class ApiResponse(BaseModel):
    success: bool = True
    message: str = ""
    data: Optional[dict] = None


# ========================
# Lecture Schemas (Phase 5)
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
    transcript: Optional[str] = None
    embedding_status: str = "pending"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

