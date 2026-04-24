"""
TTS Service - Microsoft Edge TTS + Subtitle Generation.
100% Free, high-quality, unlimited characters.
Supports Vietnamese (HoaiMy, NamMinh) and English.
"""

import logging
import os
import json
import edge_tts
from typing import Optional, List, Dict, Any

logger = logging.getLogger(__name__)

VOICES = {
    "vi": "vi-VN-HoaiMyNeural",
    "en": "en-US-AvaNeural",
}

VOICE_OPTIONS = {
    "vi": [
        {"id": "vi-VN-HoaiMyNeural", "name": "Hoài My (Nữ)", "gender": "Female"},
        {"id": "vi-VN-NamMinhNeural", "name": "Nam Minh (Nam)", "gender": "Male"},
        {"id": "vi-VN-GiangNeural", "name": "Giang (Nữ)", "gender": "Female"},
    ],
    "en": [
        {"id": "en-US-AvaNeural", "name": "Ava (Nữ)", "gender": "Female"},
        {"id": "en-US-AndrewNeural", "name": "Andrew (Nam)", "gender": "Male"},
        {"id": "en-US-JennyNeural", "name": "Jenny (Nữ)", "gender": "Female"},
    ],
}


class Subtitle:
    """Subtitle segment with timing"""
    def __init__(self, index: int, start: float, end: float, text: str):
        self.index = index
        self.start = start
        self.end = end
        self.text = text
    
    def to_srt(self) -> str:
        start_s = self._format_timestamp(self.start)
        end_s = self._format_timestamp(self.end)
        return f"{self.index}\n{start_s} --> {end_s}\n{self.text}\n"
    
    @staticmethod
    def _format_timestamp(seconds: float) -> str:
        hours = int(seconds // 3600)
        minutes = int((seconds % 3600) // 60)
        secs = int(seconds % 60)
        millis = int((seconds % 1) * 1000)
        return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


async def generate_speech(
    text: str, 
    output_path: str, 
    language: str = "vi", 
    voice: Optional[str] = None,
    generate_subtitles: bool = True,
) -> Dict[str, Any]:
    """
    Convert text to speech and optionally generate SRT subtitles.
    
    Args:
        text: Content to convert to speech
        output_path: Path to save audio file (.mp3)
        language: Language code (vi/en)
        voice: Specific voice ID (optional)
        generate_subtitles: Whether to generate SRT file
        
    Returns:
        Dict with audio_path and subtitle_path (if generated)
    """
    if not text.strip():
        raise ValueError("Text is empty, cannot generate speech.")

    selected_voice = voice or VOICES.get(language, VOICES["vi"])
    
    os.makedirs(os.path.dirname(output_path) or "temp", exist_ok=True)
    
    subtitle_path = None
    subtitles: List[Subtitle] = []
    
    try:
        logger.info(f"TTS: Generating speech with voice {selected_voice}")
        
        if generate_subtitles:
            # Collect subtitle timing data
            communicate = edge_tts.Communicate(text, selected_voice)
            
            async def save_audio():
                with open(output_path, "wb") as audio_file:
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            audio_file.write(chunk["data"])
            
            # Get timing for subtitles
            with open(output_path, "wb") as audio_file:
                subtitle_index = 1
                current_time = 0.0
                current_text = ""
                chunk_size = 500
                
                communicate = edge_tts.Communicate(text, selected_voice)
                
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        audio_file.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        word_info = chunk["data"]
                        word = word_info.get("text", "")
                        word_offset = word_info.get("offset", 0) / 10000000.0
                        word_duration = word_info.get("duration", 0) / 10000000.0
                        
                        current_text += word + " "
                        
                        if len(current_text) >= chunk_size or word in ".!?":
                            subtitles.append(Subtitle(
                                subtitle_index,
                                current_time,
                                current_time + word_duration,
                                current_text.strip()
                            ))
                            subtitle_index += 1
                            current_time += word_duration
                            current_text = ""
            
            await communicate.save(output_path)
        else:
            # Simple version without subtitles
            communicate = edge_tts.Communicate(text, selected_voice)
            await communicate.save(output_path)
        
        # Save subtitles
        if generate_subtitles and subtitles:
            base_path = os.path.splitext(output_path)[0]
            subtitle_path = f"{base_path}.srt"
            
            with open(subtitle_path, "w", encoding="utf-8") as f:
                for sub in subtitles:
                    f.write(sub.to_srt())
            
            logger.info(f"TTS: Created subtitle at {subtitle_path}")
        
        logger.info(f"TTS: Saved audio at {output_path}")
        
        return {
            "audio_path": output_path,
            "subtitle_path": subtitle_path,
            "voice": selected_voice,
            "duration": _estimate_duration(text),
        }
        
    except Exception as e:
        logger.error(f"TTS Error: {e}")
        raise RuntimeError(f"Speech generation failed: {str(e)}")


def _estimate_duration(text: str, words_per_minute: int = 150) -> float:
    """Estimate audio duration in seconds"""
    word_count = len(text.split())
    return (word_count / words_per_minute) * 60


async def generate_speech_simple(
    text: str,
    output_path: str,
    language: str = "vi",
    voice: Optional[str] = None,
) -> str:
    """
    Simple version - just generate speech without subtitles.
    """
    if not text.strip():
        raise ValueError("Text is empty")

    selected_voice = voice or VOICES.get(language, VOICES["vi"])
    
    os.makedirs(os.path.dirname(output_path) or "temp", exist_ok=True)
    
    communicate = edge_tts.Communicate(text, selected_voice)
    await communicate.save(output_path)
    
    logger.info(f"TTS: Saved audio at {output_path}")
    return output_path


def get_available_voices(language: str = "vi") -> List[Dict[str, Any]]:
    """Get list of available voices for a language."""
    return VOICE_OPTIONS.get(language, VOICE_OPTIONS["vi"])


def list_all_voices() -> Dict[str, List[Dict[str, Any]]]:
    """Get all available voices."""
    return VOICE_OPTIONS