"use client";

import { useEffect, type ReactNode } from "react";

type StudioExpandedModalProps = {
  open: boolean;
  title: string;
  kindLabel: string;
  kindIcon: string;
  badgeClassName: string;
  en?: boolean;
  onCollapse: () => void;
  onClose?: () => void;
  headerExtra?: ReactNode;
  children: ReactNode;
};

/**
 * Full-viewport overlay modal for viewing Studio artifacts (Mind Map, Slides,
 * Video, Flashcards, Study Guide, etc.) in an expanded NotebookLM-style canvas.
 */
export function StudioExpandedModal({
  open,
  title,
  kindLabel,
  kindIcon,
  badgeClassName,
  en = false,
  onCollapse,
  onClose,
  headerExtra,
  children,
}: StudioExpandedModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCollapse();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onCollapse]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onCollapse}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-[95vw] h-[92vh] bg-surface border border-border-subtle rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${badgeClassName}`}
            >
              <span className="material-symbols-outlined text-[12px]">
                {kindIcon}
              </span>
              {kindLabel}
            </span>
            <h3 className="text-sm sm:text-base font-semibold text-fg-primary truncate">
              {title}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={onCollapse}
              className="p-1.5 rounded-full hover:bg-accent-soft text-fg-muted hover:text-fg-secondary transition-colors"
              title={en ? "Collapse" : "Thu nhỏ"}
              aria-label={en ? "Collapse" : "Thu nhỏ"}
            >
              <span className="material-symbols-outlined text-[18px]">
                close_fullscreen
              </span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-accent-soft text-fg-muted hover:text-fg-secondary transition-colors"
                title={en ? "Close" : "Đóng"}
                aria-label={en ? "Close" : "Đóng"}
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto min-h-0 h-full">{children}</div>
      </div>
    </div>
  );
}
