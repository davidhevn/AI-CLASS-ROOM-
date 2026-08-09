"""
Sanitize extracted document text for InsForge/PostgREST JSON + Postgres.

PDF/DOCX extractors often emit NUL bytes and other C0 controls. When httpx
serializes those as JSON ``\\u0000``, InsForge rejects the request with:
``400 unsupported Unicode escape sequence``.
"""

from __future__ import annotations

import re
import unicodedata
from typing import Any

# Keep tab/newline/carriage-return; strip other C0 controls + DEL.
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
# Lone UTF-16 surrogates cannot be encoded to valid UTF-8 JSON.
_SURROGATES = re.compile(r"[\ud800-\udfff]")


def sanitize_db_text(text: str | None) -> str:
    """Return text safe to send in JSON to InsForge database APIs."""
    if text is None:
        return ""
    if not isinstance(text, str):
        text = str(text)

    # Drop unpaired surrogates before UTF-8 round-trip.
    text = _SURROGATES.sub("\ufffd", text)
    text = text.encode("utf-8", errors="replace").decode("utf-8")
    text = _CONTROL_CHARS.sub("", text)
    text = unicodedata.normalize("NFC", text)
    return text


def sanitize_json_payload(value: Any) -> Any:
    """Recursively sanitize strings inside dict/list JSON payloads."""
    if isinstance(value, str):
        return sanitize_db_text(value)
    if isinstance(value, list):
        return [sanitize_json_payload(item) for item in value]
    if isinstance(value, dict):
        return {key: sanitize_json_payload(item) for key, item in value.items()}
    return value
