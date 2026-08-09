"""
Document Service - Extract text from PDF, Word, PowerPoint files.
Uses PyMuPDF (fitz) for PDF, python-docx for Word, python-pptx for PPT.
"""

import io
import logging
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass
class ExtractedDocument:
    """Result from document text extraction."""

    text: str
    page_count: int
    file_type: str
    char_count: int
    word_count: int


def extract_text_from_pdf(file_bytes: bytes) -> ExtractedDocument:
    """Extract text from PDF using PyMuPDF."""
    try:
        import fitz  # PyMuPDF

        doc = fitz.open(stream=file_bytes, filetype="pdf")
        pages_text = []

        for page_num in range(len(doc)):
            page = doc[page_num]
            text = page.get_text("text")
            if text.strip():
                pages_text.append(f"[Trang {page_num + 1}]\n{text.strip()}")

        page_count = len(doc)
        doc.close()
        full_text = "\n\n".join(pages_text)

        return ExtractedDocument(
            text=full_text,
            page_count=page_count,
            file_type="pdf",
            char_count=len(full_text),
            word_count=len(full_text.split()),
        )
    except Exception as e:
        logger.error(f"PDF extraction error: {e}")
        raise ValueError(f"Không thể đọc file PDF: {str(e)}")


def extract_text_from_word(file_bytes: bytes) -> ExtractedDocument:
    """Extract text from Word .docx using python-docx."""
    try:
        from docx import Document

        doc = Document(io.BytesIO(file_bytes))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        full_text = "\n\n".join(paragraphs)

        return ExtractedDocument(
            text=full_text,
            page_count=1,  # Word doesn't have explicit page count
            file_type="docx",
            char_count=len(full_text),
            word_count=len(full_text.split()),
        )
    except Exception as e:
        logger.error(f"Word extraction error: {e}")
        raise ValueError(f"Không thể đọc file Word: {str(e)}")


def extract_text_from_pptx(file_bytes: bytes) -> ExtractedDocument:
    """Extract text from PowerPoint .pptx using python-pptx."""
    try:
        from pptx import Presentation

        prs = Presentation(io.BytesIO(file_bytes))
        slides_text = []

        for i, slide in enumerate(prs.slides):
            slide_parts = []
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    slide_parts.append(shape.text.strip())
            if slide_parts:
                slides_text.append(f"[Slide {i + 1}]\n" + "\n".join(slide_parts))

        full_text = "\n\n".join(slides_text)

        return ExtractedDocument(
            text=full_text,
            page_count=len(prs.slides),
            file_type="pptx",
            char_count=len(full_text),
            word_count=len(full_text.split()),
        )
    except Exception as e:
        logger.error(f"PPTX extraction error: {e}")
        raise ValueError(f"Không thể đọc file PowerPoint: {str(e)}")


def _finalize_document(doc: ExtractedDocument) -> ExtractedDocument:
    """Normalize extracted text so InsForge JSON/Postgres accepts it."""
    from app.utils.text_sanitize import sanitize_db_text

    cleaned = sanitize_db_text(doc.text)
    return ExtractedDocument(
        text=cleaned,
        page_count=doc.page_count,
        file_type=doc.file_type,
        char_count=len(cleaned),
        word_count=len(cleaned.split()) if cleaned else 0,
    )


def extract_text(filename: str, file_bytes: bytes) -> ExtractedDocument:
    """
    Auto-detect file type and extract text accordingly.

    Args:
        filename: Original filename (used to detect type)
        file_bytes: Raw bytes of the uploaded file

    Returns:
        ExtractedDocument with text and metadata
    """
    name_lower = filename.lower()

    if name_lower.endswith(".pdf"):
        doc = extract_text_from_pdf(file_bytes)
    elif name_lower.endswith(".docx"):
        doc = extract_text_from_word(file_bytes)
    elif name_lower.endswith((".pptx", ".ppt")):
        doc = extract_text_from_pptx(file_bytes)
    else:
        raise ValueError(
            f"Định dạng file không được hỗ trợ: {filename}. Vui lòng upload PDF, DOCX hoặc PPTX."
        )
    return _finalize_document(doc)


SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".pptx"}


def get_max_upload_mb() -> int:
    """Configurable upload limit (default 50MB via Settings / MAX_UPLOAD_MB)."""
    try:
        from app.config import get_settings

        return max(1, int(get_settings().MAX_UPLOAD_MB))
    except Exception:
        import os

        try:
            return max(1, int(os.getenv("MAX_UPLOAD_MB", "50")))
        except ValueError:
            return 50


def get_max_upload_bytes() -> int:
    return get_max_upload_mb() * 1024 * 1024


# Back-compat aliases (resolved at import; prefer get_max_upload_* at runtime)
MAX_FILE_SIZE_MB = get_max_upload_mb()
MAX_FILE_SIZE_BYTES = get_max_upload_bytes()


def validate_upload(filename: str, file_size: int) -> None:
    """
    Validate uploaded file before processing.
    Raises ValueError if invalid.
    """
    import os

    ext = os.path.splitext(filename.lower())[1]
    max_mb = get_max_upload_mb()
    max_bytes = max_mb * 1024 * 1024

    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Định dạng '{ext}' không được hỗ trợ. Chỉ chấp nhận: {', '.join(SUPPORTED_EXTENSIONS)}"
        )

    if file_size > max_bytes:
        raise ValueError(
            f"File quá lớn ({file_size / 1024 / 1024:.1f}MB). Giới hạn: {max_mb}MB"
        )
