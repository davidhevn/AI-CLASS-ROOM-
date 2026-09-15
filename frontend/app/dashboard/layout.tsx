import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import Link from "next/link";
import { NotificationProvider } from "@/components/notifications/NotificationProvider";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();

  const role      = profile?.role || "student";
  const fullName  = profile?.full_name || user.email || "User";
  const initial   = fullName.charAt(0).toUpperCase();
  const isAdmin   = role === "admin";
  const isTeacher = role === "teacher" || isAdmin;

  return (
    <NotificationProvider userId={user.id}>
      <div className="db-root">
        {/* Sidebar */}
        <aside className="db-sidebar">
        <div className="db-sidebar-brand">
          <div className="db-sidebar-brand-main">
            <div className="db-sidebar-brand-mark">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
              </svg>
            </div>
            <span className="db-sidebar-brand-name">AI Class Room</span>
          </div>
        </div>

        <nav className="db-nav">
          <p className="db-sidebar-section">Tổng quan</p>
          <Link href="/dashboard" className="db-nav-item" id="nav-home">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            Dashboard
          </Link>

          <p className="db-sidebar-section" style={{ marginTop: 12 }}>
            {isTeacher ? "Giảng dạy" : "Học tập"}
          </p>

          {isTeacher ? (
            <>
              <Link href="/dashboard/lectures" className="db-nav-item" id="nav-lectures">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
                Bài giảng
              </Link>
              <Link href="/dashboard/questions" className="db-nav-item" id="nav-questions">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                Câu hỏi AI
              </Link>
              <Link href="/dashboard/analytics" className="db-nav-item" id="nav-analytics">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="20" x2="18" y2="10"/>
                  <line x1="12" y1="20" x2="12" y2="4"/>
                  <line x1="6" y1="20" x2="6" y2="14"/>
                </svg>
                Thống kê
              </Link>
              {isAdmin && (
                <Link href="/dashboard/admin" className="db-nav-item" id="nav-admin">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  </svg>
                  Quản trị
                </Link>
              )}
              <Link href="/dashboard/profile" className="db-nav-item" id="nav-profile-teacher">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                </svg>
                Hồ sơ cá nhân
              </Link>
            </>
          ) : (
            <>
              <Link href="/dashboard/lectures" className="db-nav-item" id="nav-browse">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
                Bài giảng
              </Link>
              <Link href="/dashboard/quizzes" className="db-nav-item" id="nav-quizzes">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 11 12 14 22 4"/>
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                </svg>
                Kiểm tra
              </Link>
              <Link href="/dashboard/progress" className="db-nav-item" id="nav-progress">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
                  <polyline points="17 6 23 6 23 12"/>
                </svg>
                Tiến độ
              </Link>
              <Link href="/dashboard/flashcards" className="db-nav-item" id="nav-flashcards">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2"/>
                  <path d="M12 8v8M8 12h8"/>
                </svg>
                Flashcard Ôn tập
              </Link>
              <Link href="/dashboard/profile" className="db-nav-item" id="nav-profile-student">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                </svg>
                Hồ sơ cá nhân
              </Link>
            </>
          )}
        </nav>

        <div className="db-sidebar-footer">
          <div className="db-user">
            <div className="db-user-avatar">{initial}</div>
            <div className="db-user-info">
              <p className="db-user-name">{fullName}</p>
              <p className="db-user-role">
                {isAdmin ? "Admin" : isTeacher ? "Giảng viên" : "Sinh viên"}
              </p>
            </div>
            <form action={signOut}>
              <button type="submit" className="db-logout-btn" id="logout-btn" title="Đăng xuất" aria-label="Đăng xuất">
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

      {/* Main content (rendered by each sub-page) */}
      {children}
    </div>
    </NotificationProvider>
  );
}
