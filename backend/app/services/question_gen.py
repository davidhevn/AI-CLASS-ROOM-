"""
Question Generation Service - Bloom Taxonomy aware question generation.
Phase 6 implementation.

Flow:
  transcript → chunk → prompt (Bloom + type) → LLM → parse JSON → list[QuestionCreate]
"""

import logging
import re
from typing import Optional

from app.services.llm_service import call_llm, extract_json_array

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────
# Constants
# ──────────────────────────────────────────

CHUNK_SIZE = 2000  # characters per chunk sent to LLM
CHUNK_OVERLAP = 200  # overlap between chunks

BLOOM_DESCRIPTIONS = {
    "remember": "nhớ lại thông tin cơ bản, định nghĩa, sự kiện (Remember)",
    "understand": "giải thích, diễn đạt lại, so sánh ý nghĩa (Understand)",
    "apply": "áp dụng kiến thức vào tình huống thực tế (Apply)",
    "analyze": "phân tích, phân rã thành phần, tìm mối quan hệ (Analyze)",
    "evaluate": "đánh giá, phê phán, lựa chọn giải pháp tốt hơn (Evaluate)",
    "create": "tổng hợp, thiết kế, tạo ra ý tưởng mới (Create)",
}

BLOOM_DESCRIPTIONS_EN = {
    "remember": "recall basic facts, definitions, or key concepts (Remember)",
    "understand": "explain, paraphrase, compare meanings (Understand)",
    "apply": "use knowledge in a practical situation (Apply)",
    "analyze": "break down concepts, find relationships (Analyze)",
    "evaluate": "judge, critique, or select the best solution (Evaluate)",
    "create": "synthesize, design, or generate new ideas (Create)",
}

BLOOM_GUIDELINES_VI = """QUY TẮC PHÂN LOẠI BLOOM BẮT BUỘC:
1. Remember (Nhớ): Hỏi về định nghĩa, thuật ngữ, sự kiện chính xác được nêu trực tiếp. Ví dụ: 'Học máy là gì?', 'Thuật ngữ X viết tắt của từ nào?'.
2. Understand (Hiểu): Yêu cầu giải thích bản chất, so sánh 2 khái niệm, diễn giải nguyên nhân 'tại sao'. TUYỆT ĐỐI KHÔNG gán câu hỏi định nghĩa đơn thuần vào cấp độ này! Ví dụ: 'Sự khác biệt cốt lõi giữa học có giám sát và không giám sát là gì?', 'Tại sao cần chuẩn hóa dữ liệu?'.
3. Apply (Vận dụng): Cho kịch bản/tình huống cụ thể và yêu cầu áp dụng kiến thức để giải quyết. Ví dụ: 'Với bài toán dự đoán giá nhà từ 10 biến số, thuật toán nào phù hợp nhất?'.
4. Analyze (Phân tích): Phân rã cấu trúc, tìm lỗi sai, phát hiện nguyên nhân gốc rễ. Ví dụ: 'Khi mô hình có train acc 99% nhưng test acc 50%, lỗi nằm ở thành phần nào?'.
5. Evaluate (Đánh giá): Đánh giá ưu/nhược điểm, nhận định phương án tối ưu dựa trên tiêu chí. Ví dụ: 'Phương án nào tối ưu nhất khi cần độ trễ < 10ms trên thiết bị nhúng?'.
6. Create (Sáng tạo): Đề xuất giải pháp, thiết kế kiến trúc hoặc quy trình mới kết hợp nhiều thành phần."""

BLOOM_GUIDELINES_EN = """MANDATORY BLOOM TAXONOMY GUIDELINES:
1. Remember: Factual recall, definitions, terminology directly stated in the text. (e.g. 'What is supervised learning?'). DO NOT label simple recall questions as Understand!
2. Understand: Explaining concepts, comparing two ideas, clarifying 'why' or paraphrasing. (e.g. 'What is the primary conceptual difference between supervised and unsupervised learning?').
3. Apply: Using concepts to solve a practical case study or scenario. (e.g. 'Given a dataset with missing values, which strategy should be applied?').
4. Analyze: Deconstructing components, diagnosing errors, detecting underlying causes. (e.g. 'If training loss drops but validation error spikes, which phenomenon explains this?').
5. Evaluate: Critiquing trade-offs, judging optimal solutions against criteria. (e.g. 'Which metric is most appropriate when evaluating an imbalanced fraud dataset?').
6. Create: Designing new architectures, synthesizing workflows or proposing novel solutions."""


# ──────────────────────────────────────────
# Chunking
# ──────────────────────────────────────────


