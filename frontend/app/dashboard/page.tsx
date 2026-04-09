import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";

export default async function DashboardPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const role     = profile?.role || "student";
  const fullName = profile?.full_name || user.email || "User";
  const initial  = fullName.charAt(0).toUpperCase();
  const isTeacher = role === "teacher";

  return (
    <div className="db-root">
      {/* Sidebar */}
      <aside className="db-sidebar">
        <div className="db-sidebar-brand">
          <div className="db-sidebar-brand-mark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
            </svg>
          </div>
          <span className="db-sidebar-brand-name">AI Class Room</span>
        </div>

        <nav className="db-nav">
          <p className="db-sidebar-section">Tổng quan</p>

          <a href="/dashboard" className="db-nav-item active" id="nav-home">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            Dashboard
          </a>

          <p className="db-sidebar-section" style={{marginTop: 12}}>
            {isTeacher ? "Giảng dạy" : "Học tập"}
          </p>

          {isTeacher ? (
            <>
              <a href="/dashboard/lectures" className="db-nav-item" id="nav-lectures">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
                Bài giảng
              </a>
              <a href="/dashboard/questions" className="db-nav-item" id="nav-questions">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                Câu hỏi AI
              </a>
              <a href="/dashboard/analytics" className="db-nav-item" id="nav-analytics">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="20" x2="18" y2="10"/>
                  <line x1="12" y1="20" x2="12" y2="4"/>
                  <line x1="6" y1="20" x2="6" y2="14"/>
                </svg>
                Thống kê
              </a>
            </>
          ) : (
            <>
              <a href="/dashboard/lectures" className="db-nav-item" id="nav-browse">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
                Bài giảng
              </a>
              <a href="/dashboard/quizzes" className="db-nav-item" id="nav-quizzes">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 11 12 14 22 4"/>
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                </svg>
                Kiểm tra
              </a>
              <a href="/dashboard/progress" className="db-nav-item" id="nav-progress">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
                  <polyline points="17 6 23 6 23 12"/>
                </svg>
                Tiến độ
              </a>
            </>
          )}
        </nav>

        <div className="db-sidebar-footer">
          <div className="db-user">
            <div className="db-user-avatar">{initial}</div>
            <div className="db-user-info">
              <p className="db-user-name">{fullName}</p>
              <p className="db-user-role">{isTeacher ? "Giảng viên" : "Sinh viên"}</p>
            </div>
            <form action={signOut}>
              <button type="submit" className="db-logout-btn" id="logout-btn" title="Đăng xuất">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                  <polyline points="16 17 21 12 16 7"/>
                  <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="db-main">
        {/* Top bar */}
        <div className="db-topbar">
          <div>
            <p className="db-topbar-title">
              Xin chào, {fullName.split(" ").pop()}
            </p>
            <p className="db-topbar-subtitle">
              {isTeacher ? "Quản lý bài giảng và theo dõi tiến độ sinh viên" : "Tiếp tục hành trình học tập của bạn"}
            </p>
          </div>
          <div className="db-role-tag">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            {isTeacher ? "Giảng viên" : "Sinh viên"}
          </div>
        </div>

        {/* Content */}
        <div className="db-content">
          {/* Stats */}
          <div className="db-stats">
            {isTeacher ? (
              <>
                <div className="db-stat" id="stat-lectures">
                  <div className="db-stat-header">
                    <span className="db-stat-label">BÀI GIẢNG</span>
                    <span className="db-stat-icon db-stat-icon-blue">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">0</div>
                  <div className="db-stat-trend">Chưa có bài giảng nào</div>
                </div>
                <div className="db-stat" id="stat-questions">
                  <div className="db-stat-header">
                    <span className="db-stat-label">CÂU HỎI AI</span>
                    <span className="db-stat-icon db-stat-icon-indigo">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">0</div>
                  <div className="db-stat-trend">Chưa sinh câu hỏi</div>
                </div>
                <div className="db-stat" id="stat-students">
                  <div className="db-stat-header">
                    <span className="db-stat-label">SINH VIÊN</span>
                    <span className="db-stat-icon db-stat-icon-green">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                        <circle cx="9" cy="7" r="4"/>
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                        <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">0</div>
                  <div className="db-stat-trend">Chưa có sinh viên</div>
                </div>
                <div className="db-stat" id="stat-quizzes">
                  <div className="db-stat-header">
                    <span className="db-stat-label">QUIZ</span>
                    <span className="db-stat-icon db-stat-icon-amber">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 11 12 14 22 4"/>
                        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">0</div>
                  <div className="db-stat-trend">Chưa tạo quiz</div>
                </div>
              </>
            ) : (
              <>
                <div className="db-stat" id="stat-completed">
                  <div className="db-stat-header">
                    <span className="db-stat-label">BÀI ĐÃ HỌC</span>
                    <span className="db-stat-icon db-stat-icon-blue">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">0</div>
                  <div className="db-stat-trend">Bắt đầu học ngay</div>
                </div>
                <div className="db-stat" id="stat-done-quiz">
                  <div className="db-stat-header">
                    <span className="db-stat-label">QUIZ ĐÃ LÀM</span>
                    <span className="db-stat-icon db-stat-icon-indigo">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 11 12 14 22 4"/>
                        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">0</div>
                  <div className="db-stat-trend">Chưa làm bài nào</div>
                </div>
                <div className="db-stat" id="stat-score">
                  <div className="db-stat-header">
                    <span className="db-stat-label">ĐIỂM TRUNG BÌNH</span>
                    <span className="db-stat-icon db-stat-icon-green">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
                        <polyline points="17 6 23 6 23 12"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">—</div>
                  <div className="db-stat-trend">Chưa có dữ liệu</div>
                </div>
                <div className="db-stat" id="stat-streak">
                  <div className="db-stat-header">
                    <span className="db-stat-label">NGÀY LIÊN TIẾP</span>
                    <span className="db-stat-icon db-stat-icon-amber">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <polyline points="12 6 12 12 16 14"/>
                      </svg>
                    </span>
                  </div>
                  <div className="db-stat-value">0</div>
                  <div className="db-stat-trend">Học mỗi ngày</div>
                </div>
              </>
            )}
          </div>

          {/* Quick actions */}
          <p className="db-section-title">Thao tác nhanh</p>
          <div className="db-actions-grid">
            {isTeacher ? (
              <>
                <button className="db-action" id="action-new-lecture">
                  <div className="db-action-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                    </svg>
                  </div>
                  <p className="db-action-name">Tạo bài giảng mới</p>
                  <p className="db-action-desc">Upload PDF/Video và cấu hình nội dung bài giảng</p>
                  <span className="db-action-tag">Phase 5</span>
                </button>
                <button className="db-action" id="action-gen-q">
                  <div className="db-action-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                      <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                  </div>
                  <p className="db-action-name">Sinh câu hỏi AI</p>
                  <p className="db-action-desc">Tự động tạo câu hỏi theo Bloom Taxonomy</p>
                  <span className="db-action-tag">Phase 6</span>
                </button>
                <button className="db-action" id="action-video">
                  <div className="db-action-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="23 7 16 12 23 17 23 7"/>
                      <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
                    </svg>
                  </div>
                  <p className="db-action-name">Tạo video bài giảng</p>
                  <p className="db-action-desc">AI Lip-sync từ kịch bản và ảnh giảng viên</p>
                  <span className="db-action-tag">Phase 9</span>
                </button>
              </>
            ) : (
              <>
                <button className="db-action" id="action-browse">
                  <div className="db-action-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                    </svg>
                  </div>
                  <p className="db-action-name">Khám phá bài giảng</p>
                  <p className="db-action-desc">Xem và học các bài giảng từ giảng viên</p>
                  <span className="db-action-tag">Phase 5</span>
                </button>
                <button className="db-action" id="action-quiz">
                  <div className="db-action-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 11 12 14 22 4"/>
                      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                    </svg>
                  </div>
                  <p className="db-action-name">Làm bài kiểm tra</p>
                  <p className="db-action-desc">Kiểm tra kiến thức với phản hồi AI tức thì</p>
                  <span className="db-action-tag">Phase 8</span>
                </button>
                <button className="db-action" id="action-chat">
                  <div className="db-action-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                  </div>
                  <p className="db-action-name">Hỏi AI trợ giảng</p>
                  <p className="db-action-desc">Hỏi-đáp thông minh theo ngữ cảnh bài học</p>
                  <span className="db-action-tag">Phase 7</span>
                </button>
              </>
            )}
          </div>

          {/* Notice */}
          <div className="db-notice">
            <div className="db-notice-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <div>
              <p className="db-notice-title">Hệ thống đang trong giai đoạn phát triển</p>
              <p className="db-notice-desc">
                Auth Module hoàn thành. Tiếp theo: Upload &amp; Dashboard (Phase 5) →
                Sinh câu hỏi Bloom AI (Phase 6) → RAG Chatbot (Phase 7) → Quiz Engine (Phase 8)
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
