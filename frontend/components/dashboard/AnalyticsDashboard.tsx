"use client";

import { useState, useEffect } from "react";
import { getOverview, getLectureAnalytics, getStudentProgress } from "@/app/actions/analytics";

export default function AnalyticsDashboard() {
  const [overview, setOverview] = useState<any>(null);
  const [lectures, setLectures] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"overview" | "lectures" | "students">("overview");

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function loadAnalytics() {
    setLoading(true);
    setError(null);

    const [overviewRes, lecturesRes, studentsRes] = await Promise.all([
      getOverview(),
      getLectureAnalytics(),
      getStudentProgress(),
    ]);

    if (overviewRes.success) setOverview(overviewRes.data);
    if (lecturesRes.success) setLectures(lecturesRes.data);
    if (studentsRes.success) setStudents(studentsRes.data);

    if (!overviewRes.success || !lecturesRes.success) {
      const errorMsg = overviewRes.error || lecturesRes.error || "Lỗi tải dữ liệu";
      setError(errorMsg);
    }

    setLoading(false);
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    });
  };

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        <div className="upload-spinner" />
        <p style={{ marginTop: 12, color: "var(--neutral-400)" }}>Đang tải thống kê...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="auth-alert-error" style={{ margin: 20 }}>
        {error}
        <button onClick={loadAnalytics} className="btn btn-secondary" style={{ marginTop: 12 }}>
          Thử lại
        </button>
      </div>
    );
  }

  return (
    <div className="db-main">
      {/* Header */}
      <div className="db-topbar">
        <div>
          <p className="db-topbar-title">Thống kê & Báo cáo</p>
          <p className="db-topbar-subtitle">Tổng quan hoạt động của hệ thống</p>
        </div>
        <button onClick={loadAnalytics} className="btn btn-secondary">
          🔄 Làm mới
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="lec-tabs" style={{ marginTop: 20 }}>
        {[
          { key: "overview", label: "Tổng quan", icon: "📊" },
          { key: "lectures", label: "Bài giảng", icon: "📚" },
          { key: "students", label: "Sinh viên", icon: "👥" },
        ].map((tab) => (
          <button
            key={tab.key}
            className={`lec-tab ${activeView === tab.key ? "lec-tab--active" : ""}`}
            onClick={() => setActiveView(tab.key as any)}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      <div className="db-content" style={{ marginTop: 20 }}>
        {/* ========== OVERVIEW ========== */}
        {activeView === "overview" && overview && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
            {/* Stat Cards */}
            <div className="lec-side-card">
              <p className="lec-side-card-title">Tổng bài giảng</p>
              <p style={{ fontSize: "2rem", fontWeight: 700, color: "#4ade80" }}>
                {overview.total_lectures || 0}
              </p>
            </div>
            
            <div className="lec-side-card">
              <p className="lec-side-card-title">Tổng đề thi</p>
              <p style={{ fontSize: "2rem", fontWeight: 700, color: "#818cf8" }}>
                {overview.total_quizzes || 0}
              </p>
            </div>
            
            <div className="lec-side-card">
              <p className="lec-side-card-title">Tổng sinh viên</p>
              <p style={{ fontSize: "2rem", fontWeight: 700, color: "#f472b6" }}>
                {overview.total_students || 0}
              </p>
            </div>
            
            <div className="lec-side-card">
              <p className="lec-side-card-title">Bài giảng gần nhất</p>
              {overview.recent_lectures?.[0] ? (
                <div>
                  <p style={{ fontWeight: 600, marginBottom: 4 }}>
                    {overview.recent_lectures[0].title}
                  </p>
                  <p style={{ fontSize: "0.75rem", color: "var(--neutral-400)" }}>
                    {formatDate(overview.recent_lectures[0].created_at)}
                  </p>
                </div>
              ) : (
                <p style={{ color: "var(--neutral-400)" }}>Chưa có</p>
              )}
            </div>
          </div>
        )}

        {/* ========== LECTURES ========== */}
        {activeView === "lectures" && (
          <div>
            {lectures.length === 0 ? (
              <div className="lec-empty">
                <p>Chưa có bài giảng nào</p>
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th style={{ padding: "12px 8px", textAlign: "left", color: "var(--neutral-400)", fontWeight: 600 }}>Bài giảng</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Câu hỏi</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Quiz</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Làm bài</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Điểm TB</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Xem video</th>
                  </tr>
                </thead>
                <tbody>
                  {lectures.map((lec: any, i: number) => (
                    <tr key={lec.lecture_id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "12px 8px" }}>
                        <p style={{ fontWeight: 600 }}>{lec.title}</p>
                        <p style={{ fontSize: "0.7rem", color: "var(--neutral-500)" }}>
                          {lec.embedding_status === "done" ? "✅ có AI" : "⏳ đang xử lý"}
                        </p>
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "center" }}>{lec.question_count}</td>
                      <td style={{ padding: "12px 8px", textAlign: "center" }}>{lec.quiz_count}</td>
                      <td style={{ padding: "12px 8px", textAlign: "center" }}>{lec.total_submissions}</td>
                      <td style={{ 
                        padding: "12px 8px", 
                        textAlign: "center",
                        color: lec.avg_score >= 50 ? "#4ade80" : "#f87171",
                        fontWeight: 700,
                      }}>
                        {lec.avg_score || 0}%
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "center" }}>
                        {lec.has_video ? lec.avg_video_completion + "%" : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* ========== STUDENTS ========== */}
        {activeView === "students" && (
          <div>
            {students.length === 0 ? (
              <div className="lec-empty">
                <p>Chưa có sinh viên nào làm bài</p>
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th style={{ padding: "12px 8px", textAlign: "left", color: "var(--neutral-400)", fontWeight: 600 }}>#</th>
                    <th style={{ padding: "12px 8px", textAlign: "left", color: "var(--neutral-400)", fontWeight: 600 }}>Sinh viên</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Số bài</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Điểm TB</th>
                    <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600 }}>Bài giảng đã học</th>
                    <th style={{ padding: "12px 8px", textAlign: "right", color: "var(--neutral-400)", fontWeight: 600 }}>Hoạt động cuối</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student: any, i: number) => (
                    <tr key={student.student_id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "12px 8px", color: "var(--neutral-400)" }}>{i + 1}</td>
                      <td style={{ padding: "12px 8px", fontWeight: 600 }}>{student.full_name}</td>
                      <td style={{ padding: "12px 8px", textAlign: "center" }}>{student.total_quizzes}</td>
                      <td style={{ 
                        padding: "12px 8px", 
                        textAlign: "center",
                        color: student.avg_score >= 50 ? "#4ade80" : "#f87171",
                        fontWeight: 700,
                      }}>
                        {student.avg_score}%
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "center" }}>{student.lectures_accessed}</td>
                      <td style={{ padding: "12px 8px", textAlign: "right", fontSize: "0.8rem", color: "var(--neutral-400)" }}>
                        {formatDate(student.last_active)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}