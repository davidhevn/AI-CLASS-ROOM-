"""
Video Post-Processing Service - FFmpeg for watermarks, subtitles, encoding.
Phase 9 - Post-lipsync processing.

Features:
- Add watermark (logo / text)
- Burn-in subtitles from SRT
- Re-encode to optimized format
"""

import logging
import os
import subprocess
from typing import Optional, Dict, Any

logger = logging.getLogger(__name__)

# FFmpeg font for subtitles (system-dependent)
SUBTITLE_FONT = "Arial" if os.name == "nt" else "DejaVuSans"

# Default encoding settings
VIDEO_SETTINGS = {
    "codec": "libx264",
    "preset": "medium",
    "crf": 23,
    "resolution": (1280, 720),
    "fps": 30,
    "audio_codec": "aac",
    "audio_bitrate": "128k",
}


def check_ffmpeg() -> bool:
    """Check if FFmpeg is available."""
    try:
        result = subprocess.run(
            ["ffmpeg", "-version"],
            capture_output=True,
            text=True,
        )
        return result.returncode == 0
    except FileNotFoundError:
        return False


def add_watermark(
    input_path: str,
    output_path: str,
    watermark_text: str = "AI Class Room",
    position: str = "bottom_right",
    opacity: float = 0.7,
) -> str:
    """
    Add text watermark to video.
    
    Args:
        input_path: Path to input video
        output_path: Path to save output
        watermark_text: Text to display
        position: Position (top_left, top_right, bottom_left, bottom_right, center)
        opacity: Text opacity (0-1)
        
    Returns:
        Path to output video
    """
    if not os.path.exists(input_path):
        raise ValueError(f"Input video not found: {input_path}")
    
    # Position calculation
    position_vars = {
        "top_left": "10:10",
        "top_right": "W-tw-10:10",
        "bottom_left": "10:H-h-10",
        "bottom_right": "W-tw-10:H-h-10",
        "center": "(W-tw)/2:(H-th)/2",
    }
    xy = position_vars.get(position, position_vars["bottom_right"])
    
    # Alpha color
    alpha = int(opacity * 255)
    color = f"white@{alpha}"
    
    # FFmpeg command
    cmd = [
        "ffmpeg",
        "-y",  # Overwrite output
        "-i", input_path,
        "-vf", f"drawtext=text='{watermark_text}':fontfile=arial:fontsize=24:fontcolor={color}:x={xy}",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "23",
        output_path,
    ]
    
    try:
        logger.info(f"VIDEO: Adding watermark with FFmpeg...")
        result = subprocess.run(cmd, capture_output=True, text=True)
        
        if result.returncode != 0:
            logger.error(f"FFmpeg error: {result.stderr}")
            # Fallback: just copy
            logger.warning("Watermark failed, copying without watermark")
            import shutil
            shutil.copy(input_path, output_path)
        
        return output_path
        
    except Exception as e:
        logger.error(f"Watermark error: {e}")
        # Fallback
        import shutil
        shutil.copy(input_path, output_path)
        return output_path


def burn_subtitles(
    input_path: str,
    subtitle_path: str,
    output_path: str,
    font_size: int = 24,
    font_color: str = "white",
    background: bool = True,
) -> str:
    """
    Burn subtitles into video (hard subtitles).
    
    Args:
        input_path: Path to input video
        subtitle_path: Path to SRT subtitle file
        output_path: Path to save output
        font_size: Subtitle font size
        font_color: Font color
        background: Whether to add background box
        
    Returns:
        Path to output video
    """
    if not os.path.exists(input_path):
        raise ValueError(f"Input video not found: {input_path}")
    if not os.path.exists(subtitle_path):
        raise ValueError(f"Subtitle file not found: {subtitle_path}")
    
    # Build subtitle filter
    filter_parts = []
    
    if background:
        filter_parts.append(
            f"subtitles={subtitle_path}:force_style='FontSize={font_size},PrimaryColour=&H{font_color},BackColour=&H80000000'"
        )
    else:
        filter_parts.append(
            f"subtitles={subtitle_path}:force_style='FontSize={font_size},PrimaryColour=&H{font_color}'"
        )
    
    video_filter = ",".join(filter_parts)
    
    cmd = [
        "ffmpeg",
        "-y",
        "-i", input_path,
        "-vf", video_filter,
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "23",
        "-c:a", "copy",
        output_path,
    ]
    
    try:
        logger.info(f"VIDEO: Burning subtitles...")
        result = subprocess.run(cmd, capture_output=True, text=True)
        
        if result.returncode != 0:
            logger.error(f"FFmpeg subtitle error: {result.stderr}")
            # Fallback
            import shutil
            shutil.copy(input_path, output_path)
        
        return output_path
        
    except Exception as e:
        logger.error(f"Subtitle burn error: {e}")
        import shutil
        shutil.copy(input_path, output_path)
        return output_path


def reencode_video(
    input_path: str,
    output_path: str,
    resolution: tuple = (1280, 720),
    fps: int = 30,
    codec: str = "libx264",
    preset: str = "fast",
    crf: int = 23,
) -> str:
    """
    Re-encode video to optimized format.
    
    Args:
        input_path: Input video
        output_path: Output path  
        resolution: Target resolution (width, height)
        fps: Target FPS
        codec: Video codec
        preset: Encoding preset
        crf: CRF quality (lower = better quality)
        
    Returns:
        Path to output video
    """
    if not os.path.exists(input_path):
        raise ValueError(f"Input video not found: {input_path}")
    
    cmd = [
        "ffmpeg",
        "-y",
        "-i", input_path,
        "-vf", f"scale={resolution[0]}:{resolution[1]}",
        "-r", str(fps),
        "-c:v", codec,
        "-preset", preset,
        "-crf", str(crf),
        "-c:a", "aac",
        "-b:a", "128k",
        output_path,
    ]
    
    try:
        logger.info(f"VIDEO: Re-encoding video...")
        result = subprocess.run(cmd, capture_output=True, text=True)
        
        if result.returncode != 0:
            logger.error(f"FFmpeg re-encode error: {result.stderr}")
            raise RuntimeError(f"Re-encode failed: {result.stderr}")
        
        return output_path
        
    except Exception as e:
        logger.error(f"Re-encode error: {e}")
        raise


def add_soft_subtitles(
    input_path: str,
    subtitle_path: str,
    output_path: str,
) -> str:
    """
    Add soft subtitles (webvtt format for streaming).
    Note: This creates a separate .vtt file, doesn't burn into video.
    """
    if not os.path.exists(subtitle_path):
        raise ValueError(f"Subtitle file not found: {subtitle_path}")
    
    # Convert SRT to VTT
    vtt_path = subtitle_path.replace(".srt", ".vtt")
    
    with open(subtitle_path, "r", encoding="utf-8") as src:
        with open(vtt_path, "w", encoding="utf-8") as dst:
            dst.write("WEBVTT\n\n")
            for line in src:
                dst.write(line)
    
    logger.info(f"Created VTT: {vtt_path}")
    return vtt_path


def get_video_info(video_path: str) -> Dict[str, Any]:
    """
    Get video metadata using FFprobe.
    """
    import json
    
    if not os.path.exists(video_path):
        return {"error": "File not found"}
    
    cmd = [
        "ffprobe",
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        video_path,
    ]
    
    try:
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode == 0:
            return {"success": True, "data": json.loads(result.stdout)}
        return {"error": result.stderr}
    except Exception as e:
        return {"error": str(e)}