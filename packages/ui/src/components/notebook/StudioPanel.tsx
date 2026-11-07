"use client";

import { useState } from "react";
import { trpc } from "../../trpc/client";
import { AudioOverviewModal } from "./AudioOverviewModal";
import { QuestionBankModal } from "./QuestionBankModal";
import { QuizConfigModal } from "./QuizConfigModal";
import { StudioOutputView } from "./StudioOutputView";
import { VideoLectureModal } from "./VideoLectureModal";

type StudioOutput = {
  id: string;
  notebookId: string;
  kind: string;
  title: string;
  content: unknown;
  assetUrl: string | null;
  status: string;
  /** Live progress snapshot for in-flight rows (audio overview only). */
  progress: unknown;
  createdAt: Date | string;
};

type SourceReadiness = {
  totalSourceCount: number;
  readySourceCount: number;
  pendingSourceCount: number;
  isLoading: boolean;
};

const STUDIO_TOOLS: {
  kind: string;
  label: string;
  icon: string;
  description: string;
  color: string;
}[] = [
  {
    kind: "video-lecture",
    label: "Video bài giảng",
    icon: "smart_display",
    description: "Giảng viên AI & phụ đề",
    color: "text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-500/15",
  },
  {
    kind: "question-bank",
    label: "Ngân hàng câu hỏi",
    icon: "school",
    description: "Chuẩn Bloom & Moodle",
    color:
      "text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/15",
  },
  {
    kind: "quiz",
    label: "Tạo đề kiểm tra",
    icon: "quiz",
    description: "Trắc nghiệm & chấm điểm",
    color:
      "text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-500/15",
  },
  {
    kind: "study-guide",
    label: "Hướng dẫn ôn tập",
    icon: "menu_book",
    description: "Khái niệm & câu hỏi ôn",
    color: "text-fg-accent bg-accent-soft",
  },
  {
    kind: "briefing-doc",
    label: "Tài liệu tóm tắt",
    icon: "description",
    description: "Tổng hợp nội dung chính",
    color: "text-success bg-success/15",
  },
  {
    kind: "mind-map",
    label: "Sơ đồ tư duy",
    icon: "account_tree",
    description: "Bản đồ khái niệm",
    color: "text-fg-accent bg-accent-soft",
  },
  {
    kind: "flashcards",
    label: "Thẻ ghi nhớ",
    icon: "style",
    description: "Ôn tập thuật ngữ",
    color: "text-pink-600 dark:text-pink-400 bg-pink-100 dark:bg-pink-500/15",
  },
  {
    kind: "faq",
    label: "Câu hỏi thường gặp",
    icon: "help",
    description: "Giải đáp trọng tâm",
    color: "text-warning dark:text-amber-400 bg-warning/15",
  },
  {
    kind: "timeline",
    label: "Dòng thời gian",
    icon: "timeline",
    description: "Trình tự sự kiện",
    color: "text-cyan-600 dark:text-cyan-400 bg-cyan-100 dark:bg-cyan-500/15",
  },
];

const KIND_ICONS: Record<string, string> = {
  "audio-overview": "graphic_eq",
  "study-guide": "menu_book",
  "briefing-doc": "description",
  faq: "help",
  timeline: "timeline",
  "mind-map": "account_tree",
  flashcards: "style",
  quiz: "quiz",
  "video-lecture": "smart_display",
  "question-bank": "school",
};

const KIND_LABELS: Record<string, string> = {
  "audio-overview": "Tóm tắt âm thanh",
  "study-guide": "Hướng dẫn ôn tập",
  "briefing-doc": "Tài liệu tóm tắt",
  faq: "Câu hỏi thường gặp",
  timeline: "Dòng thời gian",
  "mind-map": "Sơ đồ tư duy",
  flashcards: "Thẻ ghi nhớ",
  quiz: "Đề kiểm tra",
  "video-lecture": "Video bài giảng",
  "question-bank": "Ngân hàng câu hỏi",
};

