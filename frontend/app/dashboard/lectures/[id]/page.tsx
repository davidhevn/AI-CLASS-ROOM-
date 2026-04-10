"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import UploadZone from "@/components/lecture/UploadZone";
import GenerateQuestionsPanel from "@/components/lecture/GenerateQuestionsPanel";
import QuestionBankTable from "@/components/lecture/QuestionBankTable";
import ChatWidget from "@/components/chat/ChatWidget";
import VideoStudio from "@/components/lecture/VideoStudio";
import { createClient } from "@/lib/supabase/client";

interface Lecture {
  id: string;
  title: string;
  description?: string;
  transcript?: string;
  pdf_url?: string;
  video_url?: string;
  embedding_status: string;
  created_at: string;
  teacher_id: string;
  profiles?: { full_name: string };
}

interface UploadResult {
  file_type: string;
  page_count: number;
  word_count: number;
  char_count: number;
  preview: string;
  pdf_url: string | null;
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
  created_at?: string;
}

interface Quiz {
  id: string;
  title: string;
  total_questions: number;
  time_limit_minutes: number;
  is_published: boolean;
  created_at: string;
}

type Tab = "overview" | "questions" | "quiz" | "video";

export default function LectureDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [lecture, setLecture]     = useState<Lecture | null>(null);
  const [loading, setLoading]     = useState(true);
  const [isOwner, setIsOwner]     = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [uploadError, setUploadError]   = useState<string | null>(null);
  const [embedding, setEmbedding] = useState(false);
  const [embedMsg, setEmbedMsg]   = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // Phase 6 state
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);

  // Phase 8 quiz state
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizzesLoading, setQuizzesLoading] = useState(false);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  const getToken = useCallback(async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || "";
  }, []);

  // Load lecture data
  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      const { data: profile } = await supabase
        .from("profiles").select("role").eq("id", user.id).single();
      // role used for isOwner
      const isTeacher = profile?.role === "teacher";

      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/lectures/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) { router.push("/dashboard/lectures"); return; }
      const data = await res.json();
      setLecture(data.data);
      setIsOwner(isTeacher && data.data?.teacher_id === user.id);
      setLoading(false);
    }
    load();
  }, [id, apiUrl, getToken, router]);

  // Load questions when tab activates
  const loadQuizzes = useCallback(async () => {
    setQuizzesLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/quizzes/lecture/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setQuizzes(data.data || []);
    } catch {
      //
    } finally {
      setQuizzesLoading(false);
    }
  }, [id, apiUrl, getToken]);

  const loadQuestions = useCallback(async () => {
    setQuestionsLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/lectures/${id}/questions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setQuestions(data.data || []);
    } catch {
      //
    } finally {
      setQuestionsLoading(false);
    }
  }, [id, apiUrl, getToken]);

  useEffect(() => {
    if (activeTab !== "questions" && activeTab !== "quiz") return;
    loadQuestions();
    if (activeTab === "quiz") loadQuizzes();
  }, [activeTab, loadQuestions, loadQuizzes]);

  async function handleEmbed() {
    setEmbedding(true);
    setEmbedMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/lectures/${id}/embed`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setEmbedMsg(data.message || "Đã bắt đầu tạo embeddings!");
      // Refresh lecture data
      setTimeout(async () => {
        const token2 = await getToken();
        const res2 = await fetch(`${apiUrl}/api/lectures/${id}`, {
          headers: { Authorization: `Bearer ${token2}` },
        });
        const d = await res2.json();
        setLecture(d.data);
      }, 2000);
    } catch {
      setEmbedMsg("Lỗi khi tạo embeddings");
    } finally {
      setEmbedding(false);
    }
  }

  async function handleDelete() {
    const token = await getToken();
    await fetch(`${apiUrl}/api/lectures/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    router.push("/dashboard/lectures");
  }

  function handleUploadSuccess(result: UploadResult) {
    setUploadResult(result);
    setUploadError(null);
    setLecture(prev => prev ? { ...prev, transcript: result.preview, embedding_status: "pending" } : prev);
  }

  function handleQuestionsGenerated(newQuestions: Question[]) {
    setQuestions(prev => [...newQuestions, ...prev]);
  }

  function handleQuestionDelete(qid: string) {
    setQuestions(prev => prev.filter(q => q.id !== qid));
  }

  function handleQuestionUpdate(qid: string, data: Partial<Question>) {
    setQuestions(prev => prev.map(q => q.id === qid ? { ...q, ...data } : q));
  }

  async function handleCopyQuizLink(quizId: string) {
    try {
      const url = `${window.location.origin}/dashboard/lectures/${id}/quizzes/${quizId}/take`;
      await navigator.clipboard.writeText(url);
      alert("Đã sao chép link làm bài cho sinh viên.");
    } catch {
      alert("Không thể sao chép link. Vui lòng thử lại.");
    }
  }

  if (loading) {
    return (
      <div className="db-main" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
        <div className="upload-spinner" />
      </div>
    );
  }

  if (!lecture) return null;

  const statusLabel: Record<string, string> = {
    pending: "Chờ xử lý", processing: "Đang xử lý", done: "Hoàn thành", failed: "Lỗi"
  };

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    {
      key: "overview",
      label: "Tổng quan",
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
    },
    {
      key: "questions",
      label: `Câu hỏi${questions.length > 0 ? ` (${questions.length})` : ""}`,
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
    },
    {
      key: "quiz",
      label: "Quiz",
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>,
    },
    {
      key: "video",
      label: "Video Bài Giảng",
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>,
    },
  ];

  return (
    <div className="db-main">
      {/* Topbar */}
      <div className="db-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link href="/dashboard/lectures" className="db-back-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </Link>
          <div>
            <p className="db-topbar-title">{lecture.title}</p>
            <p className="db-topbar-subtitle">
              {lecture.profiles?.full_name} · {new Date(lecture.created_at).toLocaleDateString("vi-VN")}
            </p>
          </div>
        </div>
        <span className={`lec-status lec-status--${lecture.embedding_status}`}>
          {statusLabel[lecture.embedding_status] || lecture.embedding_status}
        </span>
      </div>

      {/* Tab navigation */}
      <div className="lec-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`lec-tab ${activeTab === tab.key ? "lec-tab--active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
            id={`tab-${tab.key}`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="db-content">

        {/* ========== TAB: OVERVIEW ========== */}
        {activeTab === "overview" && (
          <div className="lec-detail-grid">
            {/* Left — main content */}
            <div className="lec-detail-main">
              {lecture.description && (
                <div className="lec-section">
                  <p className="db-section-title">Mô tả</p>
                  <p className="lec-desc-text">{lecture.description}</p>
                </div>
              )}

              {/* Upload zone — teacher owner only */}
              {isOwner && (
                <div className="lec-section">
                  <p className="db-section-title">Upload tài liệu</p>
                  <UploadZone
                    lectureId={id}
                    onSuccess={handleUploadSuccess}
                    onError={(msg) => setUploadError(msg)}
                  />
                  {uploadError && (
                    <div className="auth-alert-error" style={{ marginTop: 12 }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="12"/>
                        <line x1="12" y1="16" x2="12.01" y2="16"/>
                      </svg>
                      {uploadError}
                    </div>
                  )}
                  {uploadResult && (
                    <div className="upload-success" id="upload-success">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      Upload thành công · {uploadResult.page_count} trang · {uploadResult.word_count.toLocaleString()} từ · {uploadResult.file_type.toUpperCase()}
                    </div>
                  )}
                </div>
              )}

              {/* Transcript preview */}
              {lecture.transcript && (
                <div className="lec-section">
                  <p className="db-section-title">Nội dung trích xuất</p>
                  <div className="lec-transcript">
                    <pre className="lec-transcript-text">
                      {lecture.transcript.substring(0, 1500)}
                      {lecture.transcript.length > 1500 && "\n\n... [còn tiếp]"}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            {/* Right — sidebar actions */}
            <div className="lec-detail-sidebar">
              {/* Embedding card */}
              {isOwner && (
                <div className="lec-side-card">
                  <p className="lec-side-card-title">Vector Embeddings</p>
                  <div className="lec-embed-status">
                    <div className={`lec-embed-dot lec-embed-dot--${lecture.embedding_status}`} />
                    <span>{statusLabel[lecture.embedding_status]}</span>
                  </div>
                  {lecture.transcript && lecture.embedding_status !== "processing" && (
                    <button
                      className="lec-btn-embed"
                      id="btn-embed"
                      onClick={handleEmbed}
                      disabled={embedding}
                    >
                      {embedding
                        ? <><span className="form-spinner" style={{width:14, height:14}} /> Đang xử lý...</>
                        : <>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                            </svg>
                            {lecture.embedding_status === "done" ? "Re-embed" : "Tạo Embeddings"}
                          </>
                      }
                    </button>
                  )}
                  {embedMsg && <p className="lec-embed-msg">{embedMsg}</p>}
                  <p className="lec-side-hint">
                    Cần có embeddings để sử dụng RAG Chatbot (Phase 7)
                  </p>
                </div>
              )}

              {/* Quick stats card */}
              {questions.length > 0 && (
                <div className="lec-side-card">
                  <p className="lec-side-card-title">Ngân hàng câu hỏi</p>
                  <div className="lec-quick-stats">
                    <div className="lec-quick-stat">
                      <span className="lec-quick-stat-num">{questions.length}</span>
                      <span className="lec-quick-stat-label">câu hỏi</span>
                    </div>
                    <div className="lec-quick-stat">
                      <span className="lec-quick-stat-num">{questions.filter(q => q.type === "mcq").length}</span>
                      <span className="lec-quick-stat-label">trắc nghiệm</span>
                    </div>
                  </div>
                  <button className="lec-btn-embed" onClick={() => setActiveTab("questions")} style={{ marginTop: 8 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                    Xem câu hỏi
                  </button>
                </div>
              )}

              {/* PDF link */}
              {lecture.pdf_url && (
                <div className="lec-side-card">
                  <p className="lec-side-card-title">Tài liệu gốc</p>
                  <a href={lecture.pdf_url} target="_blank" rel="noopener noreferrer" className="lec-btn-download" id="btn-download">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                    Tải xuống
                  </a>
                </div>
              )}

              {/* Delete — teacher owner only */}
              {isOwner && (
                <div className="lec-side-card lec-side-card--danger">
                  <p className="lec-side-card-title">Vùng nguy hiểm</p>
                  {!deleteConfirm ? (
                    <button
                      className="lec-btn-delete"
                      id="btn-delete"
                      onClick={() => setDeleteConfirm(true)}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                        <path d="M10 11v6M14 11v6"/>
                        <path d="M9 6V4h6v2"/>
                      </svg>
                      Xóa bài giảng
                    </button>
                  ) : (
                    <div className="lec-delete-confirm">
                      <p style={{ fontSize: "0.8rem", color: "var(--neutral-400)", marginBottom: 10 }}>
                        Xác nhận xóa? Hành động này không thể hoàn tác.
                      </p>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button className="lec-btn-delete" id="btn-confirm-delete" onClick={handleDelete}>
                          Xóa
                        </button>
                        <button className="form-btn-cancel" style={{padding:"7px 14px", fontSize:"0.8rem"}} onClick={() => setDeleteConfirm(false)}>
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========== TAB: QUESTIONS ========== */}
        {activeTab === "questions" && (
          <div className="lec-questions-tab">
            {/* Generate panel (teacher only) */}
            {isOwner && (
              <GenerateQuestionsPanel
                lectureId={id}
                hasTranscript={!!lecture.transcript}
                onGenerated={handleQuestionsGenerated}
              />
            )}

            {/* Question bank */}
            <div className="lec-section" style={{ marginTop: 24 }}>
              <p className="db-section-title" style={{ marginBottom: 12 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign: "middle", marginRight: 6}}>
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                </svg>
                Ngân hàng câu hỏi
              </p>
              {questionsLoading ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "40px 0" }}>
                  <div className="upload-spinner" />
                </div>
              ) : (
                <QuestionBankTable
                  questions={questions}
                  onDelete={handleQuestionDelete}
                  onUpdate={handleQuestionUpdate}
                />
              )}
            </div>
          </div>
        )}

        {/* ========== TAB: QUIZ ========== */}
        {activeTab === "quiz" && (
          <div className="lec-quiz-tab">
            {/* Header with Create button */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <div>
                <p className="db-section-title" style={{ marginBottom: 4 }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign: "middle", marginRight: 6}}>
                    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                    <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
                  </svg>
                  Quản lý đề thi
                </p>
                <p style={{ color: "var(--neutral-500)", fontSize: "0.75rem" }}>
                  Tạo đề thi từ ngân hàng câu hỏi AI đã sinh. Sinh viên có thể vào làm bài và được chấm điểm tự động.
                </p>
              </div>
              {isOwner && questions.length > 0 && (
                <Link
                  href={`/dashboard/lectures/${id}/quizzes/new`}
                  className="l-btn-primary !py-2 !px-4"
                  style={{ flexShrink: 0 }}
                  id="btn-create-quiz"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                  Tạo đề thi mới
                </Link>
              )}
            </div>

            {/* Quiz list */}
            {quizzesLoading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "40px 0" }}>
                <div className="upload-spinner" />
              </div>
            ) : quizzes.length === 0 ? (
              <div className="qb-empty" style={{ paddingTop: 40, paddingBottom: 40 }}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.2, marginBottom: 12 }}>
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                  <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
                </svg>
                <p style={{ color: "var(--neutral-400)", fontSize: "0.9rem", marginBottom: 4 }}>
                  Chưa có đề thi nào
                </p>
                <p style={{ color: "var(--neutral-500)", fontSize: "0.75rem", marginBottom: 16 }}>
                  {questions.length === 0
                    ? 'Hãy sinh câu hỏi ở tab "Câu hỏi" trước, sau đó quay lại đây để tạo đề thi.'
                    : "Bấm nút bên dưới để tạo đề thi đầu tiên từ ngân hàng câu hỏi."}
                </p>
                {isOwner && questions.length > 0 && (
                  <Link href={`/dashboard/lectures/${id}/quizzes/new`} className="l-btn-primary">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                    </svg>
                    Tạo đề thi đầu tiên
                  </Link>
                )}
              </div>
            ) : (
              <div className="qb-list">
                {quizzes.map((quiz: Quiz) => (
                  <div key={quiz.id} className="qb-card" style={{ cursor: "default" }}>
                    <div className="qb-card-header" style={{ padding: "16px 20px" }}>
                      <div className="qb-card-body" style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                          <div style={{
                            width: 36, height: 36, borderRadius: 10,
                            background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.25)",
                            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                          }}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#818cf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                              <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
                            </svg>
                          </div>
                          <div>
                            <p style={{ color: "#fff", fontWeight: 600, fontSize: "0.95rem", marginBottom: 2 }}>{quiz.title}</p>
                            <p style={{ color: "var(--neutral-500)", fontSize: "0.7rem" }}>
                              Tạo lúc {new Date(quiz.created_at).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                        </div>
                        <div className="qb-card-tags" style={{ marginBottom: 12 }}>
                          <span className="qb-tag qb-tag--type">
                            {quiz.total_questions} câu hỏi
                          </span>
                          <span className="qb-tag qb-tag--type" style={{ background: "rgba(16,185,129,0.1)", color: "#6ee7b7" }}>
                            ⏱ {quiz.time_limit_minutes} phút
                          </span>
                          <span className="qb-tag qb-tag--type" style={{ background: quiz.is_published ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)", color: quiz.is_published ? "#6ee7b7" : "#fca5a5" }}>
                            {quiz.is_published ? "Đã xuất bản" : "Nháp"}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <Link
                            href={`/dashboard/lectures/${id}/quizzes/${quiz.id}/take`}
                            className="l-btn-primary !py-1.5 !px-4"
                            style={{ fontSize: "0.75rem", borderRadius: "8px" }}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="5 3 19 12 5 21 5 3"/>
                            </svg>
                            Bắt đầu làm bài
                          </Link>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleCopyQuizLink(quiz.id)}
                              className="l-btn-secondary"
                              style={{ fontSize: "0.75rem", borderRadius: "8px", padding: "6px 14px" }}
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                              </svg>
                              Copy link cho sinh viên
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========== TAB: VIDEO ========== */}
        {activeTab === "video" && (
          <div className="lec-video-tab">
            <VideoStudio lectureId={id} initialVideoUrl={lecture.video_url} />
          </div>
        )}

      </div>

      {/* ========== CHAT WIDGET (floating, all tabs) ========== */}
      <ChatWidget
        lectureId={id}
        lectureTitle={lecture.title}
        embeddingStatus={lecture.embedding_status}
      />

    </div>
  );
}
