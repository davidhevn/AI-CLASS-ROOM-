"""
Unit and Integration Tests for Video Pipeline and TTS Services.
Tests Subtitle formatting, Speech synthesis options, Image download validations, and FFmpeg post-processing.
"""

import os
from unittest.mock import MagicMock, patch
import pytest

from app.services.tts_service import (
    Subtitle,
    generate_speech,
    VOICES,
    VOICE_OPTIONS,
)
from app.services.video_service import (
    download_image_to_temp,
    SUPPORTED_IMAGE_FORMATS,
    MAX_IMAGE_SIZE,
)
from app.services.video_postprocess import (
    check_ffmpeg,
    add_watermark,
)


# ============================
# TEST: Subtitle & TTS
# ============================

class TestSubtitleFormatting:
    """Test SRT subtitle formatting and timestamp conversions."""

    def test_timestamp_formatting(self):
        # 1 hour, 2 minutes, 3.456 seconds -> 01:02:03,456
        seconds = 3600 + 120 + 3.456
        formatted = Subtitle._format_timestamp(seconds)
        assert formatted == "01:02:03,456"

    def test_zero_timestamp_formatting(self):
        assert Subtitle._format_timestamp(0) == "00:00:00,000"

    def test_srt_block_generation(self):
        sub = Subtitle(index=1, start=0.5, end=2.75, text="Xin chào các bạn")
        srt = sub.to_srt()
        assert "1\n" in srt
        assert "00:00:00,500 --> 00:00:02,750\n" in srt
        assert "Xin chào các bạn\n" in srt


class TestTTSSpeechGeneration:
    """Test speech generation validation and voice configurations."""

    @pytest.mark.asyncio
    async def test_empty_text_raises_value_error(self):
        with pytest.raises(ValueError, match="Text is empty"):
            await generate_speech("", "temp/dummy.mp3")

    def test_voice_options_configured(self):
        assert "vi" in VOICE_OPTIONS
        assert "en" in VOICE_OPTIONS
        assert any(v["id"] == "vi-VN-HoaiMyNeural" for v in VOICE_OPTIONS["vi"])
        assert any(v["id"] == "en-US-AvaNeural" for v in VOICE_OPTIONS["en"])


# ============================
# TEST: Video Image Download
# ============================

class TestVideoImageDownload:
    """Test image downloading and format verification for avatar video generation."""

    def test_empty_url_raises(self):
        with pytest.raises(ValueError, match="Image URL is empty"):
            download_image_to_temp("")

    def test_invalid_scheme_raises(self):
        with pytest.raises(ValueError, match="Invalid image URL"):
            download_image_to_temp("ftp://example.com/avatar.jpg")

    def test_unsupported_extension_raises(self):
        with pytest.raises(ValueError, match="Unsupported image format"):
            download_image_to_temp("https://example.com/avatar.gif")

    @patch("requests.get")
    def test_successful_image_download(self, mock_get, tmp_path):
        mock_resp = MagicMock()
        mock_resp.headers = {"content-length": "1024"}
        mock_resp.iter_content.return_value = [b"fake-image-bytes"]
        mock_get.return_value = mock_resp

        local_path = download_image_to_temp(
            "https://example.com/teacher.png",
            temp_dir=str(tmp_path),
        )

        assert os.path.exists(local_path)
        assert local_path.endswith(".png")
        assert os.path.getsize(local_path) > 0


# ============================
# TEST: Post-Processing & FFmpeg
# ============================

class TestVideoPostprocess:
    """Test postprocessing checks and watermark bounds."""

    def test_missing_video_raises_value_error(self):
        with pytest.raises(ValueError, match="Input video not found"):
            add_watermark("non_existent_file.mp4", "out.mp4")

    @patch("subprocess.run")
    def test_check_ffmpeg_available(self, mock_run):
        mock_run.return_value = MagicMock(returncode=0)
        assert check_ffmpeg() is True

    @patch("subprocess.run", side_effect=FileNotFoundError)
    def test_check_ffmpeg_missing(self, mock_run):
        assert check_ffmpeg() is False

    def test_create_lipsync_video_mock_mode(self, tmp_path):
        from PIL import Image
        from app.services.video_service import create_lipsync_video
        img_path = tmp_path / "teacher.jpg"
        img = Image.new("RGB", (64, 64), color="blue")
        img.save(img_path)
        audio_path = tmp_path / "speech.wav"
        audio_path.write_bytes(b"RIFF" + b"\x00" * 40)
        out_path = str(tmp_path / "mock_video.mp4")

        with patch.dict(os.environ, {"MOCK_VIDEO_MODE": "true"}):
            result = create_lipsync_video(str(img_path), str(audio_path), out_path)
            assert os.path.exists(result)
            assert result == out_path

