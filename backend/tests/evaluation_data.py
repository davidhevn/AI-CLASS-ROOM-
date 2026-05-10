"""
Test Data for Phase 11 - Evaluation
Collect sample documents and ground truth for evaluation.
"""

import json
import os
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List


@dataclass
class TestDocument:
    """Sample document for testing"""

    id: str
    title: str
    file_path: str
    type: str  # pdf, docx, pptx
    subject: str
    pages: int
    language: str  # vi, en
    owner: str  # ICTU department


@dataclass
class TestQuestion:
    """Ground truth question for Bloom evaluation"""

    id: str
    content: str
    bloom_level: str
    correct_answer: str
    explanation: str


@dataclass
class TestChatQuestion:
    """Ground truth question for RAG evaluation"""

    id: str
    question: str
    expected_answer_keywords: List[str]
    source_chunks: List[str]


# Sample test documents (these would be actual files in production)
SAMPLE_DOCUMENTS = [
    TestDocument(
        id="doc_001",
        title="Giáo trình Toán cao cấp - Chương 1",
        file_path="test_data/math_chapter1.pdf",
        type="pdf",
        subject="Toán học",
        pages=45,
        language="vi",
    ),
    TestDocument(
        id="doc_002",
        title="Introduction to Computer Science",
        file_path="test_data/cs_intro.pdf",
        type="pdf",
        subject="Computer Science",
        pages=30,
        language="en",
    ),
    TestDocument(
        id="doc_003",
        title="Bài giảng Vật lý - Cơ học",
        file_path="test_data/physics_mechanics.pptx",
        type="pptx",
        subject="Vật lý",
        pages=25,
        language="vi",
    ),
]

# Bloom taxonomy ground truth questions
BLOOM_GROUND_TRUTH = {
    "remember": [
        TestQuestion(
            id="bloom_001",
            content="Định nghĩa giới hạn của dãy số là gì?",
            bloom_level="remember",
            correct_answer="Lim (xn) = L khi n→∞ nếu với mọi ε > 0, tồn tại N sao cho với mọi n > N, |xn - L| < ε",
            explanation="Đây là định nghĩa epsilon-N của giới hạn",
        ),
        TestQuestion(
            id="bloom_002",
            content="Nêu công thức đạo hàm của hàm số mũ ex?",
            bloom_level="remember",
            correct_answer="d/dx (ex) = ex",
            explanation="Đạo hàm của ex bằng chính nó",
        ),
    ],
    "understand": [
        TestQuestion(
            id="bloom_003",
            content="Giải thích sự khác biệt giữa giới hạn hữu hạn và giới hạn vô cực?",
            bloom_level="understand",
            correct_answer="Giới hạn hữu hạn là khi x→a và f(x)→L (L hữu hạn). Giới hạn vô cực là khi x→a và f(x)→±∞",
            explanation="Cần phân biệt hai khái niệm giới hạn",
        ),
    ],
    "apply": [
        TestQuestion(
            id="bloom_004",
            content="Tính đạo hàm của hàm số f(x) = x3 + 2x2 - 5x + 1",
            bloom_level="apply",
            correct_answer="f'(x) = 3x2 + 4x - 5",
            explanation="Áp dụng quy tắc đạo hàm: d/dx(x^n) = nx^(n-1)",
        ),
    ],
    "evaluate": [
        TestQuestion(
            id="bloom_005",
            content="Đánh giá tính hội tụ của chuỗi Σ(1/n) từ n=1 đến ∞",
            bloom_level="evaluate",
            correct_answer="Chuỗi phân kỳ (harmonic series)",
            explanation="Sử dụng tiêu chuẩn tích phân hoặc so sánh với tích phân 1/x",
        ),
    ],
}

# RAG evaluation questions
RAG_TEST_QUESTIONS = [
    TestChatQuestion(
        id="rag_001",
        question="Định nghĩa giới hạn dãy số là gì?",
        expected_answer_keywords=["giới hạn", "epsilon", "N", "|xn-L|"],
        source_chunks=["chunk_001", "chunk_002"],
    ),
    TestChatQuestion(
        id="rag_002",
        question="Công thức đạo hàm của hàm mũ?",
        expected_answer_keywords=["ex", "đạo hàm", "bằng chính nó"],
        source_chunks=["chunk_003"],
    ),
]


def load_test_documents() -> List[TestDocument]:
    """Load all test documents"""
    return SAMPLE_DOCUMENTS


def get_bloom_ground_truth(level: str = None) -> List[TestQuestion]:
    """Get Bloom ground truth questions by level"""
    if level:
        return BLOOM_GROUND_TRUTH.get(level, [])
    all_questions = []
    for questions in BLOOM_GROUND_TRUTH.values():
        all_questions.extend(questions)
    return all_questions


def get_rag_test_questions() -> List[TestChatQuestion]:
    """Get RAG test questions"""
    return RAG_TEST_QUESTIONS


def export_test_data_json(output_path: str):
    """Export all test data to JSON for external evaluation"""
    data = {
        "documents": [
            {
                "id": d.id,
                "title": d.title,
                "type": d.type,
                "subject": d.subject,
                "pages": d.pages,
                "language": d.language,
            }
            for d in SAMPLE_DOCUMENTS
        ],
        "bloom_questions": {
            level: [
                {
                    "id": q.id,
                    "content": q.content,
                    "bloom_level": q.bloom_level,
                    "correct_answer": q.correct_answer,
                    "explanation": q.explanation,
                }
                for q in questions
            ]
            for level, questions in BLOOM_GROUND_TRUTH.items()
        },
        "rag_questions": [
            {
                "id": q.id,
                "question": q.question,
                "expected_keywords": q.expected_answer_keywords,
            }
            for q in RAG_TEST_QUESTIONS
        ],
        "exported_at": datetime.now().isoformat(),
    }

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    print(f"Test data exported to {output_path}")


if __name__ == "__main__":
    export_test_data_json("tests/test_data.json")
