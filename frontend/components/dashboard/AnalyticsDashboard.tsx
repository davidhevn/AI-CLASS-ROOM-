"use client";

import { useState, useEffect, useCallback } from "react";
import { getOverview, getLectureAnalytics, getStudentProgress } from "@/app/actions/analytics";
import {
  BookOpen,
  ClipboardList,
  Users,
  HelpCircle,
  FileCheck,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Video,
  Award,
  Clock,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { HeaderActions } from "@/components/dashboard/HeaderActions";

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

// ─── Color Palette (muted, professional) ─────────────────────────────────────

const colors = {
  primary: "#6366f1",
  primaryMuted: "rgba(99,102,241,0.12)",
  info: "#60a5fa",
  infoMuted: "rgba(96,165,250,0.12)",
  success: "#22c55e",
  successMuted: "rgba(34,197,94,0.12)",
  warning: "#f59e0b",
  warningMuted: "rgba(245,158,11,0.12)",
  danger: "#ef4444",
  dangerMuted: "rgba(239,68,68,0.12)",
  neutral: "var(--neutral-400)",
  text: "var(--neutral-200)",
  textMuted: "var(--neutral-500)",
  border: "var(--border)",
  surface: "var(--surface-1)",
  surfaceHover: "var(--surface-2)",
};

// ─── Helper Components ───────────────────────────────────────────────────────

function BarChart({
  data,
  maxVal,
  color,
}: {
  data: { label: string; value: number; color?: string }[];
  maxVal: number;
  color: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {data.map((item, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              fontSize: "0.75rem",
              color: "var(--neutral-400)",
              width: 90,
              textAlign: "right",
              flexShrink: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.label}
          </span>
          <div
            style={{
              flex: 1,
              height: 6,
              background: "var(--surface-2)",
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: maxVal > 0 ? `${(item.value / maxVal) * 100}%` : "0%",
                background: item.color || color,
                borderRadius: 3,
                transition: "width 0.6s ease",
                minWidth: item.value > 0 ? 2 : 0,
              }}
            />
          </div>
          <span
            style={{
              fontSize: "0.75rem",
              color: "var(--neutral-300)",
              width: 32,
              textAlign: "right",
              fontWeight: 600,
            }}
          >
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function DonutChart({
  segments,
  size = 100,
  thickness = 12,
}: {
  segments: { value: number; color: string; label: string }[];
  size?: number;
  thickness?: number;
}) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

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
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {segments.map((seg, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: 2,
                background: seg.color,
                flexShrink: 0,
              }}
            />
            <span style={{ fontSize: "0.72rem", color: "var(--neutral-400)" }}>
              {seg.label}
            </span>
            <span
              style={{
                fontSize: "0.72rem",
                color: "var(--neutral-200)",
                fontWeight: 600,
              }}
            >
              {seg.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  accentColor,
  subtitle,
  trend,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; style?: React.CSSProperties }>;
  accentColor: string;
  subtitle?: string;
  trend?: "up" | "down";
}) {
  return (
    <div
      style={{
        padding: "18px 16px",
        background: "var(--surface-1)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: "var(--r-sm)",
            background: `${accentColor}18`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={16} strokeWidth={1.8} style={{ color: accentColor }} />
        </div>
        {trend && (
          <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
            {trend === "up" ? (
              <ArrowUpRight size={12} style={{ color: colors.success }} />
            ) : (
              <ArrowDownRight size={12} style={{ color: colors.danger }} />
            )}
          </div>
        )}
      </div>
      <div>
        <p
          style={{
            fontSize: "0.7rem",
            color: "var(--neutral-500)",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            fontWeight: 500,
            marginBottom: 4,
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "1.5rem",
            fontWeight: 700,
            color: "var(--neutral-100)",
            lineHeight: 1,
          }}
        >
          {value}
        </p>
        {subtitle && (
          <p
            style={{
              fontSize: "0.7rem",
              color: "var(--neutral-500)",
              marginTop: 4,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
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
  const avgScoreAll =
    lectures.length > 0
      ? Math.round(lectures.reduce((s, l) => s + l.avg_score, 0) / lectures.length)
      : 0;
  const avgPassRate =
    lectures.length > 0
      ? Math.round(lectures.reduce((s, l) => s + l.pass_rate, 0) / lectures.length)
      : 0;
  const totalQuestions = lectures.reduce((s, l) => s + l.question_count, 0);
  const lecturesWithVideo = lectures.filter((l) => l.has_video).length;
  const avgVideoCompletion =
    lecturesWithVideo > 0
      ? Math.round(
          lectures
            .filter((l) => l.has_video)
            .reduce((s, l) => s + l.avg_video_completion, 0) / lecturesWithVideo
        )
      : 0;

  // Score distribution
  const scoreRanges = [
    { label: "0–20%", min: 0, max: 20, color: colors.danger },
    { label: "20–40%", min: 20, max: 40, color: colors.warning },
    { label: "40–60%", min: 40, max: 60, color: colors.info },
    { label: "60–80%", min: 60, max: 80, color: colors.success },
    { label: "80–100%", min: 80, max: 100, color: colors.primary },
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
    label: l.title.length > 18 ? l.title.slice(0, 18) + "…" : l.title,
    value: l.avg_score,
    color: l.avg_score >= 60 ? colors.success : l.avg_score >= 40 ? colors.warning : colors.danger,
  }));
  const maxLectureScore = Math.max(...lectureChartData.map((d) => d.value), 1);

  // ─── Loading / Error States ──────────────────────────────────────────────

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        <div className="upload-spinner" />
        <p style={{ marginTop: 12, color: "var(--neutral-400)", fontSize: "0.85rem" }}>
          Đang tải thống kê...
        </p>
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
        <HeaderActions>
          <button onClick={loadAnalytics} className="btn btn-secondary">
            <RefreshCw size={14} style={{ marginRight: 6 }} />
            Làm mới
          </button>
        </HeaderActions>
      </div>

      {/* Tab Navigation */}
      <div className="lec-tabs" style={{ marginTop: 20 }}>
        {[
          { key: "overview", label: "Tổng quan", icon: BarChart3 },
          { key: "lectures", label: "Bài giảng", icon: BookOpen },
          { key: "students", label: "Sinh viên", icon: Users },
        ].map((tab) => (
          <button
            key={tab.key}
            className={`lec-tab ${activeView === tab.key ? "lec-tab--active" : ""}`}
            onClick={() => setActiveView(tab.key as "overview" | "lectures" | "students")}
          >
            <tab.icon size={14} style={{ marginRight: 6 }} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="db-content" style={{ marginTop: 20, padding: "0 24px" }}>
        {/* ========== OVERVIEW ========== */}
        {activeView === "overview" && overview && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Stat Cards Row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 12,
              }}
            >
              <StatCard
                icon={BookOpen}
                label="Bài giảng"
                value={overview.total_lectures}
                accentColor={colors.primary}
              />
              <StatCard
                icon={ClipboardList}
                label="Đề thi"
                value={overview.total_quizzes}
                accentColor={colors.success}
              />
              <StatCard
                icon={Users}
                label="Sinh viên"
                value={overview.total_students}
                accentColor={colors.info}
              />
              <StatCard
                icon={HelpCircle}
                label="Câu hỏi"
                value={totalQuestions}
                accentColor={colors.warning}
              />
              <StatCard
                icon={FileCheck}
                label="Lượt nộp bài"
                value={totalSubmissions}
                accentColor={colors.info}
              />
              <StatCard
                icon={BarChart3}
                label="Điểm TB"
                value={`${avgScoreAll}%`}
                accentColor={avgScoreAll >= 50 ? colors.success : colors.danger}
                subtitle={`Tỷ lệ đậu: ${avgPassRate}%`}
              />
            </div>

            {/* Charts Row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                gap: 14,
              }}
            >
              {/* Lecture Performance */}
              <div
                style={{
                  padding: 20,
                  background: "var(--surface-1)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-lg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <TrendingUp size={14} style={{ color: "var(--neutral-400)" }} />
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--neutral-400)",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    Điểm TB theo bài giảng
                  </p>
                </div>
                {lectureChartData.length > 0 ? (
                  <BarChart data={lectureChartData} maxVal={maxLectureScore} color={colors.primary} />
                ) : (
                  <p
                    style={{
                      color: "var(--neutral-500)",
                      textAlign: "center",
                      padding: 24,
                      fontSize: "0.825rem",
                    }}
                  >
                    Chưa có dữ liệu
                  </p>
                )}
              </div>

              {/* Score Distribution */}
              <div
                style={{
                  padding: 20,
                  background: "var(--surface-1)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-lg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <BarChart3 size={14} style={{ color: "var(--neutral-400)" }} />
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--neutral-400)",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    Phân bố điểm sinh viên
                  </p>
                </div>
                {students.length > 0 ? (
                  <BarChart data={scoreDistribution} maxVal={maxScoreDist} color={colors.primary} />
                ) : (
                  <p
                    style={{
                      color: "var(--neutral-500)",
                      textAlign: "center",
                      padding: 24,
                      fontSize: "0.825rem",
                    }}
                  >
                    Chưa có dữ liệu
                  </p>
                )}
              </div>
            </div>

            {/* Video & Recent */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: 14,
              }}
            >
              {/* Video Stats */}
              <div
                style={{
                  padding: 20,
                  background: "var(--surface-1)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-lg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <Video size={14} style={{ color: "var(--neutral-400)" }} />
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--neutral-400)",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    Thống kê video
                  </p>
                </div>
                <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
                  <DonutChart
                    segments={[
                      { value: lecturesWithVideo, color: colors.success, label: "Có video" },
                      {
                        value: overview.total_lectures - lecturesWithVideo,
                        color: "var(--surface-3, #333)",
                        label: "Chưa có",
                      },
                    ]}
                    size={90}
                    thickness={12}
                  />
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div>
                      <p style={{ fontSize: "0.7rem", color: "var(--neutral-500)" }}>
                        Bài có video
                      </p>
                      <p
                        style={{
                          fontSize: "1.1rem",
                          fontWeight: 700,
                          color: "var(--neutral-200)",
                        }}
                      >
                        {lecturesWithVideo}/{overview.total_lectures}
                      </p>
                    </div>
                    <div>
                      <p style={{ fontSize: "0.7rem", color: "var(--neutral-500)" }}>
                        TB hoàn thành
                      </p>
                      <p
                        style={{
                          fontSize: "1.1rem",
                          fontWeight: 700,
                          color: "var(--neutral-200)",
                        }}
                      >
                        {avgVideoCompletion}%
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Top Students */}
              <div
                style={{
                  padding: 20,
                  background: "var(--surface-1)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-lg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <Award size={14} style={{ color: "var(--neutral-400)" }} />
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--neutral-400)",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    Top sinh viên
                  </p>
                </div>
                {topStudents.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                    {topStudents.map((st, i) => (
                      <div
                        key={st.student_id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "8px 0",
                          borderBottom:
                            i < topStudents.length - 1 ? "1px solid var(--border)" : "none",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.7rem",
                            fontWeight: 700,
                            color:
                              i === 0
                                ? colors.primary
                                : i === 1
                                  ? "var(--neutral-400)"
                                  : i === 2
                                    ? "var(--neutral-500)"
                                    : "var(--neutral-600)",
                            width: 20,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          #{i + 1}
                        </span>
                        <span
                          style={{
                            flex: 1,
                            fontSize: "0.825rem",
                            fontWeight: 500,
                            color: "var(--neutral-200)",
                          }}
                        >
                          {st.full_name}
                        </span>
                        <span
                          style={{
                            fontSize: "0.8rem",
                            color: st.avg_score >= 50 ? colors.success : colors.danger,
                            fontWeight: 600,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {st.avg_score}%
                        </span>
                        <span
                          style={{
                            fontSize: "0.65rem",
                            color: "var(--neutral-500)",
                          }}
                        >
                          {st.total_quizzes} bài
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    style={{
                      color: "var(--neutral-500)",
                      textAlign: "center",
                      padding: 24,
                      fontSize: "0.825rem",
                    }}
                  >
                    Chưa có dữ liệu
                  </p>
                )}
              </div>

              {/* Recent Lectures */}
              <div
                style={{
                  padding: 20,
                  background: "var(--surface-1)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-lg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <Clock size={14} style={{ color: "var(--neutral-400)" }} />
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--neutral-400)",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    Bài giảng gần nhất
                  </p>
                </div>
                {overview.recent_lectures?.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                    {overview.recent_lectures.map((lec) => (
                      <div
                        key={lec.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "8px 0",
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        {lec.embedding_status === "done" ? (
                          <CheckCircle2
                            size={14}
                            style={{ color: colors.success, flexShrink: 0 }}
                          />
                        ) : (
                          <AlertCircle
                            size={14}
                            style={{ color: "var(--neutral-500)", flexShrink: 0 }}
                          />
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                            style={{
                              fontSize: "0.825rem",
                              fontWeight: 500,
                              color: "var(--neutral-200)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {lec.title}
                          </p>
                          <p style={{ fontSize: "0.65rem", color: "var(--neutral-500)" }}>
                            {formatDate(lec.created_at)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    style={{
                      color: "var(--neutral-500)",
                      textAlign: "center",
                      padding: 24,
                      fontSize: "0.825rem",
                    }}
                  >
                    Chưa có bài giảng
                  </p>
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
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                    gap: 12,
                  }}
                >
                  <StatCard
                    icon={BookOpen}
                    label="Tổng bài giảng"
                    value={lectures.length}
                    accentColor={colors.primary}
                  />
                  <StatCard
                    icon={BarChart3}
                    label="Điểm TB chung"
                    value={`${avgScoreAll}%`}
                    accentColor={avgScoreAll >= 50 ? colors.success : colors.danger}
                  />
                  <StatCard
                    icon={FileCheck}
                    label="Tỷ lệ đậu TB"
                    value={`${avgPassRate}%`}
                    accentColor={colors.info}
                  />
                  <StatCard
                    icon={HelpCircle}
                    label="Tổng câu hỏi"
                    value={totalQuestions}
                    accentColor={colors.warning}
                  />
                </div>

                {/* Lecture Cards */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
                    gap: 12,
                  }}
                >
                  {lectures.map((lec) => (
                    <div
                      key={lec.lecture_id}
                      style={{
                        padding: 18,
                        background: "var(--surface-1)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--r-lg)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          marginBottom: 14,
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                            style={{
                              fontWeight: 600,
                              fontSize: "0.9rem",
                              color: "var(--neutral-100)",
                              marginBottom: 4,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {lec.title}
                          </p>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: "0.7rem",
                              color: "var(--neutral-500)",
                            }}
                          >
                            {lec.embedding_status === "done" ? (
                              <CheckCircle2 size={11} style={{ color: colors.success }} />
                            ) : (
                              <AlertCircle size={11} />
                            )}
                            <span>{lec.embedding_status === "done" ? "AI sẵn sàng" : "Đang xử lý"}</span>
                            {lec.has_video && (
                              <>
                                <span style={{ color: "var(--neutral-600)" }}>·</span>
                                <Video size={11} />
                                <span>Có video</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div
                          style={{
                            padding: "3px 10px",
                            borderRadius: 6,
                            background:
                              lec.avg_score >= 60
                                ? colors.successMuted
                                : lec.avg_score >= 40
                                  ? colors.warningMuted
                                  : colors.dangerMuted,
                            color:
                              lec.avg_score >= 60
                                ? colors.success
                                : lec.avg_score >= 40
                                  ? colors.warning
                                  : colors.danger,
                            fontWeight: 700,
                            fontSize: "0.8rem",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {lec.avg_score}%
                        </div>
                      </div>

                      {/* Progress Bars */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginBottom: 4,
                            }}
                          >
                            <span style={{ fontSize: "0.7rem", color: "var(--neutral-500)" }}>
                              Tỷ lệ đậu
                            </span>
                            <span
                              style={{
                                fontSize: "0.7rem",
                                color: "var(--neutral-300)",
                                fontWeight: 600,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {lec.pass_rate}%
                            </span>
                          </div>
                          <div
                            style={{
                              height: 4,
                              background: "var(--surface-2)",
                              borderRadius: 2,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                width: `${lec.pass_rate}%`,
                                background: lec.pass_rate >= 50 ? colors.success : colors.danger,
                                borderRadius: 2,
                                transition: "width 0.6s ease",
                              }}
                            />
                          </div>
                        </div>

                        {lec.has_video && (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                marginBottom: 4,
                              }}
                            >
                              <span style={{ fontSize: "0.7rem", color: "var(--neutral-500)" }}>
                                Xem video TB
                              </span>
                              <span
                                style={{
                                  fontSize: "0.7rem",
                                  color: "var(--neutral-300)",
                                  fontWeight: 600,
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {lec.avg_video_completion}%
                              </span>
                            </div>
                            <div
                              style={{
                                height: 4,
                                background: "var(--surface-2)",
                                borderRadius: 2,
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  width: `${lec.avg_video_completion}%`,
                                  background: colors.primary,
                                  borderRadius: 2,
                                  transition: "width 0.6s ease",
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Stats Row */}
                      <div
                        style={{
                          display: "flex",
                          gap: 12,
                          marginTop: 14,
                          paddingTop: 14,
                          borderTop: "1px solid var(--border)",
                        }}
                      >
                        {[
                          { label: "Câu hỏi", value: lec.question_count, icon: HelpCircle },
                          { label: "Đề thi", value: lec.quiz_count, icon: ClipboardList },
                          { label: "Lượt nộp", value: lec.total_submissions, icon: FileCheck },
                          { label: "Người xem", value: lec.video_watchers, icon: Users },
                        ].map((stat) => (
                          <div
                            key={stat.label}
                            style={{
                              textAlign: "center",
                              flex: 1,
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <stat.icon
                              size={12}
                              style={{ color: "var(--neutral-500)" }}
                            />
                            <p
                              style={{
                                fontSize: "0.85rem",
                                fontWeight: 700,
                                color: "var(--neutral-200)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {stat.value}
                            </p>
                            <p
                              style={{
                                fontSize: "0.6rem",
                                color: "var(--neutral-500)",
                              }}
                            >
                              {stat.label}
                            </p>
                          </div>
                        ))}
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
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                    gap: 12,
                  }}
                >
                  <StatCard
                    icon={Users}
                    label="Tổng sinh viên"
                    value={students.length}
                    accentColor={colors.info}
                  />
                  <StatCard
                    icon={BarChart3}
                    label="Điểm TB chung"
                    value={`${avgScoreAll}%`}
                    accentColor={avgScoreAll >= 50 ? colors.success : colors.danger}
                  />
                  <StatCard
                    icon={TrendingUp}
                    label="Điểm cao nhất"
                    value={`${Math.max(...students.map((s) => s.avg_score))}%`}
                    accentColor={colors.success}
                  />
                  <StatCard
                    icon={TrendingDown}
                    label="Điểm thấp nhất"
                    value={`${Math.min(...students.map((s) => s.avg_score))}%`}
                    accentColor={colors.danger}
                  />
                </div>

                {/* Score Distribution Chart */}
                <div
                  style={{
                    padding: 20,
                    background: "var(--surface-1)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--r-lg)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 16,
                    }}
                  >
                    <BarChart3 size={14} style={{ color: "var(--neutral-400)" }} />
                    <p
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        color: "var(--neutral-400)",
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                      }}
                    >
                      Phân bố điểm
                    </p>
                  </div>
                  <BarChart data={scoreDistribution} maxVal={maxScoreDist} color={colors.primary} />
                </div>

                {/* Student Table */}
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        {["#", "Sinh viên", "Số bài", "Điểm TB", "Tiến độ", "Hoạt động cuối"].map(
                          (h) => (
                            <th
                              key={h}
                              style={{
                                padding: "10px 8px",
                                textAlign: h === "#" || h === "Hoạt động cuối" ? "left" : h === "Sinh viên" ? "left" : "center",
                                color: "var(--neutral-500)",
                                fontWeight: 600,
                                fontSize: "0.7rem",
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                              }}
                            >
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student, i) => (
                        <tr
                          key={student.student_id}
                          style={{ borderBottom: "1px solid var(--border)" }}
                        >
                          <td
                            style={{
                              padding: "10px 8px",
                              color: "var(--neutral-500)",
                              fontSize: "0.8rem",
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {i + 1}
                          </td>
                          <td style={{ padding: "10px 8px" }}>
                            <p
                              style={{
                                fontWeight: 500,
                                fontSize: "0.85rem",
                                color: "var(--neutral-200)",
                              }}
                            >
                              {student.full_name}
                            </p>
                          </td>
                          <td
                            style={{
                              padding: "10px 8px",
                              textAlign: "center",
                              fontSize: "0.8rem",
                              color: "var(--neutral-300)",
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {student.total_quizzes}
                          </td>
                          <td style={{ padding: "10px 8px", textAlign: "center" }}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "2px 10px",
                                borderRadius: 6,
                                background:
                                  student.avg_score >= 60
                                    ? colors.successMuted
                                    : student.avg_score >= 40
                                      ? colors.warningMuted
                                      : colors.dangerMuted,
                                color:
                                  student.avg_score >= 60
                                    ? colors.success
                                    : student.avg_score >= 40
                                      ? colors.warning
                                      : colors.danger,
                                fontWeight: 600,
                                fontSize: "0.8rem",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {student.avg_score}%
                            </span>
                          </td>
                          <td style={{ padding: "10px 8px", textAlign: "center" }}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 6,
                                justifyContent: "center",
                              }}
                            >
                              <div
                                style={{
                                  width: 60,
                                  height: 4,
                                  background: "var(--surface-2)",
                                  borderRadius: 2,
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    height: "100%",
                                    width: `${Math.min(
                                      (student.lectures_accessed /
                                        Math.max(overview?.total_lectures || 1, 1)) *
                                        100,
                                      100
                                    )}%`,
                                    background: colors.primary,
                                    borderRadius: 2,
                                  }}
                                />
                              </div>
                              <span
                                style={{
                                  fontSize: "0.7rem",
                                  color: "var(--neutral-400)",
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {student.lectures_accessed}
                              </span>
                            </div>
                          </td>
                          <td
                            style={{
                              padding: "10px 8px",
                              textAlign: "right",
                              fontSize: "0.75rem",
                              color: "var(--neutral-500)",
                            }}
                          >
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