const KIND_BADGE_COLORS: Record<string, string> = {
  "audio-overview": "bg-purple-100 dark:bg-purple-500/15 text-fg-accent",
  "study-guide": "bg-accent-soft text-fg-accent",
  "briefing-doc": "bg-success/15 text-success",
  faq: "bg-warning/15 text-warning dark:text-amber-400",
  timeline: "bg-cyan-100 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  "mind-map": "bg-accent-soft text-fg-accent",
  flashcards:
    "bg-pink-100 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400",
  quiz: "bg-orange-100 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400",
  "video-lecture":
    "bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400",
  "question-bank":
    "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

function formatRelativeDate(d: Date | string) {
  const date = typeof d === "string" ? new Date(d) : d;
  const now = Date.now();
  const diff = Math.floor((now - date.getTime()) / 1000);
  if (diff < 60) return "Vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} ngày trước`;
  return date.toLocaleDateString("vi-VN", {
    month: "short",
    day: "numeric",
  });
}

export function StudioPanel({
  notebookId,
  onMindmapNodeClick,
  sourceReadiness,
  onOpenUpload,
}: {
  notebookId: string;
  onMindmapNodeClick?: (nodeText: string) => void;
  sourceReadiness: SourceReadiness;
  onOpenUpload: () => void;
}) {
  const utils = trpc.useUtils();
  const [generatingKind, setGeneratingKind] = useState<string | null>(null);
  const [selectedOutput, setSelectedOutput] = useState<StudioOutput | null>(
    null,
  );
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [audioReattachId, setAudioReattachId] = useState<string | null>(null);
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [questionBankOpen, setQuestionBankOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  const listQ = trpc.studio.list.useQuery(
    { notebookId },
    {
      refetchInterval: (query) => {
        const data = query.state.data as StudioOutput[] | undefined;
        if (generatingKind !== null) return 2000;
        if (data?.some((o) => o.status === "generating")) return 2000;
        return false;
      },
    },
  );
  const outputs = (listQ.data ?? []) as StudioOutput[];
  const isCreationBlocked =
    sourceReadiness.isLoading || sourceReadiness.readySourceCount === 0;
  const sourceReadinessMessage = sourceReadiness.isLoading
    ? "Đang kiểm tra học liệu của lớp học…"
    : sourceReadiness.totalSourceCount === 0
      ? "Thêm tài liệu để Studio có thể tạo học liệu dựa trên nội dung lớp học."
      : `Đang lập chỉ mục ${sourceReadiness.pendingSourceCount || sourceReadiness.totalSourceCount} tài liệu. Studio sẽ sẵn sàng khi có ít nhất một tài liệu hoàn tất.`;

  const generate = trpc.studio.generate.useMutation({
    onSuccess: () => {
      setGeneratingKind(null);
      utils.studio.list.invalidate({ notebookId });
    },
    onError: () => {
      setGeneratingKind(null);
    },
  });

  const deleteMut = trpc.studio.delete.useMutation({
    onSuccess: () => {
      utils.studio.list.invalidate({ notebookId });
      setSelectedOutput(null);
    },
  });

  function handleGenerate(kind: string) {
    if (isCreationBlocked) return;
    setGeneratingKind(kind);
    generate.mutate({ notebookId, kind });
  }

  function handleDelete(id: string) {
    deleteMut.mutate({ id });
  }

  async function handleCancel(id: string) {
    try {
      await fetch("/api/studio/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
    } catch {
      // best effort — polling will pick up state
    }
    utils.studio.list.invalidate({ notebookId });
  }

  // ─── Detail View ──────────────────────────────────────────────────
  if (selectedOutput) {
    const badgeColor =
      KIND_BADGE_COLORS[selectedOutput.kind] ??
      "bg-accent-soft dark:bg-gray-500/15 text-fg-muted";
    return (
      <>
        <div className="p-3 border-b border-border-subtle shrink-0">
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedOutput(null)}
              className="flex items-center gap-1 text-fg-muted hover:text-blue-600 dark:hover:text-fg-accent transition-colors font-medium"
            >
              <span className="material-symbols-outlined text-[14px]">
                arrow_back
              </span>
              Studio
            </button>
            <span className="text-fg-secondary">/</span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${badgeColor}`}
            >
              <span className="material-symbols-outlined text-[12px]">
                {KIND_ICONS[selectedOutput.kind] ?? "auto_awesome"}
              </span>
              {KIND_LABELS[selectedOutput.kind] ?? selectedOutput.kind}
            </span>
          </div>
          <div className="flex items-center justify-between mt-2">
            <h3 className="text-sm font-semibold text-fg-secondary truncate pr-2">
              {selectedOutput.title}
            </h3>
            <button
              type="button"
              onClick={() => handleDelete(selectedOutput.id)}
              className="p-1 rounded-full hover:bg-red-100 dark:hover:bg-red-500/10 text-red-500 transition-colors shrink-0"
              title="Xoá học liệu"
              aria-label="Xoá học liệu"
            >
              <span className="material-symbols-outlined text-[16px]">
                delete
              </span>
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto min-h-0">
          <StudioOutputView
            output={selectedOutput}
            onNodeClick={onMindmapNodeClick}
          />
        </div>
      </>
    );
  }

  // ─── Default List View ────────────────────────────────────────────
  return (
    <>
      <div className="p-4 flex items-center justify-between border-b border-border-subtle shrink-0">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-lg text-fg-accent">
            auto_awesome
          </span>
          <h2 className="font-semibold text-fg-secondary">Studio học liệu</h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-6">
        {isCreationBlocked && (
          <div
            id="studio-source-readiness"
            aria-live="polite"
            className="mx-4 mt-4 flex items-start gap-3 rounded-xl border border-accent/20 bg-accent-soft p-3"
          >
            <span className="material-symbols-outlined mt-0.5 text-[18px] text-fg-accent">
              {sourceReadiness.isLoading ? "progress_activity" : "upload_file"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-fg-secondary">
                {sourceReadiness.isLoading
                  ? "Đang kiểm tra học liệu"
                  : sourceReadiness.totalSourceCount === 0
                    ? "Bắt đầu bằng một tài liệu"
                    : "Học liệu đang được xử lý"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                {sourceReadinessMessage}
              </p>
              {!sourceReadiness.isLoading && (
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-fg-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 rounded"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    add
                  </span>
                  Thêm tài liệu
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Video bài giảng Hero Card ─────────────────── */}
        <div className="p-4 pb-3">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-rose-600 via-pink-600 to-indigo-700 p-4 shadow-md text-white">
            <div className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-white text-xl">
                    smart_display
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-bold text-sm tracking-tight text-white">
                      Video bài giảng
                    </h3>
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-white/20 text-white shrink-0">
                      Lip-sync AI
                    </span>
                  </div>
                  <p className="text-white/85 text-xs leading-snug mt-0.5">
                    Tạo video giảng viên AI kèm slide và phụ đề WebVTT/SRT
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isCreationBlocked}
                aria-describedby={
                  isCreationBlocked ? "studio-source-readiness" : undefined
                }
                onClick={() => setVideoModalOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white text-rose-700 text-xs font-bold hover:bg-white/90 transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[16px]">
                  videocam
                </span>
                <span>Tạo video bài giảng</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Ngân hàng câu hỏi & Đề kiểm tra Hero Card ─────────── */}
        <div className="px-4 pb-3">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 p-4 shadow-md text-white">
            <div className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-white text-xl">
                    school
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-bold text-sm tracking-tight text-white">
                      Ngân hàng câu hỏi
                    </h3>
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-white/20 text-white shrink-0">
                      Chuẩn Bloom
                    </span>
                  </div>
                  <p className="text-white/85 text-xs leading-snug mt-0.5">
                    Sinh câu hỏi theo 6 mức độ Bloom, tạo đề &amp; xuất Moodle
                    XML
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isCreationBlocked}
                aria-describedby={
                  isCreationBlocked ? "studio-source-readiness" : undefined
                }
                onClick={() => setQuestionBankOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white text-emerald-800 text-xs font-bold hover:bg-white/90 transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[16px]">
                  quiz
                </span>
                <span>Mở ngân hàng câu hỏi</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Tóm tắt âm thanh (Audio Overview) ─────────────────────── */}
        <div className="px-4 pb-4">
          <div className="relative overflow-hidden rounded-2xl bg-[image:var(--ds-accent-gradient)] p-4 shadow-md text-white">
            <div className="relative z-10 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-white text-xl icon-filled">
                    headphones
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-white font-bold text-sm tracking-tight">
                    Tóm tắt âm thanh
                  </h3>
                  <p className="text-white/80 text-xs leading-snug mt-0.5">
                    Bản thu hội thoại AI tổng hợp kiến thức từ tài liệu lớp học
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isCreationBlocked}
                aria-describedby={
                  isCreationBlocked ? "studio-source-readiness" : undefined
                }
                onClick={() => setAudioModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-xs font-semibold transition-colors border border-white/15 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[16px]">
                  auto_awesome
                </span>
                <span>Tạo bản thu âm thanh</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Tools Grid ─────────────────────────────────────────── */}
        <div className="px-4 pb-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-[15px] text-fg-muted">
              dashboard_customize
            </span>
            <span className="text-[10px] font-bold text-fg-muted uppercase tracking-[0.12em]">
              Công cụ khởi tạo nhanh
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {STUDIO_TOOLS.map((tool) => {
              const isGenerating = generatingKind === tool.kind;
              const colorParts = tool.color.split(" ");
              const iconBg = colorParts
                .filter((c) => c.startsWith("bg-"))
                .join(" ");
              const iconText = colorParts
                .filter((c) => c.startsWith("text-"))
                .join(" ");

              return (
                <button
                  key={tool.kind}
                  type="button"
                  disabled={isGenerating || isCreationBlocked}
                  aria-describedby={
                    isCreationBlocked ? "studio-source-readiness" : undefined
                  }
                  onClick={() => {
                    if (isCreationBlocked) return;
                    if (tool.kind === "video-lecture") {
                      setVideoModalOpen(true);
                    } else if (tool.kind === "quiz") {
                      setQuizModalOpen(true);
                    } else if (tool.kind === "question-bank") {
                      setQuestionBankOpen(true);
                    } else {
                      handleGenerate(tool.kind);
                    }
                  }}
                  className="group flex items-start gap-2.5 p-2.5 rounded-xl bg-elevated hover:bg-accent-soft dark:hover:bg-border-strong/80 border border-border-subtle/50 hover:border-border-subtle transition-colors text-left disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-transform group-hover:scale-105 ${iconBg}`}
                  >
                    {isGenerating ? (
                      <span className="material-symbols-outlined text-[16px] animate-spin text-fg-accent">
                        progress_activity
                      </span>
                    ) : (
                      <span
                        className={`material-symbols-outlined text-[16px] ${iconText}`}
                      >
                        {tool.icon}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-fg-secondary leading-snug">
                      {tool.label}
                    </p>
                    <p className="text-[11px] text-fg-muted leading-snug mt-0.5">
                      {tool.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Saved Outputs ──────────────────────────────────────── */}
        <div className="px-4 pb-4" aria-live="polite">
          <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-[15px] text-fg-muted">
              inventory_2
            </span>
            <span className="text-[10px] font-bold text-fg-muted uppercase tracking-[0.12em]">
              Học liệu đã tạo
            </span>
            {outputs.length > 0 && (
              <span className="text-[10px] font-bold text-fg-accent bg-accent-soft px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                {outputs.length}
              </span>
            )}
          </div>

          {listQ.isPending ? (
            <div className="space-y-2 animate-pulse">
              {["sk-1", "sk-2", "sk-3"].map((k) => (
                <div key={k} className="flex items-center gap-2.5 px-2.5 py-2">
                  <div className="w-8 h-8 bg-border-subtle rounded-lg" />
                  <div className="flex-1 space-y-1">
                    <div className="h-3.5 w-3/4 bg-border-subtle rounded" />
                    <div className="h-2.5 w-1/3 bg-border-subtle rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : outputs.length === 0 ? (
            <div className="text-center py-8 px-4">
              <div className="w-12 h-12 rounded-2xl bg-accent-soft dark:bg-white/5 flex items-center justify-center mx-auto mb-3">
                <span className="material-symbols-outlined text-2xl text-fg-secondary">
                  auto_fix_high
                </span>
              </div>
              <p className="text-xs font-medium text-fg-muted">
                Chưa có học liệu nào được tạo
              </p>
              <p className="text-[11px] text-fg-muted mt-1 leading-relaxed">
                Chọn công cụ phía trên để tạo video bài giảng, câu hỏi Bloom, đề
                kiểm tra hoặc tài liệu ôn tập.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {outputs.map((output) => {
                const badgeColor =
                  KIND_BADGE_COLORS[output.kind] ??
                  "bg-accent-soft dark:bg-gray-500/15 text-fg-muted";

                if (output.status === "generating") {
                  const isReattachable = output.kind === "audio-overview";
                  const Wrapper = isReattachable ? "button" : "div";
                  const p = output.progress as {
                    message?: string;
                    ttsCompleted?: number;
                    ttsTotal?: number;
                  } | null;
                  const subline =
                    p?.ttsTotal && p.ttsTotal > 0
                      ? `Âm thanh ${p.ttsCompleted ?? 0}/${p.ttsTotal}`
                      : (p?.message ?? "Đang khởi tạo...");
                  const widthPct =
                    p?.ttsTotal && p.ttsTotal > 0
                      ? Math.round(((p.ttsCompleted ?? 0) / p.ttsTotal) * 100)
                      : null;
                  return (
                    <Wrapper
                      key={output.id}
                      type={isReattachable ? "button" : undefined}
                      onClick={
                        isReattachable
                          ? () => {
                              setAudioReattachId(output.id);
                              setAudioModalOpen(true);
                            }
                          : undefined
                      }
                      className={`w-full text-left mindmap-generating-card rounded-xl border border-indigo-200 dark:border-indigo-500/20 bg-gradient-to-r from-indigo-50/80 to-purple-50/80 dark:from-indigo-500/5 dark:to-purple-500/5 p-3 ${isReattachable ? "hover:from-indigo-100 hover:to-purple-100 dark:hover:from-indigo-500/10 dark:hover:to-purple-500/10 transition-colors cursor-pointer" : ""}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-accent-soft/20 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[16px] text-fg-accent animate-spin">
                            progress_activity
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-fg-accent truncate">
                            {output.title}
                          </p>
                          <p className="text-[10px] text-fg-accent/70 truncate">
                            {subline}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Huỷ quá trình tạo"
                          title="Huỷ"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancel(output.id);
                          }}
                          className="shrink-0 w-7 h-7 rounded-md flex items-center justify-center text-fg-accent/70 hover:text-red-600 hover:bg-danger/10 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            close
                          </span>
                        </button>
                      </div>
                      <div className="mt-2 h-1 w-full rounded-full bg-indigo-100 dark:bg-accent-soft/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-purple-400 transition-[width] duration-500"
                          style={
                            widthPct != null
                              ? { width: `${Math.max(5, widthPct)}%` }
                              : {
                                  width: "33%",
                                  animation:
                                    "shimmer 1.5s ease-in-out infinite",
                                }
                          }
                        />
                      </div>
                    </Wrapper>
                  );
                }

                return (
                  <button
                    key={output.id}
                    type="button"
                    onClick={() => setSelectedOutput(output)}
                    className="group/item w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-elevated dark:hover:bg-elevated transition-colors text-left"
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${badgeColor}`}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {KIND_ICONS[output.kind] ?? "auto_awesome"}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-fg-secondary truncate">
                        {output.title}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[10px] text-fg-muted"
                          suppressHydrationWarning
                        >
                          {formatRelativeDate(output.createdAt)}
                        </span>
                        {output.status === "error" && (
                          <span className="text-[10px] text-red-500 font-semibold flex items-center gap-0.5">
                            <span className="material-symbols-outlined text-[10px]">
                              error
                            </span>
                            Lỗi
                          </span>
                        )}
                        {output.status === "cancelled" && (
                          <span className="text-[10px] text-fg-muted font-semibold flex items-center gap-0.5">
                            <span className="material-symbols-outlined text-[10px]">
                              cancel
                            </span>
                            Đã huỷ
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-[16px] text-fg-secondary group-hover/item:text-fg-muted transition-colors">
                      chevron_right
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AudioOverviewModal
        open={audioModalOpen}
        onClose={() => {
          setAudioModalOpen(false);
          setAudioReattachId(null);
          utils.studio.list.invalidate({ notebookId });
        }}
        notebookId={notebookId}
        reattachId={audioReattachId}
      />

      <QuizConfigModal
        open={quizModalOpen}
        onClose={() => {
          setQuizModalOpen(false);
        }}
        notebookId={notebookId}
      />

      <QuestionBankModal
        open={questionBankOpen}
        onClose={() => {
          setQuestionBankOpen(false);
        }}
        notebookId={notebookId}
      />

      <VideoLectureModal
        open={videoModalOpen}
        onClose={() => {
          setVideoModalOpen(false);
          utils.studio.list.invalidate({ notebookId });
        }}
        notebookId={notebookId}
      />
    </>
  );
}
