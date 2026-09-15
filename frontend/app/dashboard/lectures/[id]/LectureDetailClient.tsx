"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import UploadZone from "@/components/lecture/UploadZone";
import GenerateQuestionsPanel from "@/components/lecture/GenerateQuestionsPanel";
import QuestionBankTable from "@/components/lecture/QuestionBankTable";
import ChatWidget from "@/components/chat/ChatWidget";
import VideoStudio from "@/components/lecture/VideoStudio";
import { apiUrl } from "@/lib/api";
import {
  ensureBrowserAccessToken,
  readAccessTokenSubject,
} from "@/lib/auth/browser-token";

interface Lecture {
  id: string;
  title: string;
  description?: string;
  transcript?: string;
  summary?: string | null;
  pdf_url?: string;
  video_url?: string;
  is_published: boolean;
  embedding_status: string;
  process_error?: string | null;
  process_progress?: number;
  created_at: string;
  teacher_id: string;
  profiles?: { full_name: string };
}

interface UploadResult {
  status?: string;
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

interface LectureDetailClientProps {
  initialLecture: Lecture;
  userId: string;
  userRole: string;
}

export default function LectureDetailClient({
  initialLecture,
  userId,
  userRole,
}: LectureDetailClientProps) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [lecture, setLecture]     = useState<Lecture | null>(initialLecture);
  const [loading, setLoading]     = useState(false);
  const [isOwner, setIsOwner]     = useState(initialLecture.teacher_id === userId);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [uploadError, setUploadError]   = useState<string | null>(null);
  const [embedding, setEmbedding] = useState(false);
  const [embedMsg, setEmbedMsg]   = useState<string | null>(null);
  const [reprocessing, setReprocessing] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [studentEmail, setStudentEmail] = useState("");
  const [accessMessage, setAccessMessage] = useState<string | null>(null);
  const [accessSaving, setAccessSaving] = useState(false);

