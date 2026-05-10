import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLectures } from "@/app/actions/lectures";
import Link from "next/link";

export const runtime = "edge";

export default async function DashboardPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles").select("role, full_name").eq("id", user.id).single();

  const role      = profile?.role || "student";
  const fullName  = profile?.full_name || user.email || "User";
  const isTeacher = role === "teacher";

  // Lấy dữ liệu thống kê thực tế từ DB
  let lectureCount = 0;
  let questionCount = 0;
  let studentCount = 0;
  let quizCount = 0;
  let completedQuizCount = 0;
  let avgScore: number | null = null;

  try {
    const lectures = await getLectures();
    lectureCount = Array.isArray(lectures) ? lectures.length : 0;
  } catch (err) {
    console.error("Dashboard failed to fetch lectures:", err);
  }

  try {
    if (isTeacher) {
      // Đếm tổng câu hỏi của giảng viên (qua lectures)
      const { count: qCount } = await supabase
        .from("questions")
        .select("id, lectures!inner(teacher_id)", { count: "exact", head: true })
        .eq("lectures.teacher_id", user.id);
      questionCount = qCount || 0;

      // Đếm tổng sinh viên (unique students đã làm quiz)
      const { data: sessionData } = await supabase
        .from("quiz_sessions")
        .select("student_id");
      const uniqueStudents = new Set((sessionData || []).map((s: { student_id: string }) => s.student_id));
      studentCount = uniqueStudents.size;

      // Đếm quiz
      const { count: quizC } = await supabase
        .from("quizzes")
        .select("id", { count: "exact", head: true });
      quizCount = quizC || 0;
    } else {
      // Student stats
      const { count: doneQuiz } = await supabase
        .from("quiz_sessions")
        .select("id", { count: "exact", head: true })
        .eq("student_id", user.id)
        .eq("status", "completed");
      completedQuizCount = doneQuiz || 0;

      // Điểm trung bình
      const { data: scores } = await supabase
        .from("quiz_sessions")
        .select("score")
        .eq("student_id", user.id)
        .eq("status", "completed")
        .not("score", "is", null);
      if (scores && scores.length > 0) {
        const total = scores.reduce((sum: number, s: { score: number }) => sum + Number(s.score), 0);
        avgScore = Math.round((total / scores.length) * 10) / 10;
      }
    }
  } catch (err) {
    console.error("Dashboard stats error:", err);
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
                <div className="db-stat-value">{lectureCount}</div>
                <div className="db-stat-trend">
                   {lectureCount > 0 ? `Đang có ${lectureCount} bài giảng` : "Bắt đầu tạo bài giảng đầu tiên"}
                </div>
              </div>
              <div className="db-stat" id="stat-questions">
                <div className="db-stat-header">
                  <span className="db-stat-label">NGÂN HÀNG CÂU HỎI</span>
                  <span className="db-stat-icon db-stat-icon-indigo">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                      <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                  </span>
                </div>
                <div className="db-stat-value">{questionCount}</div>
                <div className="db-stat-trend">{questionCount > 0 ? `${questionCount} câu hỏi đã tạo` : "Chưa có câu hỏi"}</div>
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
                <div className="db-stat-value">{studentCount}</div>
                <div className="db-stat-trend">{studentCount > 0 ? `${studentCount} sinh viên đã tham gia` : "Chưa có sinh viên"}</div>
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
                <div className="db-stat-value">{quizCount}</div>
                <div className="db-stat-trend">{quizCount > 0 ? `${quizCount} đề thi đã tạo` : "Chưa có đề thi"}</div>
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
                <div className="db-stat-value">{completedQuizCount}</div>
                <div className="db-stat-trend">{completedQuizCount > 0 ? `Đã hoàn thành ${completedQuizCount} bài` : "Chưa làm bài nào"}</div>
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
                <div className="db-stat-value">{avgScore !== null ? avgScore : "—"}</div>
                <div className="db-stat-trend">{avgScore !== null ? `Điểm trung bình: ${avgScore}` : "Chưa có dữ liệu"}</div>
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
              <div className="db-action db-action-disabled" id="action-gen-q">
                <div className="db-action-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                  </svg>
                </div>
                <p className="db-action-name">Sinh câu hỏi tự động</p>
                <p className="db-action-desc">Tạo nhanh bộ câu hỏi theo nội dung bài giảng</p>
                <span className="db-action-tag">Sắp có</span>
              </div>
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
              <div className="db-action db-action-disabled" id="action-quiz">
                <div className="db-action-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 11 12 14 22 4"/>
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                  </svg>
                </div>
                <p className="db-action-name">Làm bài kiểm tra</p>
                <p className="db-action-desc">Kiểm tra kiến thức và xem phản hồi chi tiết</p>
                <span className="db-action-tag">Sắp có</span>
              </div>
              <div className="db-action db-action-disabled" id="action-chat">
                <div className="db-action-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                  </svg>
                </div>
                <p className="db-action-name">Hỏi đáp theo bài học</p>
                <p className="db-action-desc">Trao đổi nhanh dựa trên nội dung đã học</p>
                <span className="db-action-tag">Sắp có</span>
              </div>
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
            <p className="db-notice-title">Hệ thống đang sẵn sàng</p>
            <p className="db-notice-desc">
              Phân hệ Bài giảng đã hoạt động ổn định. Bạn có thể tạo bài giảng và tải tài liệu PDF ngay.
              Một số tính năng nâng cao đang được hoàn thiện và sẽ cập nhật trong các bản tiếp theo.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
