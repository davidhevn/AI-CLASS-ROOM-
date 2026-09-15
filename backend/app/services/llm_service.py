"""
LLM Service - DeepSeek (primary) + Gemini (secondary) + Groq/Llama (fallback).
Phase 6+ implementation - 3-tier LLM provider with automatic fallback.

Provider priority: DeepSeek V4 Flash → Gemini 2.0 Flash → Groq Llama 3.1
For grading tasks: DeepSeek V4 Pro (stronger reasoning)
"""

import json
import logging
import re
import time

logger = logging.getLogger(__name__)

# Retry configuration
MAX_RETRIES = 3
RETRY_DELAY = 2  # seconds

# DeepSeek model mapping
DEEPSEEK_MODELS = {
    "fast": "deepseek-v4-flash",   # Nhanh, rẻ — sinh câu hỏi, chatbot
    "pro": "deepseek-v4-pro",      # Reasoning mạnh — chấm điểm
}
DEEPSEEK_BASE_URL = "https://api.deepseek.com"


def _call_deepseek(
    prompt: str,
    api_key: str,
    model: str = "deepseek-v4-flash",
    retries: int = MAX_RETRIES,
) -> str:
    """
    Call DeepSeek API using OpenAI-compatible SDK.
    Supports deepseek-v4-flash (fast) and deepseek-v4-pro (reasoning).
    """
    from openai import OpenAI  # type: ignore

    last_error = None
    for attempt in range(retries):
        try:
            client = OpenAI(api_key=api_key, base_url=DEEPSEEK_BASE_URL)
            response = client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.7,
                max_tokens=4096,
            )
            result = response.choices[0].message.content or ""
            logger.info(f"LLM: DeepSeek ({model}) request successful")
            return result
        except Exception as e:
            last_error = e
            logger.warning(f"LLM: DeepSeek attempt {attempt + 1} failed: {e}")
            if attempt < retries - 1:
                time.sleep(RETRY_DELAY * (attempt + 1))

    raise RuntimeError(f"DeepSeek failed after {retries} attempts: {last_error}")

def _call_deepseek_stream(
    prompt: str,
    api_key: str,
    model: str = "deepseek-v4-flash",
    retries: int = 1,
):
    from openai import OpenAI  # type: ignore
    client = OpenAI(api_key=api_key, base_url=DEEPSEEK_BASE_URL)
    response = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.7,
        max_tokens=4096,
        stream=True,
    )
    for chunk in response:
        if chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content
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
    deepseek_key: str = "",
    prefer: str = "deepseek",
    deepseek_model: str = "deepseek-v4-flash",
) -> str:
    """
    Call LLM with automatic 3-tier fallback and retry logic.

    Default priority: DeepSeek → Gemini → Groq
    prefer="deepseek" → DeepSeek first
    prefer="gemini"   → Gemini first
    prefer="groq"     → Groq first

    deepseek_model: "deepseek-v4-flash" (fast) or "deepseek-v4-pro" (reasoning)

    Returns raw text from the model.
    """
    if not gemini_key and not groq_key and not deepseek_key:
        raise RuntimeError("No LLM API keys provided")

    # Build provider order based on preference
    all_providers = ["deepseek", "gemini", "groq"]
    if prefer in all_providers:
        providers = [prefer] + [p for p in all_providers if p != prefer]
    else:
        providers = all_providers

    # Map to actual keys
    key_map = {
        "deepseek": deepseek_key,
        "gemini": gemini_key,
        "groq": groq_key,
    }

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
            if provider == "deepseek":
                logger.info(f"LLM: Trying DeepSeek ({deepseek_model})...")
                return _call_deepseek(prompt, key, model=deepseek_model)
            elif provider == "gemini":
                logger.info(f"LLM: Trying {provider}...")
                return _call_gemini(prompt, key)
            elif provider == "groq":
                logger.info(f"LLM: Trying {provider}...")
                return _call_groq(prompt, key)
        except Exception as e:
            logger.warning(f"LLM {provider} failed: {e}")
            continue

    raise RuntimeError(
        f"All LLM providers failed. Tried: {', '.join(tried)}. Please check API keys configuration."
    )

def call_llm_stream(
    prompt: str,
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
    prefer: str = "deepseek",
    deepseek_model: str = "deepseek-v4-flash",
):
    """
    Call LLM with streaming support. Currently falls back directly to DeepSeek.
    Yields text chunks.
    """
    if not deepseek_key:
        raise RuntimeError("Streaming requires DeepSeek API key")
    
    logger.info(f"LLM Stream: Trying DeepSeek ({deepseek_model})...")
    yield from _call_deepseek_stream(prompt, deepseek_key, model=deepseek_model)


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
