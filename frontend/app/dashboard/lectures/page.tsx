import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLectures } from "@/app/actions/lectures";
import Link from "next/link";
import { HeaderActions } from "@/components/dashboard/HeaderActions";

interface Lecture {
  id: string;
  title: string;
  description?: string;
  embedding_status?: string;
  created_at: string;
  profiles?: { full_name?: string } | null;
}

export default async function LecturesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles").select("role").eq("id", user.id).single();

  const role = profile?.role || "student";
  const isTeacher = role === "teacher";
  const lectures = await getLectures();

  return (
    <div className="db-main">
      {/* Topbar */}
      <div className="db-topbar">
        <div>
          <p className="db-topbar-title">Bài giảng</p>
          <p className="db-topbar-subtitle">
            {isTeacher ? "Quản lý bài giảng của bạn" : "Danh sách bài giảng có thể học"}
          </p>
        </div>
        <HeaderActions>
          {isTeacher && (
            <Link href="/dashboard/lectures/new" className="lec-btn-create" id="btn-new-lecture">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              Tạo bài giảng
            </Link>
          )}
        </HeaderActions>
      </div>

      <div className="db-content">
        {lectures.length === 0 ? (
          /* Empty state */
          <div className="lec-empty">
            <div className="lec-empty-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
              </svg>
            </div>
            <h3 className="lec-empty-title">
              {isTeacher ? "Chưa có bài giảng nào" : "Chưa có bài giảng nào được publish"}
            </h3>
            <p className="lec-empty-desc">
              {isTeacher
                ? "Tạo bài giảng đầu tiên và upload tài liệu để bắt đầu."
                : "Giảng viên chưa publish bài giảng nào. Quay lại sau nhé!"}
            </p>
            {isTeacher && (
              <Link href="/dashboard/lectures/new" className="lec-btn-create" id="btn-create-first">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Tạo bài giảng đầu tiên
              </Link>
            )}
          </div>
        ) : (
          /* Lecture grid */
          <div className="lec-grid">
            {lectures.map((lec: Lecture) => (
              <Link
                key={lec.id}
                href={`/dashboard/lectures/${lec.id}`}
                className="lec-card"
                id={`lec-${lec.id}`}
              >
                <div className="lec-card-header">
                  <div className="lec-card-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                    </svg>
                  </div>
                  <span className={`lec-status lec-status--${lec.embedding_status || "pending"}`}>
                    {lec.embedding_status === "done" ? "Sẵn sàng"
                      : lec.embedding_status === "processing" ? "Đang xử lý"
                      : lec.embedding_status === "queued" ? "Đã xếp hàng"
                      : lec.embedding_status === "failed" ? "Lỗi"
                      : "Chờ xử lý"}
                  </span>
                </div>
                <h3 className="lec-card-title">{lec.title}</h3>
                {lec.description && (
                  <p className="lec-card-desc">{lec.description}</p>
                )}
                <div className="lec-card-footer">
                  <span className="lec-card-meta">
                    {lec.profiles?.full_name || ""}
                  </span>
                  <span className="lec-card-meta">
                    {new Date(lec.created_at).toLocaleDateString("vi-VN")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
