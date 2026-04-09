import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Get user profile from DB
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const role = profile?.role || "student";
  const fullName = profile?.full_name || user.email;

  return (
    <div className="dashboard">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="sidebar-logo-icon">🎓</span>
          <span className="sidebar-logo-text">AI Class Room</span>
        </div>

        <nav className="sidebar-nav">
          <a href="/dashboard" className="sidebar-link sidebar-link--active" id="nav-dashboard">
            <span className="sidebar-link-icon">🏠</span>
            Tổng quan
          </a>
          {role === "teacher" && (
            <>
              <a href="/dashboard/lectures" className="sidebar-link" id="nav-lectures">
                <span className="sidebar-link-icon">📖</span>
                Bài giảng
              </a>
              <a href="/dashboard/questions" className="sidebar-link" id="nav-questions">
                <span className="sidebar-link-icon">❓</span>
                Câu hỏi AI
              </a>
              <a href="/dashboard/analytics" className="sidebar-link" id="nav-analytics">
                <span className="sidebar-link-icon">📊</span>
                Thống kê
              </a>
            </>
          )}
          {role === "student" && (
            <>
              <a href="/dashboard/lectures" className="sidebar-link" id="nav-student-lectures">
                <span className="sidebar-link-icon">📚</span>
                Bài giảng
              </a>
              <a href="/dashboard/quizzes" className="sidebar-link" id="nav-quizzes">
                <span className="sidebar-link-icon">📝</span>
                Kiểm tra
              </a>
              <a href="/dashboard/progress" className="sidebar-link" id="nav-progress">
                <span className="sidebar-link-icon">📈</span>
                Tiến độ
              </a>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {fullName?.charAt(0).toUpperCase()}
            </div>
            <div className="sidebar-user-info">
              <p className="sidebar-user-name">{fullName}</p>
              <p className="sidebar-user-role">
                {role === "teacher" ? "Giảng viên" : "Sinh viên"}
              </p>
            </div>
          </div>
          <form action={signOut}>
            <button type="submit" className="sidebar-logout" id="logout-btn" title="Đăng xuất">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="dashboard-main">
        {/* Header */}
        <header className="dashboard-header">
          <div>
            <h1 className="dashboard-title">
              Xin chào, {fullName?.split(" ").pop()}! 👋
            </h1>
            <p className="dashboard-subtitle">
              {role === "teacher"
                ? "Quản lý bài giảng và theo dõi sinh viên của bạn"
                : "Tiếp tục hành trình học tập của bạn"}
            </p>
          </div>
          <div className="dashboard-badge">
            {role === "teacher" ? "🏫 Giảng viên" : "📚 Sinh viên"}
          </div>
        </header>

        {/* Stats Cards */}
        <div className="stats-grid">
          {role === "teacher" ? (
            <>
              <div className="stat-card stat-card--blue" id="stat-lectures">
                <div className="stat-icon">📖</div>
                <div className="stat-value">0</div>
                <div className="stat-label">Bài giảng</div>
              </div>
              <div className="stat-card stat-card--purple" id="stat-questions">
                <div className="stat-icon">❓</div>
                <div className="stat-value">0</div>
                <div className="stat-label">Câu hỏi AI</div>
              </div>
              <div className="stat-card stat-card--green" id="stat-students">
                <div className="stat-icon">👥</div>
                <div className="stat-value">0</div>
                <div className="stat-label">Sinh viên</div>
              </div>
              <div className="stat-card stat-card--orange" id="stat-quizzes">
                <div className="stat-icon">📝</div>
                <div className="stat-value">0</div>
                <div className="stat-label">Quiz đã tạo</div>
              </div>
            </>
          ) : (
            <>
              <div className="stat-card stat-card--blue" id="stat-completed">
                <div className="stat-icon">✅</div>
                <div className="stat-value">0</div>
                <div className="stat-label">Bài đã học</div>
              </div>
              <div className="stat-card stat-card--purple" id="stat-quizzes-done">
                <div className="stat-icon">📝</div>
                <div className="stat-value">0</div>
                <div className="stat-label">Quiz đã làm</div>
              </div>
              <div className="stat-card stat-card--green" id="stat-avg-score">
                <div className="stat-icon">⭐</div>
                <div className="stat-value">—</div>
                <div className="stat-label">Điểm TB</div>
              </div>
              <div className="stat-card stat-card--orange" id="stat-streak">
                <div className="stat-icon">🔥</div>
                <div className="stat-value">0</div>
                <div className="stat-label">Ngày liên tiếp</div>
              </div>
            </>
          )}
        </div>

        {/* Quick Actions */}
        <div className="quick-actions">
          <h2 className="section-title">Thao tác nhanh</h2>
          <div className="action-grid">
            {role === "teacher" ? (
              <>
                <button className="action-card" id="action-new-lecture">
                  <span className="action-icon">➕</span>
                  <span className="action-label">Tạo bài giảng mới</span>
                  <span className="action-desc">Upload PDF/Video và sinh câu hỏi AI</span>
                  <span className="action-badge action-badge--soon">Phase 5</span>
                </button>
                <button className="action-card" id="action-gen-questions">
                  <span className="action-icon">🤖</span>
                  <span className="action-label">Sinh câu hỏi AI</span>
                  <span className="action-desc">Tự động tạo câu hỏi từ bài giảng</span>
                  <span className="action-badge action-badge--soon">Phase 6</span>
                </button>
                <button className="action-card" id="action-create-video">
                  <span className="action-icon">🎬</span>
                  <span className="action-label">Tạo video bài giảng</span>
                  <span className="action-desc">AI Lip-sync từ kịch bản + ảnh</span>
                  <span className="action-badge action-badge--soon">Phase 9</span>
                </button>
              </>
            ) : (
              <>
                <button className="action-card" id="action-browse-lectures">
                  <span className="action-icon">🔍</span>
                  <span className="action-label">Xem bài giảng</span>
                  <span className="action-desc">Khám phá các bài học mới</span>
                  <span className="action-badge action-badge--soon">Phase 5</span>
                </button>
                <button className="action-card" id="action-take-quiz">
                  <span className="action-icon">📝</span>
                  <span className="action-label">Làm bài kiểm tra</span>
                  <span className="action-desc">Quiz AI với phản hồi tức thì</span>
                  <span className="action-badge action-badge--soon">Phase 8</span>
                </button>
                <button className="action-card" id="action-ask-ai">
                  <span className="action-icon">💬</span>
                  <span className="action-label">Hỏi AI trợ giảng</span>
                  <span className="action-desc">Chat hỏi-đáp theo nội dung bài học</span>
                  <span className="action-badge action-badge--soon">Phase 7</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Coming Soon Banner */}
        <div className="coming-soon-banner">
          <span className="coming-soon-icon">🚀</span>
          <div>
            <p className="coming-soon-title">Hệ thống đang được phát triển</p>
            <p className="coming-soon-desc">
              Auth Module hoàn thành. Tiếp theo: Dashboard & Upload (Phase 5) →
              Sinh câu hỏi AI (Phase 6) → RAG Chatbot (Phase 7)
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
