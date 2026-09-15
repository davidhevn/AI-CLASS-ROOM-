"""
Video Service - LivePortrait Lip-sync via Hugging Face Spaces.
Phase 9 implementation - Updated with better error handling.

Supported HF Spaces (ZeroGPU):
- https://huggingface.co/spaces/KlingTeam/LivePortrait
- https://huggingface.co/spaces/fancyfeX/Wav2Lip-Eragon
"""

import logging
import os
import shutil
import time
from typing import Any, Dict, Optional

import requests

from app.config import get_settings

logger = logging.getLogger(__name__)

# Default HF Space
DEFAULT_HF_SPACE = "KlingTeam/LivePortrait"

# Supported image formats
SUPPORTED_IMAGE_FORMATS = {".jpg", ".jpeg", ".png", ".webp"}

# Max image size (10MB)
MAX_IMAGE_SIZE = 10 * 1024 * 1024


def download_image_to_temp(image_url: str, temp_dir: str = "temp") -> str:
    """
    Download image from URL to temp directory.

    Args:
        image_url: Public URL of the image
        temp_dir: Directory to save temp files

    Returns:
        Local path to downloaded image

    Raises:
        ValueError: If image URL is invalid or download fails
    """
    os.makedirs(temp_dir, exist_ok=True)

    # Validate URL
    if not image_url:
        raise ValueError("Image URL is empty")

    if not (image_url.startswith("http://") or image_url.startswith("https://")):
        raise ValueError(f"Invalid image URL: {image_url}. Must be HTTP/HTTPS URL")

    # Determine file extension
    url_path = image_url.split("?")[0]  # Remove query params
    ext = os.path.splitext(url_path)[1].lower()

    if not ext:
        ext = ".jpg"  # Default
    elif ext not in SUPPORTED_IMAGE_FORMATS:
        raise ValueError(f"Unsupported image format: {ext}. Supported: {SUPPORTED_IMAGE_FORMATS}")

    # Generate unique filename
    import uuid

    filename = f"teacher_{uuid.uuid4().hex[:8]}{ext}"
    local_path = os.path.join(temp_dir, filename)

    try:
        logger.info(f"VIDEO: Downloading image from {image_url}")

        # Download with timeout
        response = requests.get(image_url, timeout=30, stream=True)
        response.raise_for_status()

        # Check content length
        content_length = response.headers.get("content-length")
        if content_length and int(content_length) > MAX_IMAGE_SIZE:
            raise ValueError(
                f"Image too large: {int(content_length) / 1024 / 1024:.1f}MB (max: 10MB)"
            )

        # Save to file
        with open(local_path, "wb") as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)

        # Verify file was created
        if not os.path.exists(local_path):
            raise ValueError("Failed to download image")

        file_size = os.path.getsize(local_path)
        if file_size == 0:
            os.remove(local_path)
            raise ValueError("Downloaded image is empty")

        logger.info(f"VIDEO: Downloaded image to {local_path} ({file_size} bytes)")
        return local_path

    except requests.exceptions.RequestException as e:
        if os.path.exists(local_path):
            os.remove(local_path)
        raise ValueError(f"Failed to download image: {str(e)}")


def validate_image_file(image_path: str) -> bool:
    """
    Validate that image file exists and has correct format.

    Args:
        image_path: Path to image file

    Returns:
        True if valid

    Raises:
        ValueError: If validation fails
    """
    if not image_path:
        raise ValueError("Image path is empty")

    if not os.path.exists(image_path):
        raise ValueError(f"Image file not found: {image_path}")

    # Check extension
    ext = os.path.splitext(image_path)[1].lower()
    if ext not in SUPPORTED_IMAGE_FORMATS:
        raise ValueError(f"Unsupported format: {ext}")

    # Check file size
    size = os.path.getsize(image_path)
    if size == 0:
        raise ValueError("Image file is empty")
    if size > MAX_IMAGE_SIZE:
        raise ValueError(f"Image too large: {size / 1024 / 1024:.1f}MB")

    # Try to verify it's a valid image
    try:
        from PIL import Image

        with Image.open(image_path) as img:
            img.verify()
        logger.info(f"VIDEO: Image validated: {img.size}, {img.format}")
    except ImportError:
        logger.warning("PIL not available, skipping image verification")
    except Exception as e:
        raise ValueError(f"Invalid image file: {str(e)}")

    return True


