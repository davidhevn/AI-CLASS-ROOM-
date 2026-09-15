"use client";

import { useState, useEffect, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getQuizResults } from "@/actions/quizzes";

interface GradedAnswer {
  question_id: string;
  student_answer: string;
  is_correct: boolean;
  ai_feedback: string;
  content?: string;
  type?: string;
  correct_answer?: string;
  explanation?: string;
}

interface ResultData {
  session: {
    id: string;
    score: number;
    total_correct: number;
    total_questions: number;
    completed_at: string;
  };
  answers: GradedAnswer[];
}

interface Props {
  params: Promise<{ id: string; quizId: string }>;
}

const TYPE_LABEL: Record<string, string> = {
  mcq: "Trắc nghiệm",
  true_false: "Đúng / Sai",
  short_answer: "Tự luận ngắn",
};

function formatAnswer(raw?: string | null, type?: string) {
  const value = (raw || "").trim();
  if (!value) return "Bạn đã bỏ qua câu hỏi này";
  if (type === "true_false") {
    if (/^true$/i.test(value)) return "Đúng (True)";
    if (/^false$/i.test(value)) return "Sai (False)";
  }
  if (/^[A-D]$/i.test(value)) return `Đáp án ${value.toUpperCase()}`;
  return value;
}

export default function QuizResultsPage({ params }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { id: lectureId, quizId } = use(params);
  const sessionId = searchParams.get("session");

  const [data, setData] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const res = await getQuizResults(quizId, sessionId || undefined);
        if (res.success) {
          setData(res.data);
        } else {
          setError(res.message);
        }
      } catch {
        setError("Lỗi khi kết nối lấy dữ liệu báo cáo.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [quizId, sessionId]);

  if (loading) {
    return (
      <div className="qr-root">
        <div className="qr-state">
          <div className="qr-state-card">
            <div className="qt-spinner" />
            <h2 className="qr-state-title">Đang tải kết quả</h2>
            <p className="qr-state-desc">Vui lòng chờ trong giây lát…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="qr-root">
        <div className="qr-state">
          <div className="qr-state-card">
            <h2 className="qr-state-title">Không xem được báo cáo</h2>
            <p className="qr-state-desc">{error || "Báo cáo không tồn tại."}</p>
            <button type="button" className="qr-btn primary" onClick={() => router.back()}>
              Quay lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { session, answers } = data;
  const score = parseFloat(session.score.toString());
  const accuracy = session.total_questions
    ? Math.round((session.total_correct / session.total_questions) * 100)
    : 0;
  const isPass = score >= 5;
  const wrongCount = Math.max(session.total_questions - session.total_correct, 0);

  return (
    <div className="qr-root">
      <div className="qr-shell">
        <Link href={`/dashboard/lectures/${lectureId}`} className="qr-back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M19 12H5" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Về bài giảng
        </Link>

        <section className="qr-hero">
          <div className="qr-score-card">
            <div className="qr-kicker">Kết quả đánh giá</div>
            <div className="qr-score-row">
              <span className="qr-score-num">{Number.isInteger(score) ? score : score.toFixed(1)}</span>
              <span className="qr-score-den">/ 10</span>
            </div>
            <span className={`qr-badge ${isPass ? "pass" : "fail"}`}>
              {isPass ? "Đạt tiêu chuẩn" : "Cần cải thiện"}
            </span>
            <p className="qr-meta">
              Hoàn thành lúc {new Date(session.completed_at).toLocaleString("vi-VN")}
            </p>
          </div>

          <div className="qr-stats-card">
            <div className="qr-stat">
              <span className="qr-stat-label">Câu đúng</span>
              <span className="qr-stat-value">
                {session.total_correct}/{session.total_questions}
              </span>
            </div>
            <div className="qr-stat">
              <span className="qr-stat-label">Câu sai</span>
              <span className="qr-stat-value">{wrongCount}</span>
            </div>
            <div>
              <div className="qr-stat" style={{ marginBottom: 10 }}>
                <span className="qr-stat-label">Độ chính xác</span>
                <span className="qr-stat-value">{accuracy}%</span>
              </div>
              <div className="qr-accuracy-track" aria-hidden>
                <div className="qr-accuracy-fill" style={{ width: `${accuracy}%` }} />
              </div>
            </div>
          </div>
        </section>

        <div className="qr-section-head">
          <h2 className="qr-section-title">Xem lại bài làm</h2>
          <span className="qr-section-sub">{answers.length} câu hỏi</span>
        </div>

        <div className="qr-list">
          {answers.map((ans, idx) => (
            <article
              key={ans.question_id}
              className={`qr-card ${ans.is_correct ? "is-correct" : "is-wrong"}`}
            >
              <div className="qr-card-top">
                <div className="qr-card-status">
                  <span className="qr-status-icon" aria-hidden>
                    {ans.is_correct ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    )}
                  </span>
                  Câu {idx + 1} · {ans.is_correct ? "Chính xác" : "Chưa đúng"}
                </div>
                <span className="qr-type-chip">
                  {TYPE_LABEL[ans.type || ""] || "Câu hỏi"}
                </span>
              </div>

              <div className="qr-card-body">
                <h3 className="qr-question">
                  {ans.content || "Nội dung câu hỏi đang được cập nhật…"}
                </h3>

                <div className="qr-answers">
                  <div
                    className={`qr-answer-box ${
                      ans.is_correct ? "yours-ok" : "yours-bad"
                    }`}
                  >
                    <span className="qr-answer-label">Lựa chọn của bạn</span>
                    <div className="qr-answer-value">
                      {formatAnswer(ans.student_answer, ans.type)}
                    </div>
                  </div>

                  {!ans.is_correct && (
                    <div className="qr-answer-box correct">
                      <span className="qr-answer-label">Đáp án đúng</span>
                      <div className="qr-answer-value">
                        {formatAnswer(ans.correct_answer, ans.type)}
                      </div>
                    </div>
                  )}
                </div>

                {(ans.ai_feedback || ans.explanation) && (
                  <div className="qr-feedback">
                    <div className="qr-feedback-head">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                      Nhận xét tự động
                    </div>
                    {ans.ai_feedback && (
                      <p className="qr-feedback-text">{ans.ai_feedback}</p>
                    )}
                    {ans.explanation && (
                      <div className="qr-explain">
                        <span className="qr-explain-label">Lý thuyết củng cố</span>
                        <p className="qr-explain-text">{ans.explanation}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="qr-cta">
          <Link href={`/dashboard/lectures/${lectureId}`} className="qr-btn primary">
            Quay lại bài giảng
          </Link>
          <Link
            href={`/dashboard/lectures/${lectureId}/quizzes/${quizId}/take`}
            className="qr-btn"
          >
            Làm lại đề
          </Link>
        </div>
      </div>
    </div>
  );
}
