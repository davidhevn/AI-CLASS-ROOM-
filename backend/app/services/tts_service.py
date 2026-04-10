"""
TTS Service - Microsoft Edge TTS implementation.
100% Free, high-quality, unlimited characters.
Hỗ trợ cả Tiếng Việt (HoaiMy, NamMinh) và Tiếng Anh.
"""

import logging
import os
from typing import Optional

import edge_tts

logger = logging.getLogger(__name__)

# Cấu hình giọng đọc mặc định
VOICES = {
    "vi": "vi-VN-HoaiMyNeural",  # Giọng nữ Tiếng Việt cực mượt
    "en": "en-US-AvaNeural",      # Giọng nữ Tiếng Anh chuyên nghiệp
}

async def generate_speech(
    text: str, 
    output_path: str, 
    language: str = "vi", 
    voice: Optional[str] = None
) -> str:
    """
    Chuyển văn bản thành file âm thanh (MP3).
    
    Args:
        text: Nội dung cần đọc
        output_path: Đường dẫn lưu file .mp3
        language: vi hoặc en
        voice: Tên giọng đọc cụ thể (nếu muốn ghi đè mặc định)
        
    Returns:
        Đường dẫn tới file mp3 đã tạo.
    """
    if not text.strip():
        raise ValueError("Văn bản trống, không thể tạo giọng nói.")

    # Chọn giọng đọc
    selected_voice = voice or VOICES.get(language, VOICES["vi"])
    
    try:
        logger.info(f"TTS: Đang tạo giọng nói ({selected_voice}) cho text dài {len(text)} ký tự...")
        
        # Đảm bảo thư mục tồn tại
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        
        # Thực hiện chuyển đổi
        communicate = edge_tts.Communicate(text, selected_voice)
        await communicate.save(output_path)
        
        logger.info(f"TTS: Đã lưu file âm thanh tại {output_path}")
        return output_path
        
    except Exception as e:
        logger.error(f"TTS Error: {e}")
        raise RuntimeError(f"Lỗi khi tạo giọng nói: {str(e)}")

def get_available_voices():
    """Trả về danh sách các giọng đọc hỗ trợ chính."""
    return [
        {"id": "vi-VN-HoaiMyNeural", "name": "Hoài My (Việt Nam)", "gender": "Female"},
        {"id": "vi-VN-NamMinhNeural", "name": "Nam Minh (Việt Nam)", "gender": "Male"},
        {"id": "en-US-AvaNeural", "name": "Ava (USA)", "gender": "Female"},
        {"id": "en-US-AndrewNeural", "name": "Andrew (USA)", "gender": "Male"},
    ]
