"use client";

export const runtime = "edge";

import { useState, useEffect, useCallback } from "react";
import QuestionBankTable from "@/components/lecture/QuestionBankTable";
import GenerateQuestionsPanel from "@/components/lecture/GenerateQuestionsPanel";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Lecture {
  id: string;
  title: string;
  embedding_status: string;
}

interface Question {
  id: string;
  lecture_id: string;
  content: string;
  type: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string | null;
  bloom_level: string;
  difficulty: number;
  created_at: string;
  lectures?: { title: string; teacher_id: string };
}

async function getToken(): Promise<string> {
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || "";
}

export default function QuestionsBankPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [selectedLectureId, setSelectedLectureId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"bank" | "generate">("bank");

  const loadQuestions = useCallback(async () => {
    try {
      const token = await getToken();
      const params = new URLSearchParams();
      if (selectedLectureId) params.set("lecture_id", selectedLectureId);

      const res = await fetch(`${API_URL}/api/questions/?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setQuestions(data.data?.questions || []);
      }
    } catch (err) {
      console.error("Failed to load questions:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedLectureId]);

  const loadLectures = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/lectures/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setLectures(data.data?.lectures || []);
      }
    } catch (err) {
      console.error("Failed to load lectures:", err);
    }
  }, []);

  useEffect(() => {
    loadLectures();
  }, [loadLectures]);

  useEffect(() => {
    setLoading(true);
    loadQuestions();
  }, [loadQuestions]);

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc muốn xóa câu hỏi này?")) return;
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/questions/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setQuestions((prev) => prev.filter((q) => q.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete question:", err);
    }
  };

  const handleGenerated = (newQuestions: Question[]) => {
    setQuestions((prev) => [...newQuestions, ...prev]);
    setActiveTab("bank");
  };

  const handleUpdate = async (id: string, data: Partial<Question>) => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/questions/${id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (result.success) {
        setQuestions((prev) =>
          prev.map((q) => (q.id === id ? { ...q, ...data } : q))
        );
      }
    } catch (err) {
      console.error("Failed to update question:", err);
    }
  };

  // Stats
  const totalQuestions = questions.length;
  const mcqCount = questions.filter((q) => q.type === "mcq").length;
  const tfCount = questions.filter((q) => q.type === "true_false").length;
  const saCount = questions.filter((q) => q.type === "short_answer").length;
  const lectureCount = new Set(questions.map((q) => q.lecture_id)).size;

  return (
    <div className="db-main">
      {/* Header */}
      <div className="db-topbar">
        <div>
          <p className="db-topbar-title">Ngân hàng câu hỏi AI</p>
          <p className="db-topbar-subtitle">
            Quản lý và sinh câu hỏi tự động từ nội dung bài giảng
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setActiveTab(activeTab === "generate" ? "bank" : "generate")}
            className="l-btn-primary"
            id="btn-toggle-generate"
          >
            {activeTab === "generate" ? (
              <>📋 Xem ngân hàng</>
            ) : (
              <>✨ Sinh câu hỏi AI</>
            )}
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginTop: 20, padding: "0 24px" }}>
        <div className="lec-side-card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Tổng câu hỏi</p>
          <p style={{ fontSize: "1.8rem", fontWeight: 700, color: "#818cf8" }}>{totalQuestions}</p>
        </div>
        <div className="lec-side-card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Trắc nghiệm</p>
          <p style={{ fontSize: "1.8rem", fontWeight: 700, color: "#4ade80" }}>{mcqCount}</p>
        </div>
        <div className="lec-side-card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Đúng/Sai</p>
          <p style={{ fontSize: "1.8rem", fontWeight: 700, color: "#fbbf24" }}>{tfCount}</p>
        </div>
        <div className="lec-side-card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Tự luận</p>
          <p style={{ fontSize: "1.8rem", fontWeight: 700, color: "#f472b6" }}>{saCount}</p>
        </div>
        <div className="lec-side-card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Bài giảng</p>
          <p style={{ fontSize: "1.8rem", fontWeight: 700, color: "#22d3ee" }}>{lectureCount}</p>
        </div>
      </div>

      <div className="db-content" style={{ marginTop: 20, padding: "0 24px" }}>
        {/* ========== GENERATE TAB ========== */}
        {activeTab === "generate" && (
          <div>
            <div className="lec-side-card" style={{ marginBottom: 16 }}>
              <p className="lec-side-card-title" style={{ marginBottom: 12 }}>Chọn bài giảng để sinh câu hỏi</p>
              <select
                value={selectedLectureId}
                onChange={(e) => setSelectedLectureId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface-2)",
                  color: "var(--neutral-200)",
                  fontSize: "0.9rem",
                }}
              >
                <option value="">-- Chọn bài giảng --</option>
                {lectures.map((lec) => (
                  <option key={lec.id} value={lec.id}>
                    {lec.title} {lec.embedding_status === "done" ? "✅" : "⏳"}
                  </option>
                ))}
              </select>
            </div>

            {selectedLectureId ? (
              <GenerateQuestionsPanel
                lectureId={selectedLectureId}
                hasTranscript={true}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                onGenerated={handleGenerated as any}
              />
            ) : (
              <div className="lec-empty">
                <p style={{ fontSize: "2rem", marginBottom: 8 }}>🎯</p>
                <p>Chọn một bài giảng ở trên để bắt đầu sinh câu hỏi AI</p>
                <p style={{ fontSize: "0.8rem", color: "var(--neutral-500)", marginTop: 8 }}>
                  Hệ thống sẽ sử dụng nội dung PDF đã upload để tạo câu hỏi phù hợp
                </p>
              </div>
            )}
          </div>
        )}

        {/* ========== BANK TAB ========== */}
        {activeTab === "bank" && (
          <div>
            {/* Filter by lecture */}
            <div className="lec-side-card" style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <label style={{ fontSize: "0.8rem", color: "var(--neutral-400)", fontWeight: 600 }}>
                  Lọc theo bài giảng:
                </label>
                <select
                  value={selectedLectureId}
                  onChange={(e) => setSelectedLectureId(e.target.value)}
                  style={{
                    flex: 1,
                    minWidth: 200,
                    padding: "8px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--neutral-200)",
                    fontSize: "0.85rem",
                  }}
                >
                  <option value="">Tất cả bài giảng</option>
                  {lectures.map((lec) => (
                    <option key={lec.id} value={lec.id}>
                      {lec.title}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: "0.75rem", color: "var(--neutral-500)" }}>
                  {totalQuestions} câu hỏi
                </span>
              </div>
            </div>

            {loading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "60px 0" }}>
                <div className="upload-spinner" />
                <p style={{ marginLeft: 12, color: "var(--neutral-400)" }}>Đang tải...</p>
              </div>
            ) : (
              <QuestionBankTable
                questions={questions}
                onDelete={handleDelete}
                onUpdate={handleUpdate}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}