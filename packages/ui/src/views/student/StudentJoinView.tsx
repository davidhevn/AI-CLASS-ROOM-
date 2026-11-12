"use client";

import { useState } from "react";
import { Link, useLocale, useRouter } from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast, Toast } from "../../components/notebook/Toast";

type Props = {
  initialCode?: string;
};

export function StudentJoinView({ initialCode = "" }: Props) {
  const router = useRouter();
  const { locale } = useLocale();
  const en = locale === "en";

  const [codeInput, setCodeInput] = useState(initialCode.trim().toUpperCase());
  const [activeCode, setActiveCode] = useState(initialCode.trim().toUpperCase());

  const previewQ = trpc.classroom.previewByCode.useQuery(
    { code: activeCode },
    { enabled: activeCode.length >= 4, retry: false },
  );

  const joinMut = trpc.classroom.joinByCode.useMutation({
    onSuccess: (res) => {
      showToast(
        en ? `Joined "${res.title}"` : `Đã tham gia lớp "${res.title}"`,
      );
      router.replace(`/student/classes/${res.notebookId}`);
    },
    onError: (e) => showToast(e.message),
  });

  const preview = previewQ.data;

  return (
    <main className="max-w-lg mx-auto px-4 py-14">
      <div className="rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">school</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-fg">
              {en ? "Join Class via Invite" : "Tham gia lớp học"}
            </h1>
            <p className="text-xs text-fg-muted">
              {en
                ? "Verify the class details before joining"
                : "Kiểm tra thông tin lớp học trước khi xác nhận tham gia"}
            </p>
          </div>
        </div>

        {/* Manual code entry / switcher */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveCode(codeInput.trim().toUpperCase());
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="AB12CD34"
            maxLength={12}
            className="flex-1 text-sm font-mono uppercase tracking-widest px-3.5 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl border border-border-subtle bg-elevated hover:bg-accent-soft text-xs font-semibold"
          >
            {en ? "Check Code" : "Kiểm tra"}
          </button>
        </form>

        {/* Preview state */}
        {activeCode.length >= 4 && previewQ.isPending && (
          <div className="py-6 text-center text-sm text-fg-muted">
            {en ? "Looking up class..." : "Đang tìm thông tin lớp học..."}
          </div>
        )}

        {activeCode.length >= 4 && previewQ.isError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-600 dark:text-red-300">
            {previewQ.error.message}
          </div>
        )}

        {preview && (
          <div className="rounded-2xl border border-border-subtle bg-elevated p-5 space-y-4">
            <div>
              <p className="text-xs font-semibold text-fg-accent">
                {en ? "Teacher: " : "Giảng viên: "}
                {preview.teacherName}
              </p>
              <h2 className="text-lg font-bold text-fg mt-0.5">
                {preview.title}
              </h2>
              {preview.description && (
                <p className="text-xs text-fg-muted mt-1.5">
                  {preview.description}
                </p>
              )}
            </div>

            {preview.alreadyEnrolled ? (
              <div className="space-y-3">
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {en
                    ? "You are already enrolled in this class."
                    : "Bạn đã tham gia lớp học này rồi."}
                </p>
                <Link
                  href={`/student/classes/${preview.id}`}
                  className="block w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold text-center"
                >
                  {en ? "Open Class" : "Vào lớp học ngay"}
                </Link>
              </div>
            ) : !preview.isEnrollmentOpen ? (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-700 dark:text-amber-300">
                {en
                  ? "This class is currently closed to new enrollments."
                  : "Lớp học này hiện đã khoá đăng ký mới. Vui lòng liên hệ giảng viên."}
              </div>
            ) : (
              <button
                type="button"
                disabled={joinMut.isPending}
                onClick={() =>
                  joinMut.mutate({
                    code: activeCode,
                    via: initialCode ? "invite_link" : "code",
                  })
                }
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
              >
                {joinMut.isPending
                  ? en
                    ? "Joining..."
                    : "Đang tham gia..."
                  : en
                    ? "Confirm & Join Class"
                    : "Xác nhận tham gia lớp"}
              </button>
            )}
          </div>
        )}

        <div className="text-center pt-2">
          <Link
            href="/student"
            className="text-xs text-fg-muted hover:text-fg hover:underline"
          >
            {en ? "← Back to Student Dashboard" : "← Quay lại trang chủ Sinh viên"}
          </Link>
        </div>
      </div>
      <Toast />
    </main>
  );
}