def get_hf_client(space_url: str = None, api_token: str = None):
    """
    Get Hugging Face Gradio client.
    Uses newer gradio_client API (v1.x syntax).
    """
    from gradio_client import Client

    settings = get_settings()
    space = space_url or settings.HF_SPACE_URL or DEFAULT_HF_SPACE
    token = api_token or settings.HF_API_TOKEN

    if not token:
        logger.warning("HF API Token not configured - using anonymous access")

    return Client(space, hf_token=token)


def get_space_api_info(space_url: str = None) -> Dict[str, Any]:
    """
    Get API info from HF Space - discover available endpoints.
    """
    try:
        client = get_hf_client(space_url)
        api_info = client.view_api()
        return {"success": True, "api_info": api_info}
    except Exception as e:
        logger.error(f"Cannot get API info: {e}")
        return {"success": False, "error": str(e)}


def create_lipsync_video(
    image_path: str,
    audio_path: str,
    output_path: str,
    space_url: str = None,
    api_token: str = None,
    max_retries: int = 3,
) -> str:
    """
    Create lip-sync video using LivePortrait or Wav2Lip.

    Args:
        image_path: Path to teacher portrait image (local or URL)
        audio_path: Path to audio file (WAV/MP3 from TTS)
        output_path: Path to save output video
        space_url: Optional HF Space URL override
        api_token: Optional HF API token
        max_retries: Maximum retry attempts (default 3)

    Returns:
        Path to created video file

    Raises:
        RuntimeError on failure
    """
    from gradio_client import handle_file

    settings = get_settings()
    space = space_url or settings.HF_SPACE_URL or DEFAULT_HF_SPACE
    token = api_token or settings.HF_API_TOKEN

    # Validate audio
    if not audio_path or not os.path.exists(audio_path):
        raise ValueError(f"Không tìm thấy file âm thanh: {audio_path}")

    _, audio_ext = os.path.splitext(audio_path)
    if audio_ext.lower() not in [".wav", ".mp3", ".m4a"]:
        raise ValueError(f"Định dạng audio không hỗ trợ: {audio_ext}")

    # Process image (download if URL, validate if local)
    local_image_path = None
    try:
        # Always download image from URL to local file first
        # This is the most reliable approach for HF Spaces
        if image_path.startswith("http://") or image_path.startswith("https://"):
            logger.info(f"VIDEO: Downloading image from URL: {image_path}")
            local_image_path = download_image_to_temp(image_path)
            image_input = handle_file(local_image_path)
            logger.info(f"VIDEO: Image downloaded to {local_image_path}")
        else:
            # Validate local file
            validate_image_file(image_path)
            image_input = handle_file(image_path)

        # Check for Mock Video Mode (for fast local dev without GPU quota)
        if settings.MOCK_VIDEO_MODE or os.environ.get("MOCK_VIDEO_MODE", "").lower() in ("true", "1"):
            logger.info("VIDEO: MOCK_VIDEO_MODE enabled. Generating local fast mock video...")
            img_file = local_image_path or image_path
            os.makedirs(os.path.dirname(output_path) or "temp", exist_ok=True)
            from app.services.video_postprocess import check_ffmpeg
            if check_ffmpeg() and os.path.exists(img_file):
                import subprocess
                cmd = [
                    "ffmpeg", "-y", "-loop", "1", "-i", img_file,
                    "-i", audio_path, "-c:v", "libx264", "-tune", "stillimage",
                    "-c:a", "aac", "-b:a", "192k", "-pix_fmt", "yuv420p",
                    "-shortest", output_path
                ]
                res = subprocess.run(cmd, capture_output=True, text=True)
                if res.returncode == 0 and os.path.exists(output_path):
                    logger.info(f"VIDEO: Created local mock video using FFmpeg at {output_path}")
                    return output_path
            with open(output_path, "wb") as f:
                f.write(b"MOCK_MP4_VIDEO_PLACEHOLDER")
            logger.info(f"VIDEO: Created fallback mock video file at {output_path}")
            return output_path

        # Handle audio input
        audio_input = handle_file(audio_path)

        # Try common API endpoints for different spaces
        api_names = [
            "/predict",
            "/predict_0",
            "/generate",
            "/process",
        ]

        result = None
        last_error = None

        # Retry loop
        for attempt in range(max_retries):
            for api_name in api_names:
                try:
                    logger.info(
                        f"VIDEO: Attempt {attempt + 1}/{max_retries} - Trying API {api_name}..."
                    )

                    client = get_hf_client(space, token)
                    result = client.predict(image_input, audio_input, api_name=api_name)

                    if result:
                        logger.info(f"VIDEO: API {api_name} success!")
                        break

                except Exception as api_error:
                    last_error = api_error
                    logger.warning(f"API {api_name} failed (attempt {attempt + 1}): {api_error}")
                    continue

            if result:
                break

            if attempt < max_retries - 1:
                wait_time = (attempt + 1) * 2  # Exponential backoff
                logger.info(f"VIDEO: Waiting {wait_time}s before retry...")
                time.sleep(wait_time)

        # If no API worked, try space-specific methods
        if not result:
            raise RuntimeError(
                f"All LivePortrait APIs failed after {max_retries} attempts. Last error: {last_error}"
            )

        # Result handling - different spaces return different formats
        video_result = _parse_video_result(result)

        if not video_result:
            raise RuntimeError("LivePortrait did not return valid video")

        # Ensure output directory exists
        os.makedirs(os.path.dirname(output_path) or "temp", exist_ok=True)

        # Copy/download result to output path
        if isinstance(video_result, str):
            if os.path.exists(video_result):
                shutil.copy(video_result, output_path)
            else:
                # May be URL - download it
                _download_file(video_result, output_path)
        else:
            # Result might be file object
            raise RuntimeError(f"Unexpected result type: {type(video_result)}")

        logger.info(f"VIDEO: Created video at {output_path}")
        return output_path

    except RuntimeError:
        raise
    except ValueError as e:
        logger.error(f"Video validation error: {e}")
        raise
    except Exception as e:
        logger.error(f"Video creation failed: {e}")
        raise RuntimeError(f"Lỗi tạo video Lip-sync: {str(e)}")

    finally:
        # Cleanup temp image if downloaded
        if local_image_path and os.path.exists(local_image_path):
            try:
                os.remove(local_image_path)
                logger.info(f"VIDEO: Cleaned temp image: {local_image_path}")
            except Exception as e:
                logger.warning(f"Cannot delete temp image: {e}")


