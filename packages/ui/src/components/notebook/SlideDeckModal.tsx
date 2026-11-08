"use client";

import { useState } from "react";
import { useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";

export function SlideDeckModal({
  open,
  onClose,
  notebookId,
}: {
  open: boolean;
  onClose: () => void;
  notebookId: string;
}) {
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();
  const [count, setCount] = useState<6 | 10 | 14>(6);
  const [focus, setFocus] = useState("");
  const create = trpc.studio.generate.useMutation({
    onSuccess: () => {
      utils.studio.list.invalidate({ notebookId });
      onClose();
    },
  });
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="slide-deck-title"
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-border-subtle bg-canvas shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-border-subtle bg-gradient-to-r from-indigo-500/15 to-transparent px-6 py-5">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white">
              <span className="material-symbols-outlined">slideshow</span>
            </div>
            <div>
              <h2 id="slide-deck-title" className="font-bold text-fg">
                {en ? "Create lecture slides" : "Tạo slide bài giảng"}
              </h2>
              <p className="mt-0.5 text-xs text-fg-muted">
                {en
                  ? "Generate an editable outline before exporting PowerPoint."
                  : "Tạo đề cương có thể chỉnh sửa trước khi xuất PowerPoint."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-fg-muted hover:bg-elevated"
            aria-label={en ? "Close" : "Đóng"}
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="space-y-5 p-6">
          <fieldset>
            <legend className="text-sm font-semibold text-fg">
              {en ? "Deck length" : "Số lượng slide"}
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {([6, 10, 14] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setCount(value)}
                  className={`rounded-xl border p-3 text-left ${count === value ? "border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" : "border-border-subtle hover:bg-elevated"}`}
                >
                  <b>{value}</b>
                  <span className="ml-1 text-xs">
                    {en ? "slides" : "slide"}
                  </span>
                  <p className="mt-1 text-[10px] text-fg-muted">
                    {value === 6
                      ? en
                        ? "Compact"
                        : "Ngắn gọn"
                      : value === 10
                        ? en
                          ? "Standard"
                          : "Tiêu chuẩn"
                        : en
                          ? "In-depth"
                          : "Chuyên sâu"}
                  </p>
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-semibold text-fg">
            {en
              ? "Teaching focus (optional)"
              : "Trọng tâm bài giảng (không bắt buộc)"}
            <textarea
              value={focus}
              onChange={(event) => setFocus(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={
                en
                  ? "For example: emphasize practical applications"
                  : "Ví dụ: nhấn mạnh ứng dụng thực tế"
              }
              className="mt-2 w-full resize-none rounded-xl border border-border-subtle bg-canvas p-3 text-sm outline-none focus:border-indigo-500"
            />
          </label>
          {create.error ? (
            <p
              role="alert"
              className="rounded-lg bg-red-500/10 p-3 text-xs text-red-600"
            >
              {create.error.message}
            </p>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-border-subtle px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={create.isPending}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-fg-muted hover:bg-elevated"
          >
            {en ? "Cancel" : "Huỷ"}
          </button>
          <button
            type="button"
            disabled={create.isPending}
            onClick={() =>
              create.mutate({
                notebookId,
                kind: "slide-deck",
                questionCount: count,
                userQuery: focus.trim() || undefined,
              })
            }
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              auto_awesome
            </span>
            {create.isPending
              ? en
                ? "Creating…"
                : "Đang tạo…"
              : en
                ? "Create outline"
                : "Tạo đề cương"}
          </button>
        </div>
      </div>
    </div>
  );
}
