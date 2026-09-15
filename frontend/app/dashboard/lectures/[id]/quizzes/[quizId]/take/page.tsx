"use client";

import { useState, useEffect, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import { startQuiz, submitQuiz } from "@/actions/quizzes";

interface Question {
  id: string;
  content: string;
  type: "mcq" | "short_answer" | "true_false";
  options?: string[];
  difficulty: number;
}

interface Quiz {
  id: string;
  title: string;
  time_limit_minutes: number;
}

interface Props {
  params: Promise<{ id: string; quizId: string }>;
}

const OPTION_TONES = ["a", "b", "c", "d"] as const;

function formatOptionLabel(raw: string, index: number): { letter: string; text: string } {
  const letter = String.fromCharCode(65 + index);
  const trimmed = (raw || "").trim();
  const stripped = trimmed.replace(/^[A-D][\.\)\:\-]\s*/i, "").trim();
  return { letter, text: stripped || trimmed || `Lựa chọn ${letter}` };
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function TakeQuizPage({ params }: Props) {
  const router = useRouter();
  const { id: lectureId, quizId } = use(params);

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const res = await startQuiz(quizId);
        if (res.success) {
          setQuiz(res.data.quiz);
          setQuestions(res.data.questions || []);
          setSessionId(res.data.session_id);
          setTimeLeft(res.data.quiz.time_limit_minutes * 60);
        } else {
          setError(res.message);
        }
      } catch {
        setError("Không thể tải bài kiểm tra.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [quizId]);

  const performSubmit = useCallback(async () => {
    if (!sessionId || submitting) return;
    setSubmitting(true);
    try {
      const resp = await submitQuiz(quizId, {
        session_id: sessionId,
        answers: Object.entries(answers).map(([qId, val]) => ({
          question_id: qId,
          student_answer: val,
        })),
      });
      if (resp.success) {
        window.location.href = `/dashboard/lectures/${lectureId}/quizzes/${quizId}/results?session=${sessionId}`;
      } else {
        const errMsg = resp.message || "Lỗi khi nộp bài. Vui lòng thử lại.";
        alert(errMsg);
        setError(errMsg);
        setSubmitting(false);
      }
    } catch {
      alert("Lỗi kết nối khi nộp bài.");
      setError("Lỗi kết nối khi nộp bài.");
      setSubmitting(false);
    }
  }, [sessionId, submitting, answers, quizId, lectureId]);

  const handleAutoSubmit = useCallback(() => {
    if (!submitting) {
      alert("Đã hết thời gian! Hệ thống sẽ tự động nộp bài.");
      performSubmit();
    }
  }, [submitting, performSubmit]);

  useEffect(() => {
    if (loading || submitting || timeLeft <= 0 || !sessionId) return;
    const timer = setInterval(() => {
      setTimeLeft((previous) => {
        if (previous <= 1) {
          clearInterval(timer);
          handleAutoSubmit();
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [handleAutoSubmit, loading, sessionId, submitting, timeLeft]);

  const setAnswer = (qId: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  };

  if (loading) {
    return (
      <div className="qt-root">
        <div className="qt-state">
          <div className="qt-state-card">
            <div className="qt-spinner" />
            <h2 className="qt-state-title">Đang chuẩn bị đề thi</h2>
            <p className="qt-state-desc">Vui lòng chờ trong giây lát…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !questions.length) {
    return (
      <div className="qt-root">
        <div className="qt-state">
          <div className="qt-state-card">
            <div className="qt-state-icon" aria-hidden>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <h2 className="qt-state-title">Không mở được bài làm</h2>
            <p className="qt-state-desc">{error || "Chưa có dữ liệu câu hỏi."}</p>
            <button type="button" className="qt-nav-btn primary" onClick={() => router.back()}>
              Quay lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const progressPercent = ((currentIdx + 1) / questions.length) * 100;
  const urgent = timeLeft < 60;

  return (
    <div className="qt-root">
      <header className="qt-top">
        <button type="button" className="qt-exit" onClick={() => router.back()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M19 12H5" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Thoát
        </button>

        <div className="qt-title-wrap">
          <div className="qt-kicker">AI Class Room · Làm bài</div>
          <h1 className="qt-title">{quiz?.title}</h1>
        </div>

        <div className="qt-timer">
          <span className="qt-timer-label">Còn lại</span>
          <span className={`qt-timer-value${urgent ? " is-urgent" : ""}`}>{formatTime(timeLeft)}</span>
        </div>
      </header>

      <div className="qt-progress" aria-hidden>
        <div className="qt-progress-bar" style={{ width: `${progressPercent}%` }} />
      </div>

      <main className="qt-body">
        <div className="qt-stage">
          <div className="qt-qmeta">
            <span className="qt-qnum">
              Câu {currentIdx + 1} / {questions.length}
            </span>
            <span className="qt-answered">
              Đã trả lời {answeredCount}/{questions.length}
            </span>
          </div>

          <h2 className="qt-question">{currentQ.content}</h2>

          {currentQ.type === "mcq" && (
            <div className="qt-options" role="listbox" aria-label="Các đáp án">
              {(currentQ.options || []).map((opt, oIdx) => {
                const { letter, text } = formatOptionLabel(opt, oIdx);
                const tone = OPTION_TONES[oIdx % OPTION_TONES.length];
                const isSelected = answers[currentQ.id] === letter;
                return (
                  <button
                    key={`${currentQ.id}-${letter}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-tone={tone}
                    className={`qt-option${isSelected ? " is-selected" : ""}`}
                    onClick={() => setAnswer(currentQ.id, letter)}
                  >
                    <span className="qt-option-badge">{letter}</span>
                    <span className="qt-option-text">{text}</span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQ.type === "true_false" && (
            <div className="qt-options qt-tf-grid">
              {[
                { value: "True", label: "Đúng", tone: "d" as const },
                { value: "False", label: "Sai", tone: "a" as const },
              ].map((opt) => {
                const isSelected = answers[currentQ.id] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-tone={opt.tone}
                    className={`qt-option${isSelected ? " is-selected" : ""}`}
                    onClick={() => setAnswer(currentQ.id, opt.value)}
                  >
                    <span className="qt-option-badge">{opt.value === "True" ? "✓" : "✕"}</span>
                    <span className="qt-option-text">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQ.type === "short_answer" && (
            <div>
              <textarea
                className="qt-textarea"
                rows={6}
                placeholder="Nhập câu trả lời của bạn…"
                value={answers[currentQ.id] || ""}
                onChange={(e) => setAnswer(currentQ.id, e.target.value)}
              />
              <p className="qt-hint">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                AI chấm theo ngữ nghĩa, không cần khớp từng từ khóa.
              </p>
            </div>
          )}
        </div>
      </main>

      <footer className="qt-footer">
        <button
          type="button"
          className="qt-nav-btn"
          onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
          disabled={currentIdx === 0}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Trước
        </button>

        <div className="qt-dots" aria-hidden>
          {questions.map((q, i) => (
            <span
              key={q.id}
              className={`qt-dot${i === currentIdx ? " is-current" : ""}${answers[q.id] ? " is-done" : ""}`}
            />
          ))}
        </div>

        {currentIdx < questions.length - 1 ? (
          <button
            type="button"
            className="qt-nav-btn primary"
            onClick={() => setCurrentIdx((p) => p + 1)}
          >
            Tiếp
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            className="qt-nav-btn success"
            disabled={submitting}
            onClick={() => {
              if (confirm("Bạn đã trả lời xong và sẵn sàng nộp bài?")) performSubmit();
            }}
          >
            {submitting ? "Đang chấm…" : "Nộp bài"}
          </button>
        )}
      </footer>
    </div>
  );
}
