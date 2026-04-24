"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface GenerateQuestionsRequest {
  count: number;
  question_type: "mcq" | "true_false" | "short_answer";
  bloom_level: string | null;
  language: "vi" | "en";
}

interface Question {
  id?: string;
  content: string;
  type: string;
  bloom_level: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string | null;
  difficulty: number;
}

interface Props {
  lectureId: string;
  hasTranscript: boolean;
  onGenerated: (questions: Question[]) => void;
}

const BLOOM_LEVELS = [
  { value: "", label: "Hỗn hợp (tất cả)" },
  { value: "remember", label: "Remember – Nhớ lại" },
  { value: "understand", label: "Understand – Hiểu" },
  { value: "apply", label: "Apply – Áp dụng" },
  { value: "analyze", label: "Analyze – Phân tích" },
  { value: "evaluate", label: "Evaluate – Đánh giá" },
  { value: "create", label: "Create – Sáng tạo" },
];

const BLOOM_COLORS: Record<string, string> = {
  remember: "#6366f1",
  understand: "#0ea5e9",
  apply: "#10b981",
  analyze: "#f59e0b",
  evaluate: "#ef4444",
  create: "#ec4899",
};

export default function GenerateQuestionsPanel({ lectureId, hasTranscript, onGenerated }: Props) {
  const [form, setForm] = useState<GenerateQuestionsRequest>({
    count: 10,
    question_type: "mcq",
    bloom_level: null,
    language: "vi",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  async function handleGenerate() {
    if (!hasTranscript) {
      setError("Vui lòng upload tài liệu trước khi sinh câu hỏi.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Chưa đăng nhập");

      const body: Record<string, unknown> = {
        count: form.count,
        question_type: form.question_type,
        language: form.language,
      };
      if (form.bloom_level) body.bloom_level = form.bloom_level;

      const res = await fetch(`${apiUrl}/api/lectures/${lectureId}/generate-questions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const errorMsg = data.detail || data.message || "Sinh câu hỏi thất bại";
        throw new Error(errorMsg);
      }

      const questions: Question[] = data.data?.questions || [];
      if (questions.length === 0) {
        setError("Không sinh được câu hỏi nào. Vui lòng thử lại.");
      } else {
        setSuccess(`✅ Đã sinh ${questions.length} câu hỏi thành công!`);
        onGenerated(questions);
      }
    } catch (e: unknown) {
      const errorMsg = e instanceof Error ? e.message : "Lỗi không xác định";
      setError(errorMsg);
      console.error("Question generation error:", e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="gen-panel">
      <p className="gen-panel-title">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
        </svg>
        Sinh câu hỏi bằng AI
      </p>

      {!hasTranscript && (
        <div className="gen-panel-warn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          Upload tài liệu trước để AI có nội dung sinh câu hỏi
        </div>
      )}

      <div className="gen-form-grid">
        {/* Số câu */}
        <div className="gen-form-group">
          <label className="gen-label">Số câu hỏi</label>
          <div className="gen-count-tabs">
            {[5, 10, 20, 30].map((n) => (
              <button
                key={n}
                type="button"
                className={`gen-count-tab ${form.count === n ? "gen-count-tab--active" : ""}`}
                onClick={() => setForm(f => ({ ...f, count: n }))}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Loại câu hỏi */}
        <div className="gen-form-group">
          <label className="gen-label">Loại câu hỏi</label>
          <div className="gen-type-tabs">
            {[
              { value: "mcq", label: "Trắc nghiệm" },
              { value: "true_false", label: "Đúng / Sai" },
              { value: "short_answer", label: "Trả lời ngắn" },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                className={`gen-type-tab ${form.question_type === t.value ? "gen-type-tab--active" : ""}`}
                onClick={() => setForm(f => ({ ...f, question_type: t.value as GenerateQuestionsRequest["question_type"] }))}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bloom level */}
        <div className="gen-form-group">
          <label className="gen-label">Phân loại Bloom</label>
          <select
            className="gen-select"
            value={form.bloom_level || ""}
            onChange={(e) => setForm(f => ({ ...f, bloom_level: e.target.value || null }))}
          >
            {BLOOM_LEVELS.map((b) => (
              <option key={b.value} value={b.value}>{b.label}</option>
            ))}
          </select>
        </div>

        {/* Ngôn ngữ */}
        <div className="gen-form-group">
          <label className="gen-label">Ngôn ngữ</label>
          <div className="gen-count-tabs">
            <button
              type="button"
              className={`gen-count-tab ${form.language === "vi" ? "gen-count-tab--active" : ""}`}
              onClick={() => setForm(f => ({ ...f, language: "vi" }))}
            >
              🇻🇳 Tiếng Việt
            </button>
            <button
              type="button"
              className={`gen-count-tab ${form.language === "en" ? "gen-count-tab--active" : ""}`}
              onClick={() => setForm(f => ({ ...f, language: "en" }))}
            >
              🇬🇧 English
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="auth-alert-error" style={{ marginTop: 12 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {error}
        </div>
      )}
      {success && (
        <div className="upload-success" style={{ marginTop: 12 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          {success}
        </div>
      )}

      <button
        type="button"
        id="btn-generate-questions"
        className="gen-btn"
        onClick={handleGenerate}
        disabled={loading || !hasTranscript}
      >
        {loading ? (
          <><span className="form-spinner" style={{ width: 14, height: 14 }} /> Đang sinh câu hỏi... (có thể mất 15–30 giây)</>
        ) : (
          <>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
            </svg>
            Sinh {form.count} câu hỏi
          </>
        )}
      </button>

      {/* Bloom legend */}
      <div className="gen-bloom-legend">
        {Object.entries(BLOOM_COLORS).map(([level, color]) => (
          <span key={level} className="gen-bloom-chip" style={{ background: color + "22", color }}>
            {level}
          </span>
        ))}
      </div>
    </div>
  );
}

export { BLOOM_COLORS };
