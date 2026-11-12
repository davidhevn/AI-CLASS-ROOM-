"use client";

import { useEffect, useState } from "react";
import { useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast } from "../../components/notebook/Toast";

type Props = {
  notebookId: string;
  open: boolean;
  onClose: () => void;
};

export function ClassSharingModal({ notebookId, open, onClose }: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sharingQ = trpc.classroom.getClassSharing.useQuery(
    { notebookId },
    { enabled: open },
  );

  const regenMut = trpc.classroom.regenerateJoinCode.useMutation({
    onSuccess: () => {
      utils.classroom.getClassSharing.invalidate({ notebookId });
      utils.notebook.byId.invalidate({ id: notebookId });
      utils.notebook.list.invalidate();
      showToast(
        en ? "New class join code generated" : "Đã tạo mã tham gia lớp mới",
      );
    },
    onError: (e) => showToast(e.message),
  });

  const updateSettingsMut = trpc.classroom.updateClassSettings.useMutation({
    onSuccess: () => {
      utils.classroom.getClassSharing.invalidate({ notebookId });
      utils.notebook.byId.invalidate({ id: notebookId });
      utils.notebook.list.invalidate();
      showToast(en ? "Class settings saved" : "Đã cập nhật cài đặt lớp học");
    },
    onError: (e) => showToast(e.message),
  });

  if (!open) return null;

  const data = sharingQ.data;
  const inviteLink =
    data?.joinCode && origin
      ? `${origin}/student/join?code=${encodeURIComponent(data.joinCode)}`
      : data?.joinCode
        ? `/student/join?code=${encodeURIComponent(data.joinCode)}`
        : "";

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      showToast(en ? "Could not copy" : "Không thể sao chép");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={en ? "Close dialog" : "Đóng hộp thoại"}
        className="absolute inset-0 bg-canvas/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg rounded-2xl bg-surface border border-border-subtle shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-elevated/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent-soft text-fg-accent flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                share
              </span>
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg">
                {en ? "Share Class & Invite Students" : "Chia sẻ lớp & Mời sinh viên"}
              </h2>
              <p className="text-xs text-fg-muted truncate max-w-[300px]">
                {data?.title ?? ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={en ? "Close" : "Đóng"}
            className="p-1.5 rounded-lg text-fg-muted hover:text-fg hover:bg-elevated transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <div className="p-6 space-y-5">
          {sharingQ.isPending ? (
            <div className="py-8 text-center text-sm text-fg-muted">
              {en ? "Loading sharing settings..." : "Đang tải thông tin chia sẻ..."}
            </div>
          ) : data ? (
            <>
              {/* Join Code */}
              <div className="rounded-xl border border-border-subtle bg-elevated p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                    {en ? "Class Join Code" : "Mã tham gia lớp (Join Code)"}
                  </span>
                  <button
                    type="button"
                    onClick={() => regenMut.mutate({ notebookId })}
                    disabled={regenMut.isPending}
                    className="inline-flex items-center gap-1 text-xs font-medium text-fg-accent hover:underline disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      refresh
                    </span>
                    {en ? "Regenerate" : "Đổi mã mới"}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <code className="text-2xl font-mono font-bold tracking-[0.22em] text-fg select-all">
                    {data.joinCode ?? "--------"}
                  </code>
                  {data.joinCode && (
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          data.joinCode!,
                          en
                            ? `Copied join code ${data.joinCode}`
                            : `Đã sao chép mã lớp ${data.joinCode}`,
                        )
                      }
                      className="px-3.5 py-2 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold hover:bg-accent-hover transition-colors flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        content_copy
                      </span>
                      {en ? "Copy code" : "Sao chép mã"}
                    </button>
                  )}
                </div>
              </div>

              {/* Invite Link */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-fg-muted block">
                  {en ? "Direct Invite Link" : "Link mời tham gia trực tiếp"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteLink}
                    className="flex-1 text-xs font-mono px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg-secondary select-all"
                  />
                  <button
                    type="button"
                    disabled={!inviteLink}
                    onClick={() =>
                      copyText(
                        inviteLink,
                        en ? "Invite link copied" : "Đã sao chép link mời lớp học",
                      )
                    }
                    className="px-3.5 py-2.5 rounded-xl border border-border-subtle bg-elevated hover:bg-accent-soft text-xs font-semibold text-fg transition-colors shrink-0 flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      link
                    </span>
                    {en ? "Copy link" : "Copy link"}
                  </button>
                </div>
                <p className="text-[11px] text-fg-muted">
                  {en
                    ? "Students opening this link will preview the class and join with 1 click."
                    : "Sinh viên mở link này sẽ thấy thông tin lớp học và tham gia chỉ với 1 lần bấm."}
                </p>
              </div>

              {/* Access Toggles */}
              <div className="space-y-3 pt-2 border-t border-border-subtle">
                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-fg">
                      {en
                        ? "Allow students to join via code or link"
                        : "Mở tự tham gia bằng mã lớp / link mời"}
                    </p>
                    <p className="text-xs text-fg-muted">
                      {en
                        ? "Turn off to lock enrollment while keeping existing students."
                        : "Tắt tuỳ chọn này để khoá đăng ký mới nhưng vẫn giữ sinh viên hiện tại."}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={data.isEnrollmentOpen}
                    disabled={updateSettingsMut.isPending}
                    onChange={(e) =>
                      updateSettingsMut.mutate({
                        notebookId,
                        isEnrollmentOpen: e.target.checked,
                      })
                    }
                    className="mt-1 h-4 w-4 accent-indigo-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-fg">
                      {en
                        ? "Allow Student AI Tutor chat in this class"
                        : "Cho phép sinh viên dùng Gia sư AI trong lớp"}
                    </p>
                    <p className="text-xs text-fg-muted">
                      {en
                        ? "Uses the system server AI key (SYSTEM_AI_KEY) grounded in published materials."
                        : "Sinh viên hỏi đáp AI theo tài liệu đã mở bằng API key hệ thống của trường."}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={data.allowStudentAiChat}
                    disabled={updateSettingsMut.isPending}
                    onChange={(e) =>
                      updateSettingsMut.mutate({
                        notebookId,
                        allowStudentAiChat: e.target.checked,
                      })
                    }
                    className="mt-1 h-4 w-4 accent-indigo-600 cursor-pointer"
                  />
                </label>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