def _parse_video_result(result: Any) -> Optional[str]:
    """
    Parse video result from different HF Space formats.
    """
    # Already a path/exists
    if isinstance(result, str):
        if os.path.exists(result) or result.startswith("http"):
            return result

    # Tuple/ list with path
    if isinstance(result, (tuple, list)):
        for item in result:
            if isinstance(item, str) and (".mp4" in item or ".webm" in item):
                return item
            if hasattr(item, "name") and ".mp4" in str(item.name):
                return item.name

    # File object
    if hasattr(result, "name"):
        return result.name

    logger.warning(f"Cannot parse video result: {result}")
    return None


def _download_file(url: str, dest_path: str):
    """
    Download file from URL to local path.
    """
    import httpx

    with httpx.Client() as client:
        response = client.get(url)
        response.raise_for_status()

        with open(dest_path, "wb") as f:
            f.write(response.content)

    logger.info(f"Downloaded {url} to {dest_path}")


def cleanup_temp_files(paths: list[str]):
    """Clean up temporary files after upload."""
    for path in paths:
        try:
            if path and os.path.exists(path):
                os.remove(path)
                logger.info(f"Cleaned temp file: {path}")
        except Exception as e:
            logger.warning(f"Cannot delete temp file {path}: {e}")


def check_space_status(space_url: str = None) -> Dict[str, Any]:
    """
    Check if HF Space is available and running.
    """
    try:
        settings = get_settings()
        space = space_url or settings.HF_SPACE_URL or DEFAULT_HF_SPACE

        client = get_hf_client(space)

        # Try to get API info
        api_info = client.view_api()

        return {
            "success": True,
            "space": space,
            "available": True,
            "api_info": str(api_info),
        }
    except Exception as e:
        return {
            "success": False,
            "space": space,
            "available": False,
            "error": str(e),
        }
