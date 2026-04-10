"""
Video Service - LivePortrait Lip-sync via Hugging Face Spaces (ZeroGPU).
Phase 9 implementation.
"""

import logging
import os
import shutil
import tempfile
from typing import Optional
from gradio_client import Client, handle_file

from app.config import get_settings

logger = logging.getLogger(__name__)

def create_lipsync_video(
    image_url: str,
    audio_path: str,
    output_path: str
) -> str:
    """
    Tạo video lip-sync từ ảnh chân dung và file âm thanh mẫu.
    Sử dụng mô hình LivePortrait trên Hugging Face Spaces.
    
    Args:
        image_url: URL tới ảnh chân dung giảng viên
        audio_path: Đường dẫn tới file audio (TTS) cục bộ
        output_path: Đường dẫn lưu video .mp4 kết quả
        
    Returns:
        Đường dẫn tới file video đã tạo.
    """
    settings = get_settings()
    hf_space = settings.HF_SPACE_URL or "KlingTeam/LivePortrait"
    hf_token = settings.HF_API_TOKEN
    
    if not image_url:
        raise ValueError("Thiếu ảnh chân dung giảng viên.")
    if not os.path.exists(audio_path):
        raise ValueError(f"Không tìm thấy file âm thanh: {audio_path}")

    try:
        logger.info(f"VIDEO: Đang kết nối tới HF Space {hf_space}...")
        
        # Khởi tạo Gradio Client
        client = Client(hf_space, hf_token=hf_token)
        
        logger.info(f"VIDEO: Đang gửi job Lip-sync (image={image_url}, audio={audio_path})...")
        
        # Gọi API LivePortrait (phụ thuộc vào interface của Space cụ thể)
        # Đối với KlingTeam/LivePortrait, API thường có 2 bước: 
        # 1. Chạy model tạo video thô. 2. Trả về video kết quả.
        
        result = client.predict(
            source_image=handle_file(image_url),
            driving_audio=handle_file(audio_path),
            api_name="/predict"  # API name có thể thay đổi tùy Space
        )
        
        # Kết quả thường là đường dẫn tới file video tạm trên server client
        video_temp_path = result
        
        if not video_temp_path or not os.path.exists(video_temp_path):
            raise RuntimeError("Hugging Face API không trả về video hợp lệ.")
            
        # Đảm bảo thư mục đích tồn tại
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        
        # Di chuyển video về folder đích của project
        shutil.copy(video_temp_path, output_path)
        
        logger.info(f"VIDEO: Tạo video thành công! Lưu tại {output_path}")
        return output_path
        
    except Exception as e:
        logger.error(f"VIDEO Error: {e}")
        # Gợi ý: Nếu HF Space bị sập, có thể fallback sang Space khác ở đây
        raise RuntimeError(f"Lỗi khi tạo video Lip-sync: {str(e)}")

def cleanup_temp_files(paths: list[str]):
    """Dọn dẹp các file tạm sau khi đã upload lên Storage."""
    for path in paths:
        try:
            if os.path.exists(path):
                os.remove(path)
                logger.info(f"Dọn dẹp file tạm: {path}")
        except Exception as e:
            logger.warning(f"Không thể xóa file tạm {path}: {e}")
