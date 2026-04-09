"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import UploadZone from "@/components/lecture/UploadZone";
import { createClient } from "@/lib/supabase/client";

interface Lecture {
  id: string;
  title: string;
  description?: string;
  transcript?: string;
  pdf_url?: string;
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

export default function LectureDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [lecture, setLecture]     = useState<Lecture | null>(null);
  const [loading, setLoading]     = useState(true);
  const [isTeacher, setIsTeacher] = useState(false);
  const [isOwner, setIsOwner]     = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [uploadError, setUploadError]   = useState<string | null>(null);
  const [embedding, setEmbedding] = useState(false);
  const [embedMsg, setEmbedMsg]   = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  async function getToken() {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || "";
  }

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      const { data: profile } = await supabase
        .from("profiles").select("role").eq("id", user.id).single();
      setIsTeacher(profile?.role === "teacher");

      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/lectures/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) { router.push("/dashboard/lectures"); return; }
      const data = await res.json();
      setLecture(data.data);
      setIsOwner(data.data?.teacher_id === user.id);
      setLoading(false);
    }
    load();
  }, [id]);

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
    // Refresh lecture state
    setLecture(prev => prev ? { ...prev, transcript: result.preview, embedding_status: "pending" } : prev);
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

      <div className="db-content">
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
      </div>
    </div>
  );
}
