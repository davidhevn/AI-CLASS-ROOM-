"use client";

import { cn, IconButton, Pill, Text } from "@notebooklm/ui";
import { cardVariants } from "@notebooklm/ui/components/primitives";
import { formatLocaleTag, Link, type Locale, useLocale } from "@notebooklm/ui/contexts";
import { useEffect, useRef, useState } from "react";

type Props = {
  id: string;
  title: string;
  description: string | null;
  createdAt: Date | string;
  sourceCount?: number;
  onDelete?: (id: string) => void;
};

const STEP_LABELS: Record<Locale, readonly string[]> = {
  vi: ["TÀI LIỆU", "CHỈ MỤC", "HỎI–ĐÁP", "STUDIO"],
  en: ["SOURCES", "INDEX", "Q&A", "STUDIO"],
};

function formatDate(d: Date | string, locale: Locale) {
  const date = typeof d === "string" ? new Date(d) : d;
  const now = Date.now();
  const diff = Math.floor((now - date.getTime()) / (1000 * 60 * 60 * 24));
  if (locale === "en") {
    if (diff <= 0) return "TODAY";
    if (diff === 1) return "YESTERDAY";
    if (diff < 7) return `${diff} DAYS AGO`;
    if (diff < 30) return `${Math.floor(diff / 7)} WK AGO`;
  } else {
    if (diff <= 0) return "HÔM NAY";
    if (diff === 1) return "HÔM QUA";
    if (diff < 7) return `${diff} NGÀY TRƯỚC`;
    if (diff < 30) return `${Math.floor(diff / 7)} TUẦN TRƯỚC`;
  }
  return date
    .toLocaleDateString(formatLocaleTag(locale), { month: "short", day: "2-digit" })
    .toUpperCase();
}

export function NotebookCard({
  id,
  title,
  description,
  createdAt,
  sourceCount = 0,
  onDelete,
}: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const activeStep = sourceCount > 0 ? 2 : 0;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  return (
    <Link
      href={`/notebooks/${id}`}
      className={cn(
        cardVariants({ variant: "default", padding: "lg", interactive: true }),
        "group flex flex-col gap-4 sm:gap-5",
      )}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-transparent to-accent-soft opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

      <div className="flex justify-between items-start relative z-10 gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold text-fg group-hover:text-fg-accent transition-colors line-clamp-2">
            {title}
          </h3>
          <div className="flex items-center gap-2 mt-2">
            <Text variant="meta" tone="muted" as="span">
              {formatDate(createdAt, locale)}
            </Text>
            <span className="w-1 h-1 bg-fg-muted rounded-full" />
            <Text variant="meta" tone="muted" as="span">
              {en
                ? `${sourceCount} ${sourceCount === 1 ? "source" : "sources"}`
                : `${sourceCount} tài liệu`}
            </Text>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Pill tone="success">
            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
            {en ? "Active" : "Hoạt động"}
          </Pill>

          {onDelete && (
            <div ref={menuRef} className="relative">
              <IconButton
                variant="ghost"
                size="sm"
                icon="more_vert"
                aria-label={en ? "More options" : "Tuỳ chọn khác"}
                title={en ? "More options" : "Tuỳ chọn khác"}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMenuOpen((prev) => !prev);
                }}
                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              />

              {menuOpen && (
                <div className="absolute right-0 top-full mt-1 w-36 bg-elevated border border-border-subtle rounded-card shadow-xl z-50 overflow-hidden">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setMenuOpen(false);
                      onDelete(id);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-danger hover:bg-danger/10 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      delete
                    </span>
                    {en ? "Delete class" : "Xoá lớp học"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Text
        variant="body"
        tone="muted"
        className="text-xs leading-relaxed relative z-10 line-clamp-2 min-h-[2.4em]"
      >
        {description ??
          (en ? "No description for this class yet." : "Chưa có mô tả cho lớp học này.")}
      </Text>

      <div className="flex items-center gap-1 relative z-10 py-2 overflow-x-auto no-scrollbar">
        {STEP_LABELS[locale].map((step, i) => {
          const reached = i <= activeStep;
          return (
            <div key={step} className="flex items-center gap-1">
              {i > 0 && (
                <div
                  className={cn(
                    "w-3 h-[1px] transition-colors",
                    reached
                      ? "bg-fg-accent/60 group-hover:bg-fg-accent"
                      : "bg-border-subtle",
                  )}
                />
              )}
              <Pill
                tone={reached ? "accent" : "neutral"}
                size="sm"
                className={cn(
                  reached
                    ? "group-hover:border-border-accent"
                    : "group-hover:border-border-strong",
                )}
              >
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full transition-colors",
                    reached ? "bg-fg-accent" : "bg-fg-muted/50",
                  )}
                />
                {step}
              </Pill>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 mt-auto relative z-10">
        <Pill
          tone="neutral"
          className="group-hover:border-border-accent group-hover:text-fg-accent"
        >
          {en ? "Private" : "Riêng tư"}
        </Pill>
        <Pill
          tone="neutral"
          className="group-hover:border-border-accent group-hover:text-fg-accent"
        >
          Gemini 2.5
        </Pill>
        <span className="ml-auto text-[10px] font-mono uppercase tracking-widest text-fg-muted group-hover:text-fg-accent transition-colors flex items-center gap-1">
          {en ? "Open class" : "Mở lớp"}
          <span className="material-symbols-outlined text-[12px]">
            arrow_forward
          </span>
        </span>
      </div>
    </Link>
  );
}
