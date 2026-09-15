"""
Unit Tests for Document Service & Processing Pipeline.
Tests text extraction from PDF/Word/PowerPoint, file validation, and async pipeline workflow.
"""

from unittest.mock import MagicMock, patch
import pytest

from app.services.document_service import (
    ExtractedDocument,
    extract_text,
    extract_text_from_word,
    extract_text_from_pptx,
    validate_upload,
    get_max_upload_mb,
    get_max_upload_bytes,
)
from app.services.document_pipeline import (
    generate_dense_summary,
    process_lecture_document,
)


# ============================
# TEST: File Validation
# ============================

class TestFileValidation:
    """Test file upload validation rules."""

    def test_valid_pdf_file(self):
        """PDF within limit should pass."""
        validate_upload("lecture.pdf", 1024 * 1024)

    def test_valid_docx_file(self):
        """DOCX within limit should pass."""
        validate_upload("notes.docx", 2 * 1024 * 1024)

    def test_valid_pptx_file(self):
        """PPTX within limit should pass."""
        validate_upload("presentation.pptx", 5 * 1024 * 1024)

    def test_invalid_extension(self):
        """Unsupported extension should raise ValueError."""
        with pytest.raises(ValueError, match="không được hỗ trợ"):
            validate_upload("malicious.exe", 1024)

    def test_oversized_file(self):
        """File exceeding max size should raise ValueError."""
        max_bytes = get_max_upload_bytes()
        with pytest.raises(ValueError, match="File quá lớn"):
            validate_upload("giant.pdf", max_bytes + 1024)

    def test_max_upload_calculations(self):
        """Upload MB and Bytes must match."""
        mb = get_max_upload_mb()
        assert mb >= 1
        assert get_max_upload_bytes() == mb * 1024 * 1024


# ============================
# TEST: Text Extraction Logic
# ============================

class TestTextExtraction:
    """Test text extraction from Office documents and PDF."""

    @patch("docx.Document")
    def test_extract_text_from_word(self, mock_docx_cls):
        """Word document extraction should concatenate non-empty paragraphs."""
        mock_doc = MagicMock()
        p1 = MagicMock()
        p1.text = "Tiêu đề bài học"
        p2 = MagicMock()
        p2.text = "   "
        p3 = MagicMock()
        p3.text = "Nội dung bài học chi tiết."
        mock_doc.paragraphs = [p1, p2, p3]
        mock_docx_cls.return_value = mock_doc

        result = extract_text_from_word(b"dummy-docx-bytes")

        assert isinstance(result, ExtractedDocument)
        assert result.file_type == "docx"
        assert "Tiêu đề bài học" in result.text
        assert "Nội dung bài học chi tiết." in result.text
        assert result.word_count > 0

    @patch("pptx.Presentation")
    def test_extract_text_from_pptx(self, mock_pptx_cls):
        """PowerPoint extraction should concatenate slides and shapes."""
        mock_prs = MagicMock()
        slide1 = MagicMock()
        shape1 = MagicMock()
        shape1.text = "Slide 1 Content"
        slide1.shapes = [shape1]

        slide2 = MagicMock()
        shape2 = MagicMock()
        shape2.text = "Slide 2 Conclusion"
        slide2.shapes = [shape2]

        mock_prs.slides = [slide1, slide2]
        mock_pptx_cls.return_value = mock_prs

        result = extract_text_from_pptx(b"dummy-pptx-bytes")

        assert isinstance(result, ExtractedDocument)
        assert result.file_type == "pptx"
        assert result.page_count == 2
        assert "[Slide 1]" in result.text
        assert "[Slide 2]" in result.text

    def test_extract_text_unsupported_type(self):
        """Unsupported format should raise ValueError."""
        with pytest.raises(ValueError, match="không được hỗ trợ"):
            extract_text("image.png", b"fake-bytes")


# ============================
# TEST: Dense Summary
# ============================

class TestDenseSummary:
    """Test dense summary generation behavior."""

    def test_empty_transcript_returns_none(self):
        assert generate_dense_summary("") is None
        assert generate_dense_summary("   ") is None

    @patch("app.services.llm_service.call_llm")
    def test_dense_summary_success(self, mock_llm):
        mock_llm.return_value = "Đây là bản tóm tắt bài giảng chi tiết."
        res = generate_dense_summary("Nội dung bài giảng dài...")
        assert res == "Đây là bản tóm tắt bài giảng chi tiết."
        mock_llm.assert_called_once()

    @patch("app.services.llm_service.call_llm", side_effect=RuntimeError("API timeout"))
    def test_dense_summary_failure_fallback(self, mock_llm):
        res = generate_dense_summary("Nội dung bài giảng dài...")
        assert res is None


# ============================
# TEST: Background Pipeline Job
# ============================

class TestProcessLectureDocument:
    """Test full document processing background job."""

    @patch("app.utils.supabase_client.get_supabase_admin")
    def test_lecture_not_found(self, mock_get_admin):
        admin = MagicMock()
        admin.table().select().eq().single().execute.return_value.data = None
        mock_get_admin.return_value = admin

        res = process_lecture_document("missing-lecture-id")
        assert res["status"] == "failed"
        assert "không tồn tại" in res["error"]

    @patch("app.utils.supabase_client.get_supabase_admin")
    def test_missing_document_path(self, mock_get_admin):
        admin = MagicMock()
        admin.table().select().eq().single().execute.return_value.data = {
            "id": "lec-1",
            "document_path": None,
        }
        mock_get_admin.return_value = admin

        res = process_lecture_document("lec-1")
        assert res["status"] == "failed"
        assert "Chưa có tài liệu" in res["error"]
