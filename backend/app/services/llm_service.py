"""
LLM Service - Gemini (primary) + Groq/Llama (fallback).
Phase 6 implementation.
"""

import json
import logging
import re
from typing import Optional

logger = logging.getLogger(__name__)


# ──────────────────────────────────────────
# Gemini
# ──────────────────────────────────────────

def _call_gemini(prompt: str, api_key: str) -> str:
    """Call Gemini 2.0 Flash and return raw text response."""
    import google.generativeai as genai  # type: ignore

    genai.configure(api_key=api_key)
    model = genai.GenerativeModel("gemini-2.0-flash")
    response = model.generate_content(prompt)
    return response.text


# ──────────────────────────────────────────
# Groq (fallback)
# ──────────────────────────────────────────

def _call_groq(prompt: str, api_key: str) -> str:
    """Call Groq (Llama-3.1-8b-instant) and return raw text response."""
    from groq import Groq  # type: ignore

    client = Groq(api_key=api_key)
    chat = client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.7,
        max_tokens=4096,
    )
    return chat.choices[0].message.content or ""


# ──────────────────────────────────────────
# Public interface
# ──────────────────────────────────────────

def call_llm(
    prompt: str,
    gemini_key: str = "",
    groq_key: str = "",
    prefer: str = "gemini",
) -> str:
    """
    Call LLM with automatic fallback.
    prefer="gemini" → try Gemini first, fallback to Groq.
    prefer="groq"   → try Groq first, fallback to Gemini.
    Returns raw text from the model.
    """
    providers = ["gemini", "groq"] if prefer == "gemini" else ["groq", "gemini"]

    last_error: Optional[Exception] = None
    for provider in providers:
        try:
            if provider == "gemini" and gemini_key:
                logger.info("LLM: using Gemini 2.0 Flash")
                return _call_gemini(prompt, gemini_key)
            elif provider == "groq" and groq_key:
                logger.info("LLM: using Groq / Llama-3.1")
                return _call_groq(prompt, groq_key)
        except Exception as e:
            logger.warning(f"LLM {provider} failed: {e}")
            last_error = e

    raise RuntimeError(
        f"Tất cả LLM đều thất bại. Lỗi cuối: {last_error}"
    )


# ──────────────────────────────────────────
# JSON extraction helper
# ──────────────────────────────────────────

def extract_json_array(text: str) -> list:
    """
    Robustly extract a JSON array from LLM output.
    Handles markdown code blocks and extra prose around the JSON.
    """
    # Strip markdown code fences
    text = re.sub(r"```(?:json)?", "", text).strip()
    text = text.replace("```", "").strip()

    # Find the first '[' and last ']'
    start = text.find("[")
    end = text.rfind("]")
    if start == -1 or end == -1 or end <= start:
        raise ValueError(f"Không tìm thấy JSON array trong output LLM:\n{text[:300]}")

    json_str = text[start : end + 1]
    try:
        return json.loads(json_str)
    except json.JSONDecodeError as e:
        # Try to repair common issues (trailing commas, single quotes)
        fixed = re.sub(r",\s*([\]}])", r"\1", json_str)
        fixed = fixed.replace("'", '"')
        try:
            return json.loads(fixed)
        except Exception:
            raise ValueError(f"Không parse được JSON: {e}\nJSON raw:\n{json_str[:500]}")
