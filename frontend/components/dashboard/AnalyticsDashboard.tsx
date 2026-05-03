"use client";

import { useState, useEffect, useCallback } from "react";
import { getOverview, getLectureAnalytics, getStudentProgress } from "@/app/actions/analytics";

// ─── Types ───────────────────────────────────────────────────────────────────

interface OverviewData {
  total_lectures: number;
  total_quizzes: number;
  total_students: number;
  recent_lectures: Array<{
    id: string;
    title: string;
    created_at: string;
    embedding_status: string;
  }>;
}

interface LectureAnalytics {
  lecture_id: string;
  title: string;
  has_video: boolean;
  embedding_status: string;
  quiz_count: number;
  question_count: number;
  total_submissions: number;
  avg_score: number;
  pass_rate: number;
  video_watchers: number;
  avg_video_completion: number;
  created_at: string;
}

interface StudentProgress {
  student_id: string;
  full_name: string;
  total_quizzes: number;
  avg_score: number;
  lectures_accessed: number;
  last_active: string | null;
}

// ─── Helper Components ───────────────────────────────────────────────────────

function BarChart({
  data,
  maxVal,
  color,
  label,
}: {
  data: { label: string; value: number; color?: string }[];
  maxVal: number;
  color: string;
  label: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <p style={{ fontSize: "0.75rem", color: "var(--neutral-400)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</p>
      {data.map((item, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: "0.75rem", color: "var(--neutral-400)", width: 80, textAlign: "right", flexShrink: 0 }}>{item.label}</span>
          <div style={{ flex: 1, height: 24, background: "var(--surface-2)", borderRadius: 6, overflow: "hidden", position: "relative" }}>
            <div
              style={{
                height: "100%",
                width: maxVal > 0 ? `${(item.value / maxVal) * 100}%` : "0%",
                background: item.color || color,
                borderRadius: 6,
                transition: "width 0.6s ease",
                minWidth: item.value > 0 ? 4 : 0,
              }}
            />
          </div>
          <span style={{ fontSize: "0.75rem", color: "var(--neutral-300)", width: 36, textAlign: "right", fontWeight: 600 }}>{item.value}</span>
        </div>
      ))}
    </div>
  );
}

