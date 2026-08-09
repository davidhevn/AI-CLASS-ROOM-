"""Tests for InsForge-safe text sanitization."""

import json

from app.utils.text_sanitize import sanitize_db_text, sanitize_json_payload


def test_strips_null_bytes_and_controls():
    raw = "Hello\x00World\x01\nNext\tline"
    cleaned = sanitize_db_text(raw)
    assert "\x00" not in cleaned
    assert "\x01" not in cleaned
    assert "HelloWorld" in cleaned
    assert "\n" in cleaned
    assert "\t" in cleaned


def test_json_dumps_has_no_unicode_null_escape():
    cleaned = sanitize_db_text("A\x00B\x1fC")
    payload = json.dumps({"transcript": cleaned}, ensure_ascii=True)
    assert "\\u0000" not in payload
    assert "\\u001f" not in payload


def test_sanitize_json_payload_nested():
    payload = sanitize_json_payload(
        {
            "transcript": "x\x00y",
            "chunks": [{"chunk_text": "a\x00b"}],
            "n": 1,
            "flag": None,
        }
    )
    assert payload["transcript"] == "xy"
    assert payload["chunks"][0]["chunk_text"] == "ab"
    assert payload["n"] == 1
    assert payload["flag"] is None


def test_surrogates_replaced():
    raw = "ok" + chr(0xD800) + "end"
    cleaned = sanitize_db_text(raw)
    cleaned.encode("utf-8")  # must not raise
    assert "ok" in cleaned
    assert "end" in cleaned
