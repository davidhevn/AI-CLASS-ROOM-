import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { getDashboardAnalytics } from "@/app/actions/analytics";

export default async function DashboardPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles").select("role, full_name").eq("id", user.id).single();

  const role      = profile?.role || "student";
  const fullName  = profile?.full_name || user.email || "User";
  const isTeacher = role === "teacher";

  let analyticsData: Record<string, number | string | undefined> = {};
  try {
    const res = await getDashboardAnalytics();
    if (res.success && res.data) {
      analyticsData = res.data;
    }
  } catch {
    //
  }

  return (
    <main className="db-main">
      {/* Top bar */}
      <div className="db-topbar">
        <div>
          <p className="db-topbar-title">Xin chào, {fullName.split(" ").pop()}</p>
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
                <div className="db-stat-value">{analyticsData.total_lectures || 0}</div>
                <div className="db-stat-trend">Tổng số bài giảng đã tạo</div>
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
                <div className="db-stat-value">{analyticsData.total_questions || 0}</div>
                <div className="db-stat-trend">Đã sinh tự động</div>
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
                <div className="db-stat-value">{analyticsData.total_students || 0}</div>
                <div className="db-stat-trend">Học viên tham gia</div>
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
                <div className="db-stat-value">{analyticsData.total_quizzes || 0}</div>
                <div className="db-stat-trend">Tổng số đề thi</div>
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
                <div className="db-stat-value">{analyticsData.completed_lectures || 0}</div>
                <div className="db-stat-trend">Tiếp tục học tập</div>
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
                <div className="db-stat-value">{analyticsData.total_quizzes_done || 0}</div>
                <div className="db-stat-trend">Đã nộp bài</div>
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
                <div className="db-stat-value">{analyticsData.avg_score !== undefined ? `${analyticsData.avg_score}/10` : '—'}</div>
                <div className="db-stat-trend">{analyticsData.avg_score ? "Kết quả học tập" : "Chưa có dữ liệu"}</div>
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
                <div className="db-stat-value">{analyticsData.streak_days || 0}</div>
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
              <Link href="/dashboard/lectures/new" className="db-action" id="action-new-lecture">
                <div className="db-action-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                </div>
                <p className="db-action-name">Tạo bài giảng mới</p>
                <p className="db-action-desc">Upload PDF và cấu hình nội dung bài giảng</p>
              </Link>
              <Link href="/dashboard/lectures" className="db-action" id="action-manage-lec">
                <div className="db-action-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                  </svg>
                </div>
                <p className="db-action-name">Quản lý bài giảng</p>
                <p className="db-action-desc">Xem, sửa và upload tài liệu cho bài giảng</p>
              </Link>
              <button className="db-action" id="action-gen-q">
                <div className="db-action-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                  </svg>
                </div>
                <p className="db-action-name">Sinh câu hỏi AI</p>
                <p className="db-action-desc">Tự động tạo câu hỏi theo Bloom Taxonomy</p>
                <span className="db-action-tag">Phase 6</span>
              </button>
            </>
          ) : (
            <>
              <Link href="/dashboard/lectures" className="db-action" id="action-browse">
                <div className="db-action-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                  </svg>
                </div>
                <p className="db-action-name">Khám phá bài giảng</p>
                <p className="db-action-desc">Xem và học các bài giảng từ giảng viên</p>
              </Link>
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
            <p className="db-notice-title">Phase 10: Tích hợp hệ thống đang triển khai</p>
            <p className="db-notice-desc">
              Các tính năng cốt lõi (Phase 5 đến Phase 9) đã hoàn thành. Tiếp theo sẽ tập trung vào Dashboard Learning Analytics và Tích hợp LMS.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