def _chunk_text(text: str, size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    """Simple character-level chunker with overlap."""
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        chunks.append(text[start:end])
        if end == len(text):
            break
        start += size - overlap
    return chunks


# ──────────────────────────────────────────
# Prompt builders
# ──────────────────────────────────────────


def _build_mcq_prompt(chunk: str, count: int, bloom_desc: str, language: str) -> str:
    if language == "vi":
        return f"""Bạn là chuyên gia giáo dục và khảo thí học thuật. Hãy sinh {count} câu hỏi trắc nghiệm chất lượng cao từ nội dung sau.

{BLOOM_GUIDELINES_VI}

Yêu cầu sinh câu hỏi:
- Cấp độ Bloom mục tiêu: {bloom_desc}
- Mỗi câu có 4 đáp án (A, B, C, D), CHỈ DUY NHẤT 1 đáp án đúng, 3 phương án nhiễu (distractors) phải hợp lý và có tính phân loại cao.
- Phân loại đúng cấp độ Bloom theo quy tắc trên; tuyệt đối không nhầm lẫn giữa Remember (định nghĩa) và Understand (giải thích bản chất).
- Không trùng lặp nội dung hoặc lặp lại cùng mẫu câu hỏi (stem).
- Kèm giải thích ngắn gọn, thuyết phục cho đáp án đúng (1-2 câu).
- Ngôn ngữ: Tiếng Việt.

Nội dung bài giảng:
{chunk}

Trả về JSON array ONLY (không prose), format:
[{{
  "content": "Câu hỏi ở đây?",
  "type": "mcq",
  "bloom_level": "understand",
  "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
  "correct_answer": "B",
  "explanation": "Giải thích ngắn tại sao B đúng",
  "difficulty": 3
}}]"""
    else:
        return f"""You are an educational assessment expert. Generate {count} high-quality multiple-choice questions from the content below.

{BLOOM_GUIDELINES_EN}

Requirements:
- Target Bloom taxonomy level: {bloom_desc}
- Each question has 4 options (A, B, C, D), exactly 1 correct answer, and 3 plausible distractors.
- Strictly adhere to Bloom taxonomy guidelines: do NOT label simple definition questions as Understand.
- No duplicate content or repetitive question stems.
- Include a clear, brief explanation for the correct answer (1-2 sentences).
- Language: English.

Lecture content:
{chunk}

Return JSON array ONLY (no prose), format:
[{{
  "content": "Question here?",
  "type": "mcq",
  "bloom_level": "understand",
  "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
  "correct_answer": "B",
  "explanation": "Brief explanation why B is correct",
  "difficulty": 3
}}]"""


def _build_truefalse_prompt(chunk: str, count: int, bloom_desc: str, language: str) -> str:
    if language == "vi":
        return f"""Hãy sinh {count} câu hỏi Đúng/Sai từ nội dung sau.

Yêu cầu:
- Mỗi câu là một phát biểu, người học chọn Đúng hoặc Sai
- Bloom: {bloom_desc}
- Cân bằng số câu Đúng và Sai
- Kèm giải thích ngắn

Nội dung:
{chunk}

Trả về JSON array ONLY:
[{{
  "content": "Phát biểu ở đây...",
  "type": "true_false",
  "bloom_level": "remember",
  "options": ["Đúng", "Sai"],
  "correct_answer": "Đúng",
  "explanation": "Vì...",
  "difficulty": 2
}}]"""
    else:
        return f"""Generate {count} True/False questions from the content below.

Requirements:
- Each is a statement; learner chooses True or False
- Bloom level: {bloom_desc}
- Balance True and False answers
- Include brief explanation

Content:
{chunk}

Return JSON array ONLY:
[{{
  "content": "Statement here...",
  "type": "true_false",
  "bloom_level": "remember",
  "options": ["True", "False"],
  "correct_answer": "True",
  "explanation": "Because...",
  "difficulty": 2
}}]"""


def _build_short_answer_prompt(chunk: str, count: int, bloom_desc: str, language: str) -> str:
    if language == "vi":
        return f"""Hãy sinh {count} câu hỏi trả lời ngắn từ nội dung sau.

Yêu cầu:
- Câu trả lời mẫu ngắn gọn (1-3 câu)
- Bloom: {bloom_desc}
- Kèm giải thích đáp án

Nội dung:
{chunk}

Trả về JSON array ONLY:
[{{
  "content": "Câu hỏi?",
  "type": "short_answer",
  "bloom_level": "apply",
  "options": null,
  "correct_answer": "Câu trả lời mẫu ngắn gọn",
  "explanation": "Giải thích thêm...",
  "difficulty": 3
}}]"""
    else:
        return f"""Generate {count} short-answer questions from the content below.

Requirements:
- Model answer should be concise (1-3 sentences)
- Bloom level: {bloom_desc}
- Include explanation

Content:
{chunk}

Return JSON array ONLY:
[{{
  "content": "Question?",
  "type": "short_answer",
  "bloom_level": "apply",
  "options": null,
  "correct_answer": "Concise model answer",
  "explanation": "Further explanation...",
  "difficulty": 3
}}]"""


def _get_bloom_desc(bloom_level: Optional[str], language: str) -> str:
    """Get Bloom description string for prompt."""
    blob = BLOOM_DESCRIPTIONS if language == "vi" else BLOOM_DESCRIPTIONS_EN
    if bloom_level and bloom_level in blob:
        return blob[bloom_level]
    # Mixed: list all
    return (
        ", ".join(blob.values())
        if language != "vi"
        else "hỗn hợp các cấp độ Bloom (remember, understand, apply, analyze, evaluate, create)"
    )


def _build_prompt(
    chunk: str,
    count: int,
    question_type: str,
    bloom_level: Optional[str],
    language: str,
) -> str:
    bloom_desc = _get_bloom_desc(bloom_level, language)
    if question_type == "true_false":
        return _build_truefalse_prompt(chunk, count, bloom_desc, language)
    elif question_type == "short_answer":
        return _build_short_answer_prompt(chunk, count, bloom_desc, language)
    else:
        return _build_mcq_prompt(chunk, count, bloom_desc, language)


# ──────────────────────────────────────────
# Validation
# ──────────────────────────────────────────

VALID_TYPES = {"mcq", "true_false", "short_answer"}
VALID_BLOOMS = {"remember", "understand", "apply", "analyze", "evaluate", "create"}


def _validate_question(q: dict, question_type: str, bloom_level: Optional[str]) -> Optional[dict]:
    """Validate and normalize a raw question dict from LLM."""
    if not isinstance(q, dict):
        return None
    content = str(q.get("content", "")).strip()
    if len(content) < 5:
        return None

    q_type = str(q.get("type", question_type)).lower()
    if q_type not in VALID_TYPES:
        q_type = question_type

    bloom = str(q.get("bloom_level", bloom_level or "understand")).lower()
    if bloom not in VALID_BLOOMS:
        bloom = bloom_level or "understand"

    options = q.get("options")
    correct = str(q.get("correct_answer", "")).strip()
    explanation = str(q.get("explanation", "")).strip() or None

    try:
        difficulty = int(q.get("difficulty", 3))
        difficulty = max(1, min(5, difficulty))
    except (TypeError, ValueError):
        difficulty = 3

    return {
        "content": content,
        "type": q_type,
        "bloom_level": bloom,
        "options": options if isinstance(options, list) else None,
        "correct_answer": correct,
        "explanation": explanation,
        "difficulty": difficulty,
    }


# ──────────────────────────────────────────
# Main function
# ──────────────────────────────────────────


def generate_questions(
    transcript: str,
    count: int = 10,
    question_type: str = "mcq",
    bloom_level: Optional[str] = None,
    language: str = "vi",
    gemini_key: str = "",
    groq_key: str = "",
    deepseek_key: str = "",
) -> list[dict]:
    """
    Generate questions from lecture transcript using LLM.

    Returns a list of validated question dicts (ready to insert into DB).
    Each dict matches: {content, type, bloom_level, options, correct_answer, explanation, difficulty}
    """
    if not transcript or len(transcript.strip()) < 50:
        raise ValueError("Transcript quá ngắn để sinh câu hỏi (tối thiểu 50 ký tự)")

    # Chunk the transcript
    chunks = _chunk_text(transcript)
    logger.info(f"generate_questions: {len(chunks)} chunks, count={count}, type={question_type}")

    # Distribute questions across chunks
    per_chunk = max(1, count // len(chunks))
    remainder = count - per_chunk * len(chunks)

    all_questions: list[dict] = []
    seen_content: set[str] = set()
    seen_word_sets: list[set[str]] = []

    for i, chunk in enumerate(chunks):
        chunk_count = per_chunk + (1 if i < remainder else 0)
        if chunk_count <= 0:
            continue
        # Ask for a bit more to hedge against duplicates
        ask_count = min(chunk_count + 2, chunk_count * 2)

        prompt = _build_prompt(chunk, ask_count, question_type, bloom_level, language)
        try:
            raw = call_llm(
                prompt,
                gemini_key=gemini_key,
                groq_key=groq_key,
                deepseek_key=deepseek_key,
                prefer="deepseek",
            )
            items = extract_json_array(raw)
        except Exception as e:
            logger.error(f"Chunk {i} LLM error: {e}")
            continue

        for item in items:
            q = _validate_question(item, question_type, bloom_level)
            if q is None:
                continue

            content_clean = re.sub(r"[^\w\s]", "", q["content"].lower()).strip()
            content_words = set(content_clean.split())
            if not content_words:
                continue

            # Exact normalized match
            if content_clean in seen_content:
                continue

            # Token overlap check to eliminate duplicate stems
            is_dup = False
            for prev_words in seen_word_sets:
                inter = content_words.intersection(prev_words)
                union = content_words.union(prev_words)
                if union and (len(inter) / len(union)) > 0.75:
                    is_dup = True
                    break
            if is_dup:
                continue

            seen_content.add(content_clean)
            seen_word_sets.append(content_words)
            all_questions.append(q)
            if len(all_questions) >= count:
                break

        if len(all_questions) >= count:
            break

    if not all_questions:
        raise RuntimeError("LLM không sinh được câu hỏi nào. Kiểm tra API key và transcript.")

    return all_questions[:count]
