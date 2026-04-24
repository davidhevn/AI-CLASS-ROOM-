"""
LLM Service - Gemini (primary) + Groq/Llama (fallback).
Phase 6 implementation - Updated with better error handling.
"""

import json
import logging
import re
import time
from typing import Optional

logger = logging.getLogger(__name__)

# Retry configuration
MAX_RETRIES = 3
RETRY_DELAY = 2  # seconds


def _call_gemini(prompt: str, api_key: str, retries: int = MAX_RETRIES) -> str:
    """Call Gemini 2.0 Flash with retry logic."""
    import google.generativeai as genai  # type: ignore

    last_error = None
    for attempt in range(retries):
        try:
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel("gemini-2.0-flash")
            response = model.generate_content(prompt)
            logger.info("LLM: Gemini request successful")
            return response.text
        except Exception as e:
            last_error = e
            logger.warning(f"LLM: Gemini attempt {attempt + 1} failed: {e}")
            if attempt < retries - 1:
                time.sleep(RETRY_DELAY * (attempt + 1))

    raise RuntimeError(f"Gemini failed after {retries} attempts: {last_error}")


def _call_groq(prompt: str, api_key: str, retries: int = MAX_RETRIES) -> str:
    """Call Groq (Llama-3.1-8b-instant) with retry logic."""
    from groq import Groq  # type: ignore

    last_error = None
    for attempt in range(retries):
        try:
            client = Groq(api_key=api_key)
            chat = client.chat.completions.create(
                model="llama-3.1-8b-instant",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.7,
                max_tokens=4096,
            )
            logger.info("LLM: Groq request successful")
            return chat.choices[0].message.content or ""
        except Exception as e:
            last_error = e
            logger.warning(f"LLM: Groq attempt {attempt + 1} failed: {e}")
            if attempt < retries - 1:
                time.sleep(RETRY_DELAY * (attempt + 1))

    raise RuntimeError(f"Groq failed after {retries} attempts: {last_error}")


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
    Call LLM with automatic fallback and retry logic.
    prefer="gemini" → try Gemini first, fallback to Groq.
    prefer="groq"   → try Groq first, fallback to Gemini.
    Returns raw text from the model.
    """
    if not gemini_key and not groq_key:
        raise RuntimeError("No LLM API keys provided")

    providers = ["gemini", "groq"] if prefer == "gemini" else ["groq", "gemini"]

    # Map to actual key
    key_map = {"gemini": gemini_key, "groq": groq_key}

    # Try each provider in order
    tried = []
    for provider in providers:
        key = key_map.get(provider)
        if not key:
            logger.info(f"LLM: Skipping {provider} (no API key)")
            tried.append(provider)
            continue

        tried.append(provider)
        try:
            if provider == "gemini":
                logger.info(f"LLM: Trying {provider}...")
                return _call_gemini(prompt, key)
            elif provider == "groq":
                logger.info(f"LLM: Trying {provider}...")
                return _call_groq(prompt, key)
        except Exception as e:
            logger.warning(f"LLM {provider} failed: {e}")
            continue

    raise RuntimeError(
        f"All LLM providers failed. Tried: {', '.join(tried)}. "
        f"Please check API keys configuration."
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
