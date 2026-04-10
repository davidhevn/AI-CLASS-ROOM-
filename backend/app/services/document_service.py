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

        print("[DEBUG] Opening PDF with PyMuPDF")
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        pages_text = []

        print(f"[DEBUG] PDF has {len(doc)} pages")
        for page_num in range(len(doc)):
            page = doc[page_num]
            text = page.get_text("text")
            if text.strip():
                pages_text.append(f"[Trang {page_num + 1}]\n{text.strip()}")

        page_count = len(doc)
        print("[DEBUG] Closing PDF")
        doc.close()
        print("[DEBUG] Generating full_text")
        full_text = "\n\n".join(pages_text)

        print("[DEBUG] Generating ExtractedDocument")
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
        return extract_text_from_pdf(file_bytes)
    elif name_lower.endswith(".docx"):
        return extract_text_from_word(file_bytes)
    elif name_lower.endswith((".pptx", ".ppt")):
        return extract_text_from_pptx(file_bytes)
    else:
        raise ValueError(
            f"Định dạng file không được hỗ trợ: {filename}. "
            "Vui lòng upload PDF, DOCX hoặc PPTX."
        )


SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".pptx"}
MAX_FILE_SIZE_MB = 20
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024


def validate_upload(filename: str, file_size: int) -> None:
    """
    Validate uploaded file before processing.
    Raises ValueError if invalid.
    """
    import os
    ext = os.path.splitext(filename.lower())[1]

    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Định dạng '{ext}' không được hỗ trợ. "
            f"Chỉ chấp nhận: {', '.join(SUPPORTED_EXTENSIONS)}"
        )

    if file_size > MAX_FILE_SIZE_BYTES:
        raise ValueError(
            f"File quá lớn ({file_size / 1024 / 1024:.1f}MB). "
            f"Giới hạn: {MAX_FILE_SIZE_MB}MB"
        )
