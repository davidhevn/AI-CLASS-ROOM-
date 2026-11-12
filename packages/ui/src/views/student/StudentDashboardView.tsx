"use client";

import { useState } from "react";
import {
  formatLocaleTag,
  Link,
  useAuth,
  useLocale,
  useRouter,
} from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast, Toast } from "../../components/notebook/Toast";

export function StudentDashboardView() {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();

  const [joinCode, setJoinCode] = useState("");

  const summaryQ = trpc.classroom.studentDashboardSummary.useQuery(undefined, {
    enabled: !!auth.user,
  });
  const classesQ = trpc.classroom.listEnrolledClasses.useQuery(undefined, {
    enabled: !!auth.user,
  });

  const joinMut = trpc.classroom.joinByCode.useMutation({
    onSuccess: (res) => {
      utils.classroom.listEnrolledClasses.invalidate();
      utils.classroom.studentDashboardSummary.invalidate();
      setJoinCode("");
      showToast(
        en ? `Joined class "${res.title}"` : `Đã tham gia lớp "${res.title}"`,
      );
      router.push(`/student/classes/${res.notebookId}`);
    },
    onError: (e) => showToast(e.message),
  });

  const leaveMut = trpc.classroom.leaveClass.useMutation({
    onSuccess: () => {
      utils.classroom.listEnrolledClasses.invalidate();
      utils.classroom.studentDashboardSummary.invalidate();
      showToast(en ? "Left class" : "Đã rời khỏi lớp học");
    },
    onError: (e) => showToast(e.message),
  });

  const stats = summaryQ.data?.stats ?? {
    classCount: 0,
    pendingExamCount: 0,
    avgPercent: null as number | null,
  };
  const pendingExams = summaryQ.data?.pendingExams ?? [];
  const recentAttempts = summaryQ.data?.recentAttempts ?? [];
  const classes = classesQ.data ?? [];

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      showToast(
        en ? "Please enter a valid class join code." : "Vui lòng nhập mã lớp hợp lệ.",
      );
      return;
    }
    joinMut.mutate({ code: cleaned, via: "code" });
  }

  return (
    <main className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 py-8 space-y-8">
      {/* Temporary Password Reminder */}
      {auth.user?.mustChangePassword && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-amber-600 dark:text-amber-300 text-xl mt-0.5">
              key
            </span>
            <div>
              <p className="text-sm font-semibold text-fg">
                {en
                  ? "You are using a temporary password"
                  : "Bạn đang đăng nhập bằng mật khẩu tạm thời"}
              </p>
              <p className="text-xs text-fg-muted">
                {en
                  ? "Please change your password in Profile settings to secure your account."
                  : "Hãy đổi sang mật khẩu riêng của bạn trong phần Hồ sơ để bảo mật tài khoản."}
              </p>
            </div>
          </div>
          <Link
            href="/settings/profile"
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 text-center"
          >
            {en ? "Change Password" : "Đổi mật khẩu ngay"}
          </Link>
        </div>
      )}

      {/* Header + Join by Code */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6 items-start">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400 mb-1">
            {en ? "STUDENT PORTAL" : "CỔNG HỌC TẬP SINH VIÊN"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-fg">
            {en
              ? `Hello, ${auth.user?.name || "Student"}`
              : `Xin chào, ${auth.user?.name || "Sinh viên"}`}
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            {en
              ? "Study published materials, ask the AI tutor, and complete your class exams."
              : "Xem tài liệu giảng viên mở, hỏi đáp cùng Gia sư AI và làm bài kiểm tra trực tuyến."}
          </p>

          {/* KPIs */}
          <div className="grid grid-cols-3 gap-3 mt-6">
            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <p className="text-2xl font-bold text-fg">{stats.classCount}</p>
              <p className="text-xs text-fg-muted mt-1">
                {en ? "Enrolled Classes" : "Lớp đang học"}
              </p>
            </div>
            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats.pendingExamCount}
              </p>
              <p className="text-xs text-fg-muted mt-1">
                {en ? "Pending Exams" : "Bài thi chưa làm"}
              </p>
            </div>
            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.avgPercent !== null ? `${stats.avgPercent}%` : "—"}
              </p>
              <p className="text-xs text-fg-muted mt-1">
                {en ? "Avg Score" : "Điểm trung bình"}
              </p>
            </div>
          </div>
        </div>

        {/* Join Class Card */}
        <form
          onSubmit={handleJoinSubmit}
          className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-3 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                login
              </span>
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg">
                {en ? "Join a Class" : "Tham gia lớp học mới"}
              </h2>
              <p className="text-xs text-fg-muted">
                {en
                  ? "Enter the 8-character code from your teacher"
                  : "Nhập mã lớp học gồm 8 ký tự do giáo viên cung cấp"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="VD: AB12CD34"
              maxLength={12}
              className="flex-1 text-sm font-mono uppercase tracking-widest px-3.5 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
            />
            <button
              type="submit"
              disabled={joinMut.isPending || !joinCode.trim()}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 shrink-0"
            >
              {joinMut.isPending
                ? en
                  ? "Joining..."
                  : "Đang vào..."
                : en
                  ? "Join Class"
                  : "Tham gia"}
            </button>
          </div>
        </form>
      </div>

      {/* Pending Exams */}
      {pendingExams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-fg-muted flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-amber-500">
              assignment
            </span>
            {en ? "Upcoming & Pending Exams" : "Bài kiểm tra cần hoàn thành"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingExams.map((ex) => (
              <div
                key={ex.id}
                className="rounded-2xl border border-amber-500/30 bg-surface p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="text-[11px] font-semibold text-fg-accent">
                    {ex.classTitle}
                  </span>
                  <h3 className="text-sm font-bold text-fg mt-0.5">
                    {ex.title}
                  </h3>
                  <p className="text-xs text-fg-muted mt-1">
                    {ex.durationMinutes} {en ? "minutes" : "phút"} ·{" "}
                    {ex.questionCount} {en ? "questions" : "câu hỏi"}
                    {ex.dueAt
                      ? ` · ${en ? "Due" : "Hạn"}: ${new Date(ex.dueAt).toLocaleDateString(formatLocaleTag(locale))}`
                      : ""}
                  </p>
                </div>
                <Link
                  href={`/student/classes/${ex.notebookId}?tab=exams&exam=${ex.id}`}
                  className="py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold text-center"
                >
                  {en ? "Start Exam" : "Làm bài ngay"}
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Enrolled Classes */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-fg-muted flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-fg-accent">
            menu_book
          </span>
          {en ? "My Enrolled Classes" : "Các lớp học đã tham gia"}
        </h2>

        {classesQ.isPending ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {["s1", "s2", "s3"].map((k) => (
              <div
                key={k}
                className="h-44 rounded-2xl bg-surface border border-border-subtle animate-pulse"
              />
            ))}
          </div>
        ) : classes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-subtle bg-surface/50 p-10 text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-fg-muted">
              school
            </span>
            <p className="text-sm font-medium text-fg-secondary">
              {en
                ? "You have not joined any classes yet"
                : "Bạn chưa tham gia lớp học nào"}
            </p>
            <p className="text-xs text-fg-muted">
              {en
                ? "Ask your teacher for a class join code or invite link above."
                : "Hãy nhập mã lớp học ở khung bên trên hoặc mở link mời từ giáo viên."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {classes.map((c) => (
              <div
                key={c.notebookId}
                className="rounded-2xl border border-border-subtle bg-surface p-5 flex flex-col justify-between gap-4 hover:border-emerald-500/40 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/student/classes/${c.notebookId}`}
                      className="text-base font-bold text-fg hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors line-clamp-2"
                    >
                      {c.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            en
                              ? `Leave class "${c.title}"?`
                              : `Bạn muốn rời khỏi lớp "${c.title}"?`,
                          )
                        ) {
                          leaveMut.mutate({ notebookId: c.notebookId });
                        }
                      }}
                      className="p-1 rounded-lg text-fg-muted hover:text-red-500 hover:bg-danger/10 shrink-0"
                      title={en ? "Leave class" : "Rời lớp học"}
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        logout
                      </span>
                    </button>
                  </div>
                  <p className="text-xs text-fg-accent font-medium">
                    {en ? "Teacher: " : "Giảng viên: "}
                    {c.teacherName}
                  </p>
                  {c.description && (
                    <p className="text-xs text-fg-muted line-clamp-2">
                      {c.description}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 text-[11px] text-fg-muted pt-1">
                    <span className="px-2 py-0.5 rounded-full bg-elevated">
                      {c.sources} {en ? "materials" : "tài liệu"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-elevated">
                      {c.studios} {en ? "studio" : "học liệu"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-elevated">
                      {c.exams} {en ? "exams" : "bài thi"}
                    </span>
                  </div>
                </div>
                <Link
                  href={`/student/classes/${c.notebookId}`}
                  className="w-full py-2.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>{en ? "Enter Class" : "Vào lớp học"}</span>
                  <span className="material-symbols-outlined text-[16px]">
                    arrow_forward
                  </span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Grades */}
      {recentAttempts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-fg-muted flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-emerald-500">
              grading
            </span>
            {en ? "Recent Exam Results" : "Kết quả kiểm tra gần đây"}
          </h2>
          <div className="rounded-2xl border border-border-subtle bg-surface overflow-hidden">
            <div className="divide-y divide-border-subtle">
              {recentAttempts.map((a) => (
                <div
                  key={a.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-fg truncate">
                      {a.examTitle}
                    </p>
                    <p className="text-fg-muted truncate">
                      {a.classTitle} ·{" "}
                      <span suppressHydrationWarning>
                        {new Date(a.completedAt).toLocaleDateString(
                          formatLocaleTag(locale),
                        )}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                      {a.score}/{a.maxScore} ({a.percent}%)
                    </span>
                    <Link
                      href={`/student/classes/${a.notebookId}?tab=exams`}
                      className="text-fg-accent hover:underline font-medium"
                    >
                      {en ? "View" : "Xem"}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <Toast />
    </main>
  );
}
