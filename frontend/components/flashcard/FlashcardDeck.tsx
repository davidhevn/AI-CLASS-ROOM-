"use client";

import { useState, useEffect, useCallback } from "react";
import { apiUrl } from "@/lib/api";
import { ensureBrowserAccessToken } from "@/lib/auth/browser-token";

interface Flashcard {
  question_id: string;
  content: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  your_answer: string;
}

interface FlashcardDeckProps {
  lectureId?: string;
}

export default function FlashcardDeck({ lectureId }: FlashcardDeckProps) {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  const fetchCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await ensureBrowserAccessToken();
      const url = lectureId
        ? apiUrl(`/api/quizzes/my-wrong-answers?lecture_id=${lectureId}`)
        : apiUrl(`/api/quizzes/my-wrong-answers`);
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.detail || "Không tải được Flashcard");
      setCards(data.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Đã xảy ra lỗi");
    } finally {
      setLoading(false);
    }
  }, [lectureId]);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  if (loading) {
    return (
      <div className="flash-container">
        <div className="flash-loading animate-pulse">
          <div className="h-64 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 mb-4"></div>
          <div className="h-4 w-48 bg-gray-200 dark:bg-gray-800 mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flash-container">
        <div className="flash-error border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-900/10 p-6 text-center">
          <p className="text-red-600 dark:text-red-400 font-bold mb-3">⚠ {error}</p>
          <button onClick={fetchCards} className="flash-btn">Thử lại</button>
        </div>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="flash-container">
        <div className="flash-empty border border-gray-200 dark:border-gray-800 p-12 text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h3 className="text-xl font-bold mb-2">Hoàn hảo!</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Bạn chưa có câu trả lời sai nào. Hãy làm thêm bài kiểm tra để luyện tập!
          </p>
        </div>
      </div>
    );
  }

  const card = cards[current];
  const isDone = completed.has(card.question_id);
  const progressPct = Math.round((completed.size / cards.length) * 100);

  const handleNext = () => {
    setFlipped(false);
    setTimeout(() => setCurrent((c) => (c + 1) % cards.length), 150);
  };

  const handlePrev = () => {
    setFlipped(false);
    setTimeout(() => setCurrent((c) => (c - 1 + cards.length) % cards.length), 150);
  };

  const markDone = () => {
    setCompleted((prev) => new Set(prev).add(card.question_id));
    if (current < cards.length - 1) handleNext();
  };

  return (
    <div className="flash-container">
      {/* Header */}
      <div className="flash-header">
        <div className="flash-progress-info">
          <span className="flash-title">📇 Ôn lại lỗ hổng kiến thức</span>
          <span className="flash-count">
            {completed.size}/{cards.length} đã thuộc
          </span>
        </div>
        <div className="flash-progress-bar">
          <div
            className="flash-progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Card */}
      <div
        className={`flash-card-wrapper ${flipped ? "flash-card--flipped" : ""}`}
        onClick={() => setFlipped(!flipped)}
      >
        <div className="flash-card-inner">
          {/* Front */}
          <div className="flash-card flash-card-front">
            <div className="flash-card-badge">Câu hỏi · Nhấn để lật</div>
            <p className="flash-card-content">{card.content}</p>
            <div className="flash-card-hint">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22V12"/>
                <path d="m15 15-3-3-3 3"/>
                <circle cx="12" cy="7" r="1"/>
              </svg>
              Nhấn để xem đáp án
            </div>
          </div>

          {/* Back */}
          <div className="flash-card flash-card-back">
            <div className="flash-card-badge flash-card-badge--answer">Đáp án đúng</div>
            <p className="flash-card-answer">{card.correct_answer}</p>
            {card.your_answer && card.your_answer !== card.correct_answer && (
              <div className="flash-wrong-answer">
                <span className="flash-wrong-label">Bạn đã chọn:</span>
                <span className="flash-wrong-text">{card.your_answer}</span>
              </div>
            )}
            {card.explanation && (
              <div className="flash-explanation">
                <p className="flash-explanation-title">💡 Giải thích</p>
                <p className="flash-explanation-text">{card.explanation}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flash-actions">
        <button onClick={handlePrev} className="flash-btn flash-btn--nav" disabled={cards.length === 1}>
          ← Trước
        </button>
        <button
          onClick={markDone}
          className={`flash-btn flash-btn--done ${isDone ? "flash-btn--done-active" : ""}`}
        >
          {isDone ? "✓ Đã thuộc" : "✓ Đánh dấu đã thuộc"}
        </button>
        <button onClick={handleNext} className="flash-btn flash-btn--nav" disabled={cards.length === 1}>
          Sau →
        </button>
      </div>

      {/* Navigator dots */}
      <div className="flash-dots">
        {cards.map((c, i) => (
          <button
            key={c.question_id}
            onClick={() => {
              setFlipped(false);
              setTimeout(() => setCurrent(i), 150);
            }}
            className={`flash-dot ${i === current ? "flash-dot--active" : ""} ${completed.has(c.question_id) ? "flash-dot--done" : ""}`}
          />
        ))}
      </div>
    </div>
  );
}
