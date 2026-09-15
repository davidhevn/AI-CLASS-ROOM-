"""
Script Generation Service
Generates a lecture script suitable for TTS (Lip-sync) from lecture transcript.
"""

import logging
from app.services.llm_service import call_llm

logger = logging.getLogger(__name__)

def generate_script(
    transcript: str,
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
) -> str:
    """
    Generate a video script from lecture transcript using LLM.
    Returns the generated script as a string.
    """
    if not transcript or len(transcript.strip()) < 50:
        raise ValueError("Transcript quá ngắn để sinh kịch bản (tối thiểu 50 ký tự)")

    prompt = f"""Bạn là một giảng viên chuyên nghiệp đang chuẩn bị kịch bản cho video bài giảng.
Dựa vào nội dung tài liệu dưới đây, hãy viết một đoạn kịch bản ngắn gọn, súc tích (khoảng 100 - 200 từ), sử dụng ngôn ngữ nói tự nhiên, gần gũi và truyền cảm hứng để dùng cho phần mềm đọc văn bản (Text-to-Speech).
Tuyệt đối không dùng các ký hiệu định dạng markdown như dấu sao (*), dấu thăng (#) vì hệ thống TTS sẽ đọc chúng.
Chỉ trả về nội dung kịch bản, không kèm lời giải thích hay mào đầu.

Nội dung tài liệu:
{transcript[:4000]}  # Giới hạn 4000 ký tự để tránh vượt quá token
"""

    try:
        raw = call_llm(
            prompt,
            gemini_key=gemini_key,
            groq_key=groq_key,
            deepseek_key=deepseek_key,
            prefer="deepseek",
        )
        return raw.strip()
    except Exception as e:
        logger.error(f"LLM script generation error: {e}")
        raise RuntimeError(f"Lỗi khi gọi dịch vụ AI: {str(e)}")

def generate_script_stream(
    transcript: str,
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
):
    from app.services.llm_service import call_llm_stream
    if not transcript or len(transcript.strip()) < 50:
        raise ValueError("Transcript quá ngắn để sinh kịch bản (tối thiểu 50 ký tự)")

    prompt = f"""Bạn là một giảng viên chuyên nghiệp đang chuẩn bị kịch bản cho video bài giảng.
Dựa vào nội dung tài liệu dưới đây, hãy viết một đoạn kịch bản ngắn gọn, súc tích (khoảng 100 - 200 từ), sử dụng ngôn ngữ nói tự nhiên, gần gũi và truyền cảm hứng để dùng cho phần mềm đọc văn bản (Text-to-Speech).
Tuyệt đối không dùng các ký hiệu định dạng markdown như dấu sao (*), dấu thăng (#) vì hệ thống TTS sẽ đọc chúng.
Chỉ trả về nội dung kịch bản, không kèm lời giải thích hay mào đầu.

Nội dung tài liệu:
{transcript[:4000]}  # Giới hạn 4000 ký tự để tránh vượt quá token
"""
    yield from call_llm_stream(
        prompt,
        gemini_key=gemini_key,
        groq_key=groq_key,
        deepseek_key=deepseek_key,
        prefer="deepseek",
    )