  // Phase 6 state
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  // Phase 8 quiz state
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizzesLoading, setQuizzesLoading] = useState(false);

  // Phase 8 analytics state
  const [analyticsQuizId, setAnalyticsQuizId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<{
    total_submissions: number;
    avg_score: number;
    pass_rate: number;
    score_distribution: { label: string; count: number }[];
    students: { student_id: string; full_name: string; score: number; total_correct: number; total_questions: number; completed_at: string }[];
    most_missed: { question_id: string; content: string; type: string; wrong_rate: number; wrong_count: number; total_attempts: number }[];
  } | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const getToken = useCallback(async () => {
    const token = await ensureBrowserAccessToken();
    if (!token) {
      router.push("/login?error=session_expired");
      return "";
    }
    return token;
  }, [router]);

  useEffect(() => {
    setLecture(initialLecture);
    setIsOwner(initialLecture.teacher_id === userId);
  }, [initialLecture, userId]);

  useEffect(() => {
    const manage = isOwner || userRole === "admin";
    if (!manage && activeTab === "questions") {
      setActiveTab("overview");
      return;
    }
    if (!manage && activeTab === "video" && !lecture?.video_url) {
      setActiveTab("overview");
    }
  }, [activeTab, isOwner, userRole, lecture?.video_url]);

  useEffect(() => {
    async function refreshLecture() {
      const token = await ensureBrowserAccessToken();
      if (!token) return;
      const res = await fetch(apiUrl(`/api/lectures/${id}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.data) {
        setLecture(data.data);
        const subject = readAccessTokenSubject(token) || userId;
        setIsOwner(data.data.teacher_id === subject);
      }
    }
    void refreshLecture();
  }, [id, userId]);

  // Load questions when tab activates
  useEffect(() => {
    if (activeTab === "questions") {
      loadQuestions();
    } else if (activeTab === "quiz") {
      if (isOwner || userRole === "admin" || userRole === "teacher") {
        loadQuestions();
      }
      loadQuizzes();
    }
    // The loaders depend on the current tab transition and fetch fresh tokens internally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isOwner, userRole]);

  async function loadQuizzes() {
    setQuizzesLoading(true);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(apiUrl(`/api/quizzes/?lecture_id=${id}`), {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(25000),
        redirect: "manual",
      });
      if (res.status >= 300 && res.status < 400) {
        throw new Error("API redirect không hợp lệ (kiểm tra HTTPS)");
      }
      const data = await res.json().catch(() => null);
      if (data?.success) {
        setQuizzes(data.data || []);
      }
    } catch { /* silent */ }
    finally {
      setQuizzesLoading(false);
    }
  }

  async function loadQuestions() {
    setQuestionsLoading(true);
    setQuestionsError(null);
    try {
      const token = await getToken();
      if (!token) {
        setQuestionsError("Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.");
        return;
      }
      const res = await fetch(apiUrl(`/api/questions/?lecture_id=${id}`), {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(25000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.detail || data?.message || `Không tải được câu hỏi (${res.status})`);
      }
      setQuestions(data.data?.questions || []);
    } catch (error) {
      setQuestionsError(error instanceof Error ? error.message : "Không tải được câu hỏi");
    } finally {
      setQuestionsLoading(false);
    }
  }

  async function loadAnalytics(quizId: string) {
    setAnalyticsLoading(true);
    setAnalyticsQuizId(quizId);
    try {
      const token = await getToken();
      const res = await fetch(apiUrl(`/api/quizzes/${quizId}/analytics`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setAnalytics(data.data);
      }
    } catch { /* silent */ }
    setAnalyticsLoading(false);
  }

  const refreshLecture = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await fetch(apiUrl(`/api/lectures/${id}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d?.data) setLecture(d.data);
    } catch {
      /* silent */
    }
  }, [getToken, id]);

  // Poll while document pipeline is running
  useEffect(() => {
    const status = lecture?.embedding_status;
    if (status !== "queued" && status !== "processing") return;
    const timer = setInterval(() => {
      void refreshLecture();
    }, 2500);
    return () => clearInterval(timer);
  }, [lecture?.embedding_status, refreshLecture]);

  async function handleEmbed() {
    setEmbedding(true);
    setEmbedMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(apiUrl(`/api/lectures/${id}/embed`), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setEmbedMsg(data.message || "Đã bắt đầu tạo embeddings!");
      setLecture((prev) =>
        prev ? { ...prev, embedding_status: "processing", process_progress: prev.process_progress || 0 } : prev
      );
      setTimeout(() => {
        void refreshLecture();
      }, 2000);
    } catch {
      setEmbedMsg("Lỗi khi tạo embeddings");
    } finally {
      setEmbedding(false);
    }
  }

  async function handleReprocess() {
    setReprocessing(true);
    setEmbedMsg(null);
    setUploadError(null);
    try {
      const token = await getToken();
      const res = await fetch(apiUrl(`/api/lectures/${id}/reprocess`), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.detail || data.message || "Không thể xử lý lại");
      }
      setEmbedMsg(data.message || "Đã xếp hàng xử lý lại");
      setLecture((prev) =>
        prev
          ? {
              ...prev,
              embedding_status: "queued",
              process_error: null,
              process_progress: 0,
            }
          : prev
      );
    } catch (error) {
      setEmbedMsg(error instanceof Error ? error.message : "Không thể xử lý lại");
    } finally {
      setReprocessing(false);
    }
  }

  async function handleDelete() {
    const token = await getToken();
    await fetch(apiUrl(`/api/lectures/${id}`), {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    router.push("/dashboard/lectures");
  }

  async function handlePublish(published: boolean) {
    setAccessSaving(true);
    setAccessMessage(null);
    try {
      const token = await getToken();
      const response = await fetch(
        apiUrl(`/api/lectures/${id}/publish?published=${published}`),
        { method: "PUT", headers: { Authorization: `Bearer ${token}` } },
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || "Không thể cập nhật");
      setLecture((current) => current ? { ...current, is_published: published } : current);
      setAccessMessage(payload.message);
    } catch (error) {
      setAccessMessage(error instanceof Error ? error.message : "Không thể cập nhật");
    } finally {
      setAccessSaving(false);
    }
  }

  async function handleEnroll() {
    if (!studentEmail.trim()) return;
    setAccessSaving(true);
    setAccessMessage(null);
    try {
      const token = await getToken();
      const response = await fetch(
        apiUrl(`/api/lectures/${id}/enroll?email=${encodeURIComponent(studentEmail.trim())}`),
        { method: "POST", headers: { Authorization: `Bearer ${token}` } },
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || "Không thể ghi danh");
      setStudentEmail("");
      setAccessMessage(payload.message);
    } catch (error) {
      setAccessMessage(error instanceof Error ? error.message : "Không thể ghi danh");
    } finally {
      setAccessSaving(false);
    }
  }

  function handleUploadSuccess(result: UploadResult) {
    setUploadResult(result);
    setUploadError(null);
    setLecture((prev) =>
      prev
        ? {
            ...prev,
            transcript: undefined,
            summary: null,
            embedding_status: result.status || "queued",
            process_error: null,
            process_progress: 0,
            pdf_url: result.pdf_url || prev.pdf_url,
          }
        : prev
    );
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
      if (!lecture?.is_published) {
        alert(
          "Đã sao chép link.\n\nLưu ý: bài giảng đang ở chế độ riêng tư. " +
            "Hãy bấm \"Công bố bài giảng\" trước, rồi gửi link cho sinh viên " +
            "(sinh viên phải đăng nhập bằng tài khoản sinh viên)."
        );
        return;
      }
      alert(
        "Đã sao chép link làm bài.\n\nSinh viên mở link → đăng nhập tài khoản sinh viên → vào làm bài."
      );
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

  const canManage = isOwner || userRole === "admin";

  const statusLabel: Record<string, string> = {
    pending: "Chờ xử lý",
    queued: "Đã xếp hàng",
    processing: "Đang xử lý",
    done: "Sẵn sàng",
    failed: "Lỗi",
  };
  const isPipelineRunning =
    lecture.embedding_status === "queued" || lecture.embedding_status === "processing";

  const allTabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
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
  // Students: no question bank, no video studio (only watch when a video already exists).
  const tabs = allTabs.filter((tab) => {
    if (tab.key === "questions") return canManage;
    if (tab.key === "video") return canManage || Boolean(lecture.video_url);
    return true;
  });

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
        {canManage ? (
          <span className={`lec-status lec-status--${lecture.embedding_status}`}>
            {statusLabel[lecture.embedding_status] || lecture.embedding_status}
          </span>
        ) : (
          <span className="lec-status lec-status--done">Đang học</span>
        )}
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

              {/* Upload zone — teacher/admin only */}
              {canManage && (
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
                      {uploadResult.status === "queued" || isPipelineRunning
                        ? `Upload thành công · đang xử lý tài liệu${uploadResult.file_type ? ` · ${uploadResult.file_type.toUpperCase()}` : ""}`
                        : `Upload thành công · ${uploadResult.page_count} trang · ${uploadResult.word_count.toLocaleString()} từ · ${uploadResult.file_type.toUpperCase()}`}
                    </div>
                  )}
                  {isPipelineRunning && (
                    <div className="lec-process-progress" style={{ marginTop: 12 }}>
                      <div className="lec-process-progress-bar">
                        <div
                          className="lec-process-progress-fill"
                          style={{ width: `${Math.max(4, lecture.process_progress || 0)}%` }}
                        />
                      </div>
                      <p style={{ fontSize: "0.78rem", color: "var(--neutral-500)", marginTop: 6 }}>
                        Tiến trình xử lý: {lecture.process_progress || 0}%
                      </p>
                    </div>
                  )}
                </div>
              )}

              {lecture.summary && (
                <div className="lec-section">
                  <p className="db-section-title">Tóm tắt bài giảng</p>
                  <div className="lec-transcript">
                    <pre className="lec-transcript-text" style={{ whiteSpace: "pre-wrap" }}>
                      {lecture.summary}
                    </pre>
                  </div>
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
              {canManage && (
                <div className="lec-side-card">
                  <p className="lec-side-card-title">Truy cập pilot</p>
                  <p style={{ fontSize: "0.78rem", color: "var(--neutral-500)", marginBottom: 10 }}>
                    {lecture.is_published ? "Bài giảng đang được công bố." : "Bài giảng đang ở chế độ riêng tư."}
                  </p>
                  <button
                    type="button"
                    className="l-btn-secondary"
                    disabled={accessSaving}
                    onClick={() => handlePublish(!lecture.is_published)}
                    style={{ width: "100%", marginBottom: 12 }}
                  >
                    {lecture.is_published ? "Ẩn bài giảng" : "Công bố bài giảng"}
                  </button>
                  <label className="form-label" htmlFor="student-email">Ghi danh sinh viên</label>
                  <input
                    id="student-email"
                    type="email"
                    className="form-input"
                    placeholder="student@ictu.edu.vn"
                    value={studentEmail}
                    onChange={(event) => setStudentEmail(event.target.value)}
                    disabled={accessSaving}
                  />
                  <button
                    type="button"
                    className="l-btn-primary"
                    disabled={accessSaving || !studentEmail.trim()}
                    onClick={handleEnroll}
                    style={{ width: "100%", marginTop: 8 }}
                  >
                    Ghi danh
                  </button>
                  {accessMessage && (
                    <p style={{ fontSize: "0.75rem", marginTop: 8 }}>{accessMessage}</p>
                  )}
                </div>
              )}

              {/* Embedding / pipeline card */}
              {canManage && (
                <div className="lec-side-card">
                  <p className="lec-side-card-title">Xử lý tài liệu & Embeddings</p>
                  <div className="lec-embed-status">
                    <div className={`lec-embed-dot lec-embed-dot--${lecture.embedding_status}`} />
                    <span>{statusLabel[lecture.embedding_status] || lecture.embedding_status}</span>
                  </div>
                  {isPipelineRunning && (
                    <p className="lec-side-hint" style={{ marginTop: 8 }}>
                      Đang chạy pipeline: trích xuất → tóm tắt → embeddings ({lecture.process_progress || 0}%)
                    </p>
                  )}
                  {lecture.process_error && (
                    <p className="lec-embed-msg" style={{ color: "var(--danger, #b91c1c)" }}>
                      {lecture.process_error}
                    </p>
                  )}
                  {(lecture.embedding_status === "failed" || lecture.embedding_status === "done") && (
                    <button
                      className="lec-btn-embed"
                      id="btn-reprocess"
                      onClick={handleReprocess}
                      disabled={reprocessing || isPipelineRunning}
                      style={{ marginTop: 8 }}
                    >
                      {reprocessing
                        ? <><span className="form-spinner" style={{width:14, height:14}} /> Đang xếp hàng...</>
                        : lecture.embedding_status === "failed" ? "Thử lại xử lý" : "Xử lý lại tài liệu"}
                    </button>
                  )}
                  {lecture.transcript && !isPipelineRunning && lecture.embedding_status !== "failed" && (
                    <button
                      className="lec-btn-embed"
                      id="btn-embed"
                      onClick={handleEmbed}
                      disabled={embedding}
                      style={{ marginTop: 8 }}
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
                    Sau khi upload, hệ thống tự xử lý. Chat RAG sẵn sàng khi trạng thái là Sẵn sàng.
                  </p>
                </div>
              )}

              {/* Quick stats card — teacher/admin only */}
              {canManage && questions.length > 0 && (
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

              {/* Delete — teacher/admin only */}
              {canManage && (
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
        {activeTab === "questions" && canManage && (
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
              ) : questionsError ? (
                <div className="auth-alert-error" style={{ marginTop: 8 }}>
                  <span>{questionsError}</span>
                  <button
                    type="button"
                    className="l-btn-secondary"
                    style={{ marginLeft: 12 }}
                    onClick={() => void loadQuestions()}
                  >
                    Thử lại
                  </button>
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
                  {canManage ? "Quản lý đề thi" : "Đề kiểm tra"}
                </p>
                <p style={{ color: "var(--neutral-500)", fontSize: "0.75rem" }}>
                  {canManage
                    ? "Tạo đề thi từ ngân hàng câu hỏi AI đã sinh. Sinh viên có thể vào làm bài và được chấm điểm tự động."
                    : "Chọn đề đã xuất bản để bắt đầu làm bài. Kết quả được chấm tự động."}
                </p>
              </div>
              {canManage && questions.length > 0 && (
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
                  {canManage
                    ? questions.length === 0
                      ? 'Hãy sinh câu hỏi ở tab "Câu hỏi" trước, sau đó quay lại đây để tạo đề thi.'
                      : "Bấm nút bên dưới để tạo đề thi đầu tiên từ ngân hàng câu hỏi."
                    : "Giảng viên chưa xuất bản đề thi cho bài giảng này."}
                </p>
                {canManage && questions.length > 0 && (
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
                          {userRole === "student" && (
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
                          )}
                          {canManage && (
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
                              Copy link
                            </button>
                          )}
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => loadAnalytics(quiz.id)}
                              className="l-btn-secondary"
                              style={{ fontSize: "0.75rem", borderRadius: "8px", padding: "6px 14px" }}
                              id={`btn-analytics-${quiz.id}`}
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="20" x2="18" y2="10"/>
                                <line x1="12" y1="20" x2="12" y2="4"/>
                                <line x1="6" y1="20" x2="6" y2="14"/>
                              </svg>
                              Analytics
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Analytics Dashboard — teacher/admin only */}
            {canManage && analyticsQuizId && (
              <div className="lec-section" style={{ marginTop: 24 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <p className="db-section-title" style={{ marginBottom: 0 }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign: "middle", marginRight: 6}}>
                      <line x1="18" y1="20" x2="18" y2="10"/>
                      <line x1="12" y1="20" x2="12" y2="4"/>
                      <line x1="6" y1="20" x2="6" y2="14"/>
                    </svg>
                    Phân tích kết quả
                  </p>
                  <div style={{ display: "flex", gap: 12 }}>
                    <button 
                      className="l-btn-primary" 
                      style={{ padding: "6px 12px", fontSize: "0.8rem", display: "flex", alignItems: "center", gap: 6 }}
                      onClick={async () => {
                        try {
                          const token = await ensureBrowserAccessToken();
                          const res = await fetch(apiUrl(`/api/quizzes/${analyticsQuizId}/export-moodle`), {
                            headers: { Authorization: `Bearer ${token}` }
                          });
                          if (!res.ok) throw new Error("Không thể xuất điểm");
                          const blob = await res.blob();
                          const url = window.URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `quiz_${analyticsQuizId}_moodle.csv`;
                          document.body.appendChild(a);
                          a.click();
                          window.URL.revokeObjectURL(url);
                          a.remove();
                        } catch (err) {
                          alert(err instanceof Error ? err.message : "Đã xảy ra lỗi");
                        }
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="7 10 12 15 17 10"/>
                        <line x1="12" y1="15" x2="12" y2="3"/>
                      </svg>
                      Xuất Moodle (CSV)
                    </button>
                    <button className="qb-btn qb-btn--cancel" onClick={() => { setAnalyticsQuizId(null); setAnalytics(null); }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                      Đóng
                    </button>
                  </div>
                </div>

                {analyticsLoading ? (
                  <div style={{ display: "flex", justifyContent: "center", padding: "40px 0" }}>
                    <div className="upload-spinner" />
                  </div>
                ) : analytics ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                    {/* Summary cards */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                      <div className="lec-side-card" style={{ alignItems: "center", padding: "16px" }}>
                        <span style={{ fontSize: "1.4rem", fontWeight: 800, color: "white" }}>{analytics.total_submissions}</span>
                        <span style={{ fontSize: "0.72rem", color: "var(--neutral-500)" }}>Lượt nộp bài</span>
                      </div>
                      <div className="lec-side-card" style={{ alignItems: "center", padding: "16px" }}>
                        <span style={{ fontSize: "1.4rem", fontWeight: 800, color: analytics.avg_score >= 50 ? "#34d399" : "#f87171" }}>{analytics.avg_score}%</span>
                        <span style={{ fontSize: "0.72rem", color: "var(--neutral-500)" }}>Điểm TB</span>
                      </div>
                      <div className="lec-side-card" style={{ alignItems: "center", padding: "16px" }}>
                        <span style={{ fontSize: "1.4rem", fontWeight: 800, color: analytics.pass_rate >= 50 ? "#34d399" : "#fbbf24" }}>{analytics.pass_rate}%</span>
                        <span style={{ fontSize: "0.72rem", color: "var(--neutral-500)" }}>Tỉ lệ đạt</span>
                      </div>
                    </div>

                    {/* Score distribution bar chart */}
                    {analytics.score_distribution.length > 0 && (
                      <div className="lec-side-card">
                        <p className="lec-side-card-title">Phân bố điểm</p>
                        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 100, paddingTop: 10 }}>
                          {analytics.score_distribution.map((b, i) => {
                            const maxCount = Math.max(...analytics.score_distribution.map(x => x.count), 1);
                            const height = maxCount > 0 ? (b.count / maxCount) * 80 : 0;
                            const colors = ["#ef4444", "#f59e0b", "#fbbf24", "#10b981", "#34d399"];
                            return (
                              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                                <span style={{ fontSize: "0.65rem", color: "var(--neutral-400)", fontWeight: 600 }}>{b.count}</span>
                                <div style={{
                                  width: "100%", height: Math.max(height, 4), borderRadius: 4,
                                  background: colors[i], opacity: b.count === 0 ? 0.2 : 0.8,
                                  transition: "height 0.3s ease",
                                }} />
                                <span style={{ fontSize: "0.6rem", color: "var(--neutral-500)" }}>{b.label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Per-student table */}
                    {analytics.students.length > 0 && (
                      <div className="lec-side-card" style={{ overflow: "auto" }}>
                        <p className="lec-side-card-title">Bảng điểm sinh viên</p>
                        <table style={{ width: "100%", fontSize: "0.78rem", borderCollapse: "collapse" }}>
                          <thead>
                            <tr style={{ borderBottom: "1px solid var(--border)" }}>
                              <th style={{ padding: "8px 6px", textAlign: "left", color: "var(--neutral-500)", fontWeight: 600 }}>#</th>
                              <th style={{ padding: "8px 6px", textAlign: "left", color: "var(--neutral-500)", fontWeight: 600 }}>Họ tên</th>
                              <th style={{ padding: "8px 6px", textAlign: "center", color: "var(--neutral-500)", fontWeight: 600 }}>Điểm</th>
                              <th style={{ padding: "8px 6px", textAlign: "center", color: "var(--neutral-500)", fontWeight: 600 }}>Đúng</th>
                              <th style={{ padding: "8px 6px", textAlign: "right", color: "var(--neutral-500)", fontWeight: 600 }}>Thời gian</th>
                            </tr>
                          </thead>
                          <tbody>
                            {analytics.students.map((s, i) => (
                              <tr key={s.student_id + i} style={{ borderBottom: "1px solid var(--border)" }}>
                                <td style={{ padding: "8px 6px", color: "var(--neutral-400)" }}>{i + 1}</td>
                                <td style={{ padding: "8px 6px", color: "white", fontWeight: 500 }}>{s.full_name}</td>
                                <td style={{ padding: "8px 6px", textAlign: "center", color: s.score >= 50 ? "#34d399" : "#f87171", fontWeight: 700 }}>{s.score}%</td>
                                <td style={{ padding: "8px 6px", textAlign: "center", color: "var(--neutral-300)" }}>{s.total_correct}/{s.total_questions}</td>
                                <td style={{ padding: "8px 6px", textAlign: "right", color: "var(--neutral-500)", fontSize: "0.72rem" }}>
                                  {s.completed_at ? new Date(s.completed_at).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Most missed questions */}
                    {analytics.most_missed.length > 0 && (
                      <div className="lec-side-card">
                        <p className="lec-side-card-title">Câu hỏi sai nhiều nhất</p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {analytics.most_missed.slice(0, 5).map((mm, i) => (
                            <div key={mm.question_id} style={{
                              display: "flex", alignItems: "flex-start", gap: 10,
                              padding: "10px 12px", background: "var(--surface-2)", borderRadius: "var(--r-md)",
                            }}>
                              <span style={{
                                minWidth: 24, height: 24, borderRadius: "var(--r-sm)",
                                background: mm.wrong_rate > 60 ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                fontSize: "0.7rem", fontWeight: 700,
                                color: mm.wrong_rate > 60 ? "#f87171" : "#fbbf24",
                              }}>{i + 1}</span>
                              <div style={{ flex: 1 }}>
                                <p style={{ fontSize: "0.8rem", color: "var(--neutral-200)", lineHeight: 1.4, marginBottom: 4 }}>
                                  {mm.content.length > 120 ? mm.content.slice(0, 120) + "..." : mm.content}
                                </p>
                                <span style={{
                                  fontSize: "0.68rem", fontWeight: 600,
                                  color: mm.wrong_rate > 60 ? "#f87171" : "#fbbf24",
                                }}>
                                  {mm.wrong_rate}% sai ({mm.wrong_count}/{mm.total_attempts})
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* ========== TAB: VIDEO ========== */}
        {activeTab === "video" && (canManage || lecture.video_url) && (
          <div className="lec-video-tab">
            <VideoStudio
              lectureId={id}
              initialVideoUrl={lecture.video_url}
              canManage={canManage}
            />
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
