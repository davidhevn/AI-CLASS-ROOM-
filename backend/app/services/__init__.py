"""Services package - Business logic handlers."""

from app.services.document_service import extract_text, validate_upload
from app.services.embedding_service import chunk_text, embed_and_store, embed_text
from app.services.grading_service import grade_quiz_submission
from app.services.question_gen import generate_questions
from app.services.rag_service import rag_answer
from app.services.tts_service import generate_speech, get_available_voices
from app.services.video_postprocess import (
    add_watermark,
    burn_subtitles,
    check_ffmpeg,
    reencode_video,
)
from app.services.video_service import check_space_status, cleanup_temp_files, create_lipsync_video

__all__ = [
    "extract_text",
    "validate_upload",
    "chunk_text",
    "embed_text",
    "embed_and_store",
    "generate_questions",
    "rag_answer",
    "grade_quiz_submission",
    "generate_speech",
    "get_available_voices",
    "create_lipsync_video",
    "cleanup_temp_files",
    "check_space_status",
    "add_watermark",
    "burn_subtitles",
    "reencode_video",
    "check_ffmpeg",
]
