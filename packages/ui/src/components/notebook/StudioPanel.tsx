"use client";

import { useState } from "react";
import { formatLocaleTag, type Locale, useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";
import { AudioOverviewModal } from "./AudioOverviewModal";
import { QuestionBankModal } from "./QuestionBankModal";
import { QuizConfigModal } from "./QuizConfigModal";
import { SlideDeckModal } from "./SlideDeckModal";
import { StudioExpandedModal } from "./StudioExpandedModal";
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
  isPublished?: boolean;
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
  labelVi: string;
  labelEn: string;
  icon: string;
  descriptionVi: string;
  descriptionEn: string;
  color: string;
}[] = [
  {
    kind: "slide-deck",
    labelVi: "Slide bài giảng",
    labelEn: "Lecture slides",
    icon: "slideshow",
    descriptionVi: "Đề cương AI & xuất PowerPoint",
    descriptionEn: "AI outline & PowerPoint export",
    color:
      "text-indigo-600 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-500/15",
  },
  {
    kind: "video-lecture",
    labelVi: "Video bài giảng",
    labelEn: "Video lesson",
    icon: "smart_display",
    descriptionVi: "Giảng viên AI & phụ đề",
    descriptionEn: "AI lecturer & captions",
    color: "text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-500/15",
  },
  {
    kind: "question-bank",
    labelVi: "Ngân hàng câu hỏi",
    labelEn: "Question bank",
    icon: "school",
    descriptionVi: "Chuẩn Bloom & Moodle",
    descriptionEn: "Bloom taxonomy & Moodle",
    color:
      "text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/15",
  },
  {
    kind: "quiz",
    labelVi: "Tạo đề kiểm tra",
    labelEn: "Create quiz",
    icon: "quiz",
    descriptionVi: "Trắc nghiệm & chấm điểm",
    descriptionEn: "Multiple-choice & grading",
    color:
      "text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-500/15",
  },
  {
    kind: "study-guide",
    labelVi: "Hướng dẫn ôn tập",
    labelEn: "Study guide",
    icon: "menu_book",
    descriptionVi: "Khái niệm & câu hỏi ôn",
    descriptionEn: "Key concepts & review",
    color: "text-fg-accent bg-accent-soft",
  },
  {
    kind: "briefing-doc",
    labelVi: "Tài liệu tóm tắt",
    labelEn: "Briefing doc",
    icon: "description",
    descriptionVi: "Tổng hợp nội dung chính",
    descriptionEn: "Executive summary",
    color: "text-success bg-success/15",
  },
  {
    kind: "mind-map",
    labelVi: "Sơ đồ tư duy",
    labelEn: "Mind map",
    icon: "account_tree",
    descriptionVi: "Bản đồ khái niệm",
    descriptionEn: "Interactive concept map",
    color: "text-fg-accent bg-accent-soft",
  },
  {
    kind: "flashcards",
    labelVi: "Thẻ ghi nhớ",
    labelEn: "Flashcards",
    icon: "style",
    descriptionVi: "Ôn tập thuật ngữ",
    descriptionEn: "Terminology practice",
    color: "text-pink-600 dark:text-pink-400 bg-pink-100 dark:bg-pink-500/15",
  },
  {
    kind: "faq",
    labelVi: "Câu hỏi thường gặp",
    labelEn: "FAQ",
    icon: "help",
    descriptionVi: "Giải đáp trọng tâm",
    descriptionEn: "Common Q&A",
    color: "text-warning dark:text-amber-400 bg-warning/15",
  },
  {
    kind: "timeline",
    labelVi: "Dòng thời gian",
    labelEn: "Timeline",
    icon: "timeline",
    descriptionVi: "Trình tự sự kiện",
    descriptionEn: "Chronological events",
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
  "slide-deck": "slideshow",
};

const KIND_LABELS_VI: Record<string, string> = {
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
  "slide-deck": "Slide bài giảng",
};

const KIND_LABELS_EN: Record<string, string> = {
  "audio-overview": "Audio overview",
  "study-guide": "Study guide",
  "briefing-doc": "Briefing doc",
  faq: "FAQ",
  timeline: "Timeline",
  "mind-map": "Mind map",
  flashcards: "Flashcards",
  quiz: "Quiz",
  "video-lecture": "Video lesson",
  "question-bank": "Question bank",
  "slide-deck": "Lecture slides",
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
  "slide-deck":
    "bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
};

function formatRelativeDate(d: Date | string, locale: Locale) {
  const en = locale === "en";
  const date = typeof d === "string" ? new Date(d) : d;
  const now = Date.now();
  const diff = Math.floor((now - date.getTime()) / 1000);
  if (diff < 60) return en ? "Just now" : "Vừa xong";
  if (diff < 3600)
    return en
      ? `${Math.floor(diff / 60)}m ago`
      : `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400)
    return en
      ? `${Math.floor(diff / 3600)}h ago`
      : `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 604800)
    return en
      ? `${Math.floor(diff / 86400)}d ago`
      : `${Math.floor(diff / 86400)} ngày trước`;
  return date.toLocaleDateString(formatLocaleTag(locale), {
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
  const { locale } = useLocale();
  const en = locale === "en";
  const kindLabels = en ? KIND_LABELS_EN : KIND_LABELS_VI;
  const utils = trpc.useUtils();
  const [generatingKind, setGeneratingKind] = useState<string | null>(null);
  const [selectedOutput, setSelectedOutput] = useState<StudioOutput | null>(
    null,
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [audioReattachId, setAudioReattachId] = useState<string | null>(null);
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [questionBankOpen, setQuestionBankOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [slideDeckModalOpen, setSlideDeckModalOpen] = useState(false);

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
    ? en
      ? "Checking course materials…"
      : "Đang kiểm tra học liệu của lớp học…"
    : sourceReadiness.totalSourceCount === 0
      ? en
        ? "Add sources so Studio can generate learning materials grounded in your course."
        : "Thêm tài liệu để Studio có thể tạo học liệu dựa trên nội dung lớp học."
      : sourceReadiness.pendingSourceCount === 0
        ? en
          ? "No source is ready. Open Sources to check the errors and retry processing."
          : "Chưa có tài liệu sẵn sàng. Mở mục Tài liệu để xem lỗi và thử xử lý lại."
        : en
          ? `Indexing ${sourceReadiness.pendingSourceCount} source(s). Studio will unlock as soon as at least one source is ready.`
          : `Đang lập chỉ mục ${sourceReadiness.pendingSourceCount} tài liệu. Studio sẽ sẵn sàng khi có ít nhất một tài liệu hoàn tất.`;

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
  const setPublished = trpc.studio.setPublished.useMutation({
    onSuccess: (updated) => {
      utils.studio.list.invalidate({ notebookId });
      if (!updated) return;
      setSelectedOutput((prev) =>
        prev && prev.id === updated.id
          ? { ...prev, isPublished: updated.isPublished }
          : prev,
      );
    },
  });
  const updateSlideDeck = trpc.studio.updateSlideDeck.useMutation({
    onSuccess: (updated) => {
      setSelectedOutput(updated as StudioOutput);
      utils.studio.list.invalidate({ notebookId });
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
    const kindLabel = kindLabels[selectedOutput.kind] ?? selectedOutput.kind;
    const kindIcon = KIND_ICONS[selectedOutput.kind] ?? "auto_awesome";

    const publishToggle = selectedOutput.status === "ready" && (
      <button
        type="button"
        onClick={() =>
          setPublished.mutate({
            id: selectedOutput.id,
            isPublished: !(selectedOutput.isPublished ?? true),
          })
        }
        disabled={setPublished.isPending}
        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
          selectedOutput.isPublished !== false
            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
            : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
        }`}
      >
        {selectedOutput.isPublished !== false
          ? en
            ? "Published"
            : "Đã mở SV"
          : en
            ? "Draft"
            : "Bản nháp"}
      </button>
    );

    const deleteButton = (
      <button
        type="button"
        onClick={() => {
          setIsExpanded(false);
          handleDelete(selectedOutput.id);
        }}
        className="p-1 rounded-full hover:bg-red-100 dark:hover:bg-red-500/10 text-red-500 transition-colors shrink-0"
        title={en ? "Delete material" : "Xoá học liệu"}
        aria-label={en ? "Delete material" : "Xoá học liệu"}
      >
        <span className="material-symbols-outlined text-[16px]">delete</span>
      </button>
    );

    const outputContent = (
      <StudioOutputView
        output={selectedOutput}
        onNodeClick={onMindmapNodeClick}
        onSaveSlideDeck={(content) =>
          updateSlideDeck.mutate({ id: selectedOutput.id, content })
        }
        isSavingSlideDeck={updateSlideDeck.isPending}
      />
    );

    return (
      <>
        <div className="p-3 border-b border-border-subtle shrink-0">
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setIsExpanded(false);
                setSelectedOutput(null);
              }}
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
                {kindIcon}
              </span>
              {kindLabel}
            </span>
          </div>
          <div className="flex items-center justify-between mt-2 gap-2">
            <h3 className="text-sm font-semibold text-fg-secondary truncate pr-2">
              {selectedOutput.title}
            </h3>
            <div className="flex items-center gap-1 shrink-0">
              {publishToggle}
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="p-1 rounded-full hover:bg-accent-soft text-fg-muted hover:text-fg-secondary transition-colors shrink-0"
                title={en ? "Expand" : "Mở to"}
                aria-label={en ? "Expand" : "Mở to"}
              >
                <span className="material-symbols-outlined text-[16px]">
                  open_in_full
                </span>
              </button>
              {deleteButton}
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto min-h-0">
          {isExpanded ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-fg-muted gap-2">
              <span className="material-symbols-outlined text-2xl text-fg-accent">
                open_in_full
              </span>
              <p>
                {en
                  ? "Viewing in expanded mode"
                  : "Đang hiển thị ở chế độ mở rộng"}
              </p>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="px-3 py-1 rounded-lg bg-accent-soft text-fg-accent font-medium hover:opacity-90"
              >
                {en ? "Return to panel" : "Thu nhỏ về khung bên"}
              </button>
            </div>
          ) : (
            outputContent
          )}
        </div>
        <StudioExpandedModal
          open={isExpanded}
          title={selectedOutput.title}
          kindLabel={kindLabel}
          kindIcon={kindIcon}
          badgeClassName={badgeColor}
          en={en}
          onCollapse={() => setIsExpanded(false)}
          onClose={() => {
            setIsExpanded(false);
            setSelectedOutput(null);
          }}
          headerExtra={
            <>
              {publishToggle}
              {deleteButton}
            </>
          }
        >
          {outputContent}
        </StudioExpandedModal>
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
          <h2 className="font-semibold text-fg-secondary">
            {en ? "Learning studio" : "Studio học liệu"}
          </h2>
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
                  ? en
                    ? "Checking course materials"
                    : "Đang kiểm tra học liệu"
                  : sourceReadiness.totalSourceCount === 0
                    ? en
                      ? "Start with a source"
                      : "Bắt đầu bằng một tài liệu"
                    : sourceReadiness.pendingSourceCount === 0
                      ? en
                        ? "Course materials need attention"
                        : "Cần kiểm tra học liệu"
                      : en
                        ? "Processing course materials"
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
                  {en ? "Add sources" : "Thêm tài liệu"}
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
                      {en ? "Video lesson" : "Video bài giảng"}
                    </h3>
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-white/20 text-white shrink-0">
                      {en ? "AI Studio" : "Studio AI"}
                    </span>
                  </div>
                  <p className="text-white/85 text-xs leading-snug mt-0.5">
                    {en
                      ? "Create an AI lecturer video with slides and WebVTT/SRT captions"
                      : "Tạo video giảng viên AI kèm slide và phụ đề WebVTT/SRT"}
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
                <span>
                  {en ? "Create video lesson" : "Tạo video bài giảng"}
                </span>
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
                      {en ? "Question bank" : "Ngân hàng câu hỏi"}
                    </h3>
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-white/20 text-white shrink-0">
                      {en ? "Bloom Taxonomy" : "Chuẩn Bloom"}
                    </span>
                  </div>
                  <p className="text-white/85 text-xs leading-snug mt-0.5">
                    {en
                      ? "Generate questions across 6 Bloom levels, build exams & export Moodle XML"
                      : "Sinh câu hỏi theo 6 mức độ Bloom, tạo đề & xuất Moodle XML"}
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
                <span>
                  {en ? "Open question bank" : "Mở ngân hàng câu hỏi"}
                </span>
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
                    {en ? "Audio overview" : "Tóm tắt âm thanh"}
                  </h3>
                  <p className="text-white/80 text-xs leading-snug mt-0.5">
                    {en
                      ? "AI-hosted discussion summarizing key insights from your course materials"
                      : "Bản thu hội thoại AI tổng hợp kiến thức từ tài liệu lớp học"}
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
                <span>
                  {en ? "Create audio overview" : "Tạo bản thu âm thanh"}
                </span>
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
              {en ? "Quick creation tools" : "Công cụ khởi tạo nhanh"}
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
                    } else if (tool.kind === "slide-deck") {
                      setSlideDeckModalOpen(true);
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
                      {en ? tool.labelEn : tool.labelVi}
                    </p>
                    <p className="text-[11px] text-fg-muted leading-snug mt-0.5">
                      {en ? tool.descriptionEn : tool.descriptionVi}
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
              {en ? "Created learning materials" : "Học liệu đã tạo"}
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
                {en
                  ? "No learning materials created yet"
                  : "Chưa có học liệu nào được tạo"}
              </p>
              <p className="text-[11px] text-fg-muted mt-1 leading-relaxed">
                {en
                  ? "Choose a tool above to generate video lectures, Bloom questions, quizzes, or study guides."
                  : "Chọn công cụ phía trên để tạo video bài giảng, câu hỏi Bloom, đề kiểm tra hoặc tài liệu ôn tập."}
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
                      ? `${en ? "Audio" : "Âm thanh"} ${p.ttsCompleted ?? 0}/${p.ttsTotal}`
                      : (p?.message ??
                        (en ? "Generating..." : "Đang khởi tạo..."));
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
                          aria-label={
                            en ? "Cancel generation" : "Huỷ quá trình tạo"
                          }
                          title={en ? "Cancel" : "Huỷ"}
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
                  <div
                    key={output.id}
                    className="group/item w-full flex items-center gap-1.5 px-2 py-1.5 rounded-xl hover:bg-elevated dark:hover:bg-elevated transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedOutput(output)}
                      className="flex-1 min-w-0 flex items-center gap-2.5 px-0.5 py-0.5 text-left"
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
                            {formatRelativeDate(output.createdAt, locale)}
                          </span>
                          {output.status === "error" && (
                            <span className="text-[10px] text-red-500 font-semibold flex items-center gap-0.5">
                              <span className="material-symbols-outlined text-[10px]">
                                error
                              </span>
                              {en ? "Error" : "Lỗi"}
                            </span>
                          )}
                          {output.status === "cancelled" && (
                            <span className="text-[10px] text-fg-muted font-semibold flex items-center gap-0.5">
                              <span className="material-symbols-outlined text-[10px]">
                                cancel
                              </span>
                              {en ? "Cancelled" : "Đã huỷ"}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                    {output.status === "ready" && (
                      <button
                        type="button"
                        onClick={() =>
                          setPublished.mutate({
                            id: output.id,
                            isPublished: !(output.isPublished ?? true),
                          })
                        }
                        disabled={setPublished.isPending}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 transition-colors ${
                          output.isPublished !== false
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                            : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                        }`}
                        title={
                          output.isPublished !== false
                            ? en
                              ? "Visible to students — click to hide"
                              : "Đang mở cho sinh viên — bấm để ẩn"
                            : en
                              ? "Draft (hidden) — click to publish"
                              : "Bản nháp — bấm để công khai"
                        }
                      >
                        {output.isPublished !== false
                          ? en
                            ? "Public"
                            : "Mở"
                          : en
                            ? "Draft"
                            : "Nháp"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedOutput(output)}
                      aria-label={en ? "Open material" : "Mở học liệu"}
                      className="text-fg-secondary group-hover/item:text-fg-muted transition-colors shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        chevron_right
                      </span>
                    </button>
                  </div>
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
      <SlideDeckModal
        open={slideDeckModalOpen}
        onClose={() => setSlideDeckModalOpen(false)}
        notebookId={notebookId}
      />
    </>
  );
}
