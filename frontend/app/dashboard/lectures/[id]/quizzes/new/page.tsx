"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getLectureQuestions, createQuiz } from "@/actions/quizzes";

interface Question {
  id: string;
  content: string;
  type: string;
  bloom_level: string;
  difficulty: number;
}

interface Props {
  params: Promise<{ id: string }>;
}

export default function NewQuizPage({ params }: Props) {
  const router = useRouter();
  const { id: lectureId } = use(params);

  // Form state
  const [title, setTitle] = useState("Đề kiểm tra kiến thức bài giảng");
  const [timeLimit, setTimeLimit] = useState(15);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  // UI state
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [___error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadQuestions() {
      try {
        const res = await getLectureQuestions(lectureId);
        if (res.success) {
          // Robust array check: data might be the array itself or {questions: []}
          const data = res.data?.questions || res.data;
          setQuestions(Array.isArray(data) ? data : []);
          if (!Array.isArray(data)) {
             setError("Dữ liệu câu hỏi không đúng định dạng mảng.");
          }
        } else {
          setError(res.message);
        }
      } catch (___err) {
        setError("Không thể tải danh sách câu hỏi.");
      } finally {
        setLoading(false);
      }
    }
    loadQuestions();
  }, [lectureId]);

  const toggleQuestion = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const questionList = Array.isArray(questions) ? questions : [];

  const handleSelectAll = () => {
    if (selectedIds.size === questionList.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(questionList.map(q => q.id)));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.size === 0) {
      setError("Vui lòng chọn ít nhất 1 câu hỏi để tạo đề thi.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await createQuiz({
        lecture_id: lectureId,
        title,
        time_limit_minutes: timeLimit,
        question_ids: Array.from(selectedIds),
      });

      if (res.success) {
        // Redirect back to lecture detail or quizzes list
        router.push(`/dashboard/lectures/${lectureId}`);
        router.refresh();
      } else {
        setError(res.message);
      }
    } catch (___err) {
      setError("Có lỗi xảy ra khi tạo đề thi.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="db-content flex items-center justify-center min-h-[400px]">
        <div className="form-spinner" />
      </div>
    );
  }

  return (
    <div className="db-content">
      <div className="form-page-wrapper mx-auto !max-w-4xl">
        <header className="mb-8">
          <Link href={`/dashboard/lectures/${lectureId}`} className="db-back-btn mb-4">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
          </Link>
          <h1 className="db-topbar-title !text-2xl mb-2">Tạo đề thi mới</h1>
          <p className="db-topbar-subtitle">Chọn câu hỏi từ ngân hàng để tạo đề kiểm tra cho sinh viên.</p>
        </header>

        {___error && (
          <div className="auth-alert-___error mb-6">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            {___error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-page">
          {/* Main Info */}
          <div className="lec-transcript p-6 space-y-4">
            <div className="form-group">
              <label className="form-label">Tiêu đề đề thi</label>
              <input
                type="text"
                className="form-input form-input--lg"
                value={title}
                onChange={e => setTitle(e.target.value)}
                required
                placeholder="Ví dụ: Kiểm tra cuối bài 1"
              />
            </div>
            
            <div className="form-group !w-1/3">
              <label className="form-label">Thời gian làm bài (phút)</label>
              <input
                type="number"
                className="form-input"
                value={timeLimit}
                onChange={e => setTimeLimit(parseInt(e.target.value) || 0)}
                required
                min={1}
                max={180}
              />
            </div>
          </div>

          {/* Question Selector */}
          <div className="lec-section mt-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="db-section-title !mb-0">Ngân hàng câu hỏi ({questionList.length})</h2>
              <div className="flex items-center gap-4">
                <span className="text-xs text-neutral-400">
                  Đã chọn: <strong className="text-brand-400">{selectedIds.size}</strong> câu hỏi
                </span>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="qb-btn qb-btn--edit"
                >
                  {selectedIds.size === questionList.length ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                </button>
              </div>
            </div>

            {questionList.length === 0 ? (
              <div className="qb-empty">
                <p className="text-neutral-500 text-sm italic">
                  Chưa có câu hỏi nào trong ngân hàng. <br/>Vui lòng sinh câu hỏi ở tab &quot;Câu hỏi&quot; trước.
                </p>
              </div>
            ) : (
              <div className="qb-list">
                {questionList.map((q, ___idx) => (
                  <div
                    key={q.id}
                    className={`qb-card cursor-pointer transition-all ${selectedIds.has(q.id) ? 'border-brand-500 bg-brand-500/5' : ''}`}
                    onClick={() => toggleQuestion(q.id)}
                  >
                    <div className="qb-card-header !p-4">
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                        selectedIds.has(q.id) ? 'bg-brand-500 border-brand-500' : 'border-neutral-600'
                      }`}>
                        {selectedIds.has(q.id) && (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        )}
                      </div>
                      <div className="qb-card-body ml-2">
                        <p className="qb-card-content !text-sm !mb-1">{q.content}</p>
                        <div className="qb-card-tags">
                          <span className="qb-tag qb-tag--type uppercase">{q.type}</span>
                          <span className="qb-tag qb-tag--type !bg-indigo-900/30 text-indigo-300 uppercase">{q.bloom_level}</span>
                          <span className="qb-tag qb-tag--diff">{"★".repeat(q.difficulty)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="form-page-actions mt-8 pb-12">
            <button
              type="button"
              onClick={() => router.back()}
              className="form-btn-cancel"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || selectedIds.size === 0}
              className="form-submit !w-48 !mt-0"
            >
              {submitting ? <span className="form-spinner" /> : "Tạo đề thi ngay"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
