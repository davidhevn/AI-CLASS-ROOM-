"use client";

import { useLocale } from "../contexts";

/**
 * Full-window loading state shown while the session resolves, the
 * onboarding gate runs its check, or any other blocking pre-render work.
 *
 * Sized to fill the viewport so first paint isn't a blank flash even
 * when the wrapping layout hasn't mounted yet.
 */
export function LoadingScreen({
  message,
  hint,
}: {
  message?: string;
  hint?: string;
}) {
  const { locale } = useLocale();
  const resolvedMessage =
    message ?? (locale === "en" ? "Loading…" : "Đang tải…");
  return (
    <main
      id="main-content"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-canvas dark:bg-canvas text-fg"
    >
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-md bg-accent flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined icon-filled text-white text-[20px]">
            book_2
          </span>
        </div>
        <span className="text-base font-medium tracking-tight">
          AI Class Room
        </span>
      </div>
      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-fg-muted">
        <span className="material-symbols-outlined text-[14px] animate-spin">
          progress_activity
        </span>
        {resolvedMessage}
      </div>
      {hint ? (
        <p className="text-xs text-fg-muted max-w-xs text-center">{hint}</p>
      ) : null}
    </main>
  );
}