function DonutChart({
  segments,
  size = 120,
  thickness = 16,
}: {
  segments: { value: number; color: string; label: string }[];
  size?: number;
  thickness?: number;
}) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  // Pre-compute cumulative offsets
  const cumulativeOffsets = segments.reduce<number[]>((acc, seg) => {
    const prev = acc.length > 0 ? acc[acc.length - 1] : 0;
    const pct = total > 0 ? seg.value / total : 0;
    acc.push(prev + pct);
    return acc;
  }, []);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        {segments.map((seg, i) => {
          const pct = total > 0 ? seg.value / total : 0;
          const dash = pct * circumference;
          const offset = (cumulativeOffsets[i] - pct) * circumference;
          return (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={thickness}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              style={{ transition: "stroke-dasharray 0.6s ease" }}
            />
          );
        })}
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {segments.map((seg, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 10, height: 10, borderRadius: 3, background: seg.color, flexShrink: 0 }} />
            <span style={{ fontSize: "0.7rem", color: "var(--neutral-400)" }}>{seg.label}</span>
            <span style={{ fontSize: "0.7rem", color: "var(--neutral-200)", fontWeight: 600 }}>{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
  icon,
  subtitle,
}: {
  label: string;
  value: string | number;
  color: string;
  icon: string;
  subtitle?: string;
}) {
  return (
    <div className="lec-side-card" style={{ textAlign: "center", padding: "20px 16px" }}>
      <p style={{ fontSize: "1.5rem", marginBottom: 4 }}>{icon}</p>
      <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>{label}</p>
      <p style={{ fontSize: "2rem", fontWeight: 700, color }}>{value}</p>
      {subtitle && <p style={{ fontSize: "0.7rem", color: "var(--neutral-500)", marginTop: 4 }}>{subtitle}</p>}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function AnalyticsDashboard() {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [lectures, setLectures] = useState<LectureAnalytics[]>([]);
  const [students, setStudents] = useState<StudentProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"overview" | "lectures" | "students">("overview");

  const loadAnalytics = useCallback(async () => {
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
      setError(overviewRes.error || lecturesRes.error || "Lỗi tải dữ liệu");
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await loadAnalytics();
    };
    init();
  }, [loadAnalytics]);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    });
  };

  // ─── Derived Stats ───────────────────────────────────────────────────────

  const totalSubmissions = lectures.reduce((s, l) => s + l.total_submissions, 0);
  const avgScoreAll = lectures.length > 0
    ? Math.round(lectures.reduce((s, l) => s + l.avg_score, 0) / lectures.length)
    : 0;
  const avgPassRate = lectures.length > 0
    ? Math.round(lectures.reduce((s, l) => s + l.pass_rate, 0) / lectures.length)
    : 0;
  const totalQuestions = lectures.reduce((s, l) => s + l.question_count, 0);
  const lecturesWithVideo = lectures.filter((l) => l.has_video).length;
  const avgVideoCompletion = lecturesWithVideo > 0
    ? Math.round(lectures.filter((l) => l.has_video).reduce((s, l) => s + l.avg_video_completion, 0) / lecturesWithVideo)
    : 0;

  // Score distribution for students
  const scoreRanges = [
    { label: "0–20%", min: 0, max: 20, color: "#ef4444" },
    { label: "20–40%", min: 20, max: 40, color: "#f97316" },
    { label: "40–60%", min: 40, max: 60, color: "#eab308" },
    { label: "60–80%", min: 60, max: 80, color: "#22c55e" },
    { label: "80–100%", min: 80, max: 100, color: "#4ade80" },
  ];
  const scoreDistribution = scoreRanges.map((range) => ({
    label: range.label,
    value: students.filter((st) => st.avg_score >= range.min && st.avg_score < range.max).length,
    color: range.color,
  }));
  const maxScoreDist = Math.max(...scoreDistribution.map((d) => d.value), 1);

  // Top students
  const topStudents = [...students].sort((a, b) => b.avg_score - a.avg_score).slice(0, 5);

  // Lecture performance chart
  const lectureChartData = lectures.slice(0, 8).map((l) => ({
    label: l.title.length > 20 ? l.title.slice(0, 20) + "…" : l.title,
    value: l.avg_score,
    color: l.avg_score >= 60 ? "#4ade80" : l.avg_score >= 40 ? "#fbbf24" : "#f87171",
  }));
  const maxLectureScore = Math.max(...lectureChartData.map((d) => d.value), 1);

  // ─── Loading / Error States ──────────────────────────────────────────────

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

  // ─── Render ──────────────────────────────────────────────────────────────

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
            onClick={() => setActiveView(tab.key as "overview" | "lectures" | "students")}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      <div className="db-content" style={{ marginTop: 20, padding: "0 24px" }}>
        {/* ========== OVERVIEW ========== */}
        {activeView === "overview" && overview && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {/* Stat Cards Row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
              <StatCard icon="📚" label="Bài giảng" value={overview.total_lectures} color="#818cf8" />
              <StatCard icon="📝" label="Đề thi" value={overview.total_quizzes} color="#4ade80" />
              <StatCard icon="👥" label="Sinh viên" value={overview.total_students} color="#f472b6" />
              <StatCard icon="❓" label="Câu hỏi" value={totalQuestions} color="#fbbf24" />
              <StatCard icon="✅" label="Lượt nộp bài" value={totalSubmissions} color="#22d3ee" />
              <StatCard icon="🎯" label="Điểm TB" value={`${avgScoreAll}%`} color={avgScoreAll >= 50 ? "#4ade80" : "#f87171"} subtitle={`Tỷ lệ đậu: ${avgPassRate}%`} />
            </div>

            {/* Charts Row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
              {/* Lecture Performance */}
              <div className="lec-side-card" style={{ padding: 20 }}>
                <p className="lec-side-card-title" style={{ marginBottom: 16 }}>📊 Điểm TB theo bài giảng</p>
                {lectureChartData.length > 0 ? (
                  <BarChart data={lectureChartData} maxVal={maxLectureScore} color="#818cf8" label="" />
                ) : (
                  <p style={{ color: "var(--neutral-500)", textAlign: "center", padding: 20 }}>Chưa có dữ liệu</p>
                )}
              </div>

              {/* Score Distribution */}
              <div className="lec-side-card" style={{ padding: 20 }}>
                <p className="lec-side-card-title" style={{ marginBottom: 16 }}>📈 Phân bố điểm sinh viên</p>
                {students.length > 0 ? (
                  <BarChart data={scoreDistribution} maxVal={maxScoreDist} color="#818cf8" label="" />
                ) : (
                  <p style={{ color: "var(--neutral-500)", textAlign: "center", padding: 20 }}>Chưa có dữ liệu</p>
                )}
              </div>
            </div>

            {/* Video & Recent */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
              {/* Video Stats */}
              <div className="lec-side-card" style={{ padding: 20 }}>
                <p className="lec-side-card-title" style={{ marginBottom: 16 }}>🎬 Thống kê video</p>
                <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
                  <DonutChart
                    segments={[
                      { value: lecturesWithVideo, color: "#4ade80", label: "Có video" },
                      { value: overview.total_lectures - lecturesWithVideo, color: "var(--surface-3, #333)", label: "Chưa có" },
                    ]}
                    size={100}
                    thickness={14}
                  />
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div>
                      <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)" }}>Bài có video</p>
                      <p style={{ fontSize: "1.2rem", fontWeight: 700, color: "#4ade80" }}>{lecturesWithVideo}/{overview.total_lectures}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: "0.7rem", color: "var(--neutral-400)" }}>TB hoàn thành</p>
                      <p style={{ fontSize: "1.2rem", fontWeight: 700, color: "#22d3ee" }}>{avgVideoCompletion}%</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Top Students */}
              <div className="lec-side-card" style={{ padding: 20 }}>
                <p className="lec-side-card-title" style={{ marginBottom: 16 }}>🏆 Top sinh viên</p>
                {topStudents.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {topStudents.map((st, i) => (
                      <div key={st.student_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: i < topStudents.length - 1 ? "1px solid var(--border)" : "none" }}>
                        <span style={{ fontSize: "0.8rem", fontWeight: 700, color: i === 0 ? "#fbbf24" : i === 1 ? "#94a3b8" : i === 2 ? "#cd7f32" : "var(--neutral-500)", width: 20 }}>
                          #{i + 1}
                        </span>
                        <span style={{ flex: 1, fontSize: "0.85rem", fontWeight: 600 }}>{st.full_name}</span>
                        <span style={{ fontSize: "0.8rem", color: st.avg_score >= 50 ? "#4ade80" : "#f87171", fontWeight: 700 }}>{st.avg_score}%</span>
                        <span style={{ fontSize: "0.65rem", color: "var(--neutral-500)" }}>{st.total_quizzes} bài</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: "var(--neutral-500)", textAlign: "center", padding: 20 }}>Chưa có dữ liệu</p>
                )}
              </div>

              {/* Recent Lectures */}
              <div className="lec-side-card" style={{ padding: 20 }}>
                <p className="lec-side-card-title" style={{ marginBottom: 16 }}>🕐 Bài giảng gần nhất</p>
                {overview.recent_lectures?.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {overview.recent_lectures.map((lec) => (
                      <div key={lec.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                        <span style={{ fontSize: "0.8rem" }}>{lec.embedding_status === "done" ? "✅" : "⏳"}</span>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: "0.85rem", fontWeight: 600 }}>{lec.title}</p>
                          <p style={{ fontSize: "0.65rem", color: "var(--neutral-500)" }}>{formatDate(lec.created_at)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: "var(--neutral-500)", textAlign: "center", padding: 20 }}>Chưa có bài giảng</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========== LECTURES ========== */}
            {activeView === "lectures" && overview && (
          <div>
            {lectures.length === 0 ? (
              <div className="lec-empty">
                <p>Chưa có bài giảng nào</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Summary Cards */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                  <StatCard icon="📚" label="Tổng bài giảng" value={lectures.length} color="#818cf8" />
                  <StatCard icon="🎯" label="Điểm TB chung" value={`${avgScoreAll}%`} color={avgScoreAll >= 50 ? "#4ade80" : "#f87171"} />
                  <StatCard icon="✅" label="Tỷ lệ đậu TB" value={`${avgPassRate}%`} color="#22d3ee" />
                  <StatCard icon="❓" label="Tổng câu hỏi" value={totalQuestions} color="#fbbf24" />
                </div>

                {/* Lecture Cards */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 12 }}>
                  {lectures.map((lec) => (
                    <div key={lec.lecture_id} className="lec-side-card" style={{ padding: 16 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: 2 }}>{lec.title}</p>
                          <p style={{ fontSize: "0.7rem", color: "var(--neutral-500)" }}>
                            {lec.embedding_status === "done" ? "✅ AI sẵn sàng" : "⏳ Đang xử lý"}
                            {lec.has_video && " · 🎬 Có video"}
                          </p>
                        </div>
                        <div style={{
                          padding: "4px 10px",
                          borderRadius: 20,
                          background: lec.avg_score >= 60 ? "rgba(74,222,128,0.15)" : lec.avg_score >= 40 ? "rgba(251,191,36,0.15)" : "rgba(248,113,113,0.15)",
                          color: lec.avg_score >= 60 ? "#4ade80" : lec.avg_score >= 40 ? "#fbbf24" : "#f87171",
                          fontWeight: 700,
                          fontSize: "0.85rem",
                        }}>
                          {lec.avg_score}%
                        </div>
                      </div>

                      {/* Progress Bars */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                            <span style={{ fontSize: "0.7rem", color: "var(--neutral-400)" }}>Tỷ lệ đậu</span>
                            <span style={{ fontSize: "0.7rem", color: "var(--neutral-300)", fontWeight: 600 }}>{lec.pass_rate}%</span>
                          </div>
                          <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${lec.pass_rate}%`, background: lec.pass_rate >= 50 ? "#4ade80" : "#f87171", borderRadius: 3, transition: "width 0.6s ease" }} />
                          </div>
                        </div>

                        {lec.has_video && (
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                              <span style={{ fontSize: "0.7rem", color: "var(--neutral-400)" }}>Xem video TB</span>
                              <span style={{ fontSize: "0.7rem", color: "var(--neutral-300)", fontWeight: 600 }}>{lec.avg_video_completion}%</span>
                            </div>
                            <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
                              <div style={{ height: "100%", width: `${lec.avg_video_completion}%`, background: "#22d3ee", borderRadius: 3, transition: "width 0.6s ease" }} />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Stats Row */}
                      <div style={{ display: "flex", gap: 16, marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                        <div style={{ textAlign: "center", flex: 1 }}>
                          <p style={{ fontSize: "0.65rem", color: "var(--neutral-500)" }}>Câu hỏi</p>
                          <p style={{ fontSize: "0.9rem", fontWeight: 700, color: "#fbbf24" }}>{lec.question_count}</p>
                        </div>
                        <div style={{ textAlign: "center", flex: 1 }}>
                          <p style={{ fontSize: "0.65rem", color: "var(--neutral-500)" }}>Đề thi</p>
                          <p style={{ fontSize: "0.9rem", fontWeight: 700, color: "#818cf8" }}>{lec.quiz_count}</p>
                        </div>
                        <div style={{ textAlign: "center", flex: 1 }}>
                          <p style={{ fontSize: "0.65rem", color: "var(--neutral-500)" }}>Lượt nộp</p>
                          <p style={{ fontSize: "0.9rem", fontWeight: 700, color: "#22d3ee" }}>{lec.total_submissions}</p>
                        </div>
                        <div style={{ textAlign: "center", flex: 1 }}>
                          <p style={{ fontSize: "0.65rem", color: "var(--neutral-500)" }}>Người xem</p>
                          <p style={{ fontSize: "0.9rem", fontWeight: 700, color: "#f472b6" }}>{lec.video_watchers}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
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
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Student Summary */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                  <StatCard icon="👥" label="Tổng sinh viên" value={students.length} color="#f472b6" />
                  <StatCard icon="🎯" label="Điểm TB chung" value={`${avgScoreAll}%`} color={avgScoreAll >= 50 ? "#4ade80" : "#f87171"} />
                  <StatCard icon="🏆" label="Điểm cao nhất" value={`${Math.max(...students.map((s) => s.avg_score))}%`} color="#4ade80" />
                  <StatCard icon="📉" label="Điểm thấp nhất" value={`${Math.min(...students.map((s) => s.avg_score))}%`} color="#f87171" />
                </div>

                {/* Score Distribution Chart */}
                <div className="lec-side-card" style={{ padding: 20 }}>
                  <p className="lec-side-card-title" style={{ marginBottom: 16 }}>📈 Phân bố điểm</p>
                  <BarChart data={scoreDistribution} maxVal={maxScoreDist} color="#818cf8" label="" />
                </div>

                {/* Student Table */}
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ borderBottom: "2px solid var(--border)" }}>
                        <th style={{ padding: "12px 8px", textAlign: "left", color: "var(--neutral-400)", fontWeight: 600, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>#</th>
                        <th style={{ padding: "12px 8px", textAlign: "left", color: "var(--neutral-400)", fontWeight: 600, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Sinh viên</th>
                        <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Số bài</th>
                        <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Điểm TB</th>
                        <th style={{ padding: "12px 8px", textAlign: "center", color: "var(--neutral-400)", fontWeight: 600, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Tiến độ</th>
                        <th style={{ padding: "12px 8px", textAlign: "right", color: "var(--neutral-400)", fontWeight: 600, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Hoạt động cuối</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student, i) => (
                        <tr key={student.student_id} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: "12px 8px", color: "var(--neutral-400)", fontSize: "0.85rem" }}>{i + 1}</td>
                          <td style={{ padding: "12px 8px" }}>
                            <p style={{ fontWeight: 600, fontSize: "0.9rem" }}>{student.full_name}</p>
                          </td>
                          <td style={{ padding: "12px 8px", textAlign: "center", fontSize: "0.85rem" }}>{student.total_quizzes}</td>
                          <td style={{ padding: "12px 8px", textAlign: "center" }}>
                            <span style={{
                              display: "inline-block",
                              padding: "2px 10px",
                              borderRadius: 12,
                              background: student.avg_score >= 60 ? "rgba(74,222,128,0.15)" : student.avg_score >= 40 ? "rgba(251,191,36,0.15)" : "rgba(248,113,113,0.15)",
                              color: student.avg_score >= 60 ? "#4ade80" : student.avg_score >= 40 ? "#fbbf24" : "#f87171",
                              fontWeight: 700,
                              fontSize: "0.85rem",
                            }}>
                              {student.avg_score}%
                            </span>
                          </td>
                          <td style={{ padding: "12px 8px", textAlign: "center" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
                              <div style={{ width: 60, height: 6, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}>
                                <div style={{ height: "100%", width: `${Math.min((student.lectures_accessed / Math.max(overview?.total_lectures || 1, 1)) * 100, 100)}%`, background: "#818cf8", borderRadius: 3 }} />
                              </div>
                              <span style={{ fontSize: "0.7rem", color: "var(--neutral-400)" }}>{student.lectures_accessed}</span>
                            </div>
                          </td>
                          <td style={{ padding: "12px 8px", textAlign: "right", fontSize: "0.8rem", color: "var(--neutral-400)" }}>
                            {formatDate(student.last_active)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}