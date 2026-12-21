"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatLocaleTag,
  Link,
  useAuth,
  useLocale,
  useRouter,
} from "../../contexts";
import { trpc } from "../../trpc/client";
import { BrandLogo } from "../../components/BrandLogo";
import { ChatPanel } from "../../components/notebook/ChatPanel";
import { StudioExpandedModal } from "../../components/notebook/StudioExpandedModal";
import { StudioOutputView } from "../../components/notebook/StudioOutputView";
import { Toast } from "../../components/notebook/Toast";
import { ThemeToggle } from "../../components/ThemeToggle";
import { StudentExamRunner } from "./StudentExamRunner";

type StudentTab = "materials" | "studio" | "exams";

export function StudentClassView({
  id,
  initialTab,
  initialExamId,
}: {
  id: string;
  initialTab?: string;
  initialExamId?: string;
}) {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";

  const [tab, setTab] = useState<StudentTab>(() =>
    initialTab === "studio" || initialTab === "exams"
      ? initialTab
      : "materials",
  );
  const [activeExamId, setActiveExamId] = useState<string | null>(
    initialExamId || null,
  );
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);
  const [excludedSourceIds, setExcludedSourceIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [selectedStudioId, setSelectedStudioId] = useState<string | null>(null);
  const [isStudioExpanded, setIsStudioExpanded] = useState(false);

  const overviewQ = trpc.classroom.getClassOverview.useQuery(
    { notebookId: id },
    { enabled: !!auth.user },
  );
  const sourcesQ = trpc.source.list.useQuery(
    { notebookId: id },
    { enabled: !!auth.user },
  );
  const studioQ = trpc.studio.list.useQuery(
    { notebookId: id },
    { enabled: !!auth.user },
  );
  const watchQ = trpc.studio.myVideoProgress.useQuery(
    { notebookId: id },
    { enabled: !!auth.user && tab === "studio" },
  );
  const examsQ = trpc.questionBank.listExams.useQuery(
    { notebookId: id },
    { enabled: !!auth.user },
  );
  const attemptsQ = trpc.questionBank.listAttempts.useQuery(
    { notebookId: id },
    { enabled: !!auth.user },
  );

  const sources = sourcesQ.data ?? [];
  const allSourceIds = useMemo(() => sources.map((s) => s.id), [sources]);
  const selectedSourceIds = useMemo(
    () => allSourceIds.filter((sid) => !excludedSourceIds.has(sid)),
    [allSourceIds, excludedSourceIds],
  );

  const studioOutputs = studioQ.data ?? [];
  useEffect(() => {
    if (!selectedStudioId && studioOutputs.length > 0) {
      setSelectedStudioId(studioOutputs[0]!.id);
    }
  }, [selectedStudioId, studioOutputs]);

  const selectedStudio =
    studioOutputs.find((o) => o.id === selectedStudioId) ??
    studioOutputs[0] ??
    null;

  if (overviewQ.isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-fg-muted">
        {en ? "Loading class..." : "Đang tải lớp học..."}
      </div>
    );
  }

  if (overviewQ.isError || !overviewQ.data) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-fg">
          {overviewQ.error?.message ||
            (en
              ? "You do not have access to this class."
              : "Bạn chưa tham gia hoặc không có quyền truy cập lớp học này.")}
        </p>
        <Link
          href="/student"
          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
        >
          {en ? "Back to Student Portal" : "Quay lại cổng Sinh viên"}
        </Link>
      </main>
    );
  }

  const overview = overviewQ.data;
  const exams = examsQ.data ?? [];
  const attempts = attemptsQ.data ?? [];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-canvas">
      {/* Top Bar */}
      <header className="h-16 px-4 border-b border-border-subtle flex items-center justify-between gap-3 shrink-0 bg-surface/60 backdrop-blur">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/student"
            className="p-2 rounded-full hover:bg-elevated transition-colors shrink-0"
            title={en ? "Back to dashboard" : "Quay lại trang chủ"}
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white shrink-0">
            <BrandLogo variant="symbol" size="xs" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-fg truncate">
              {overview.title}
            </h1>
            <p className="text-[11px] text-fg-muted truncate">
              {en ? "Teacher: " : "GV: "}
              {overview.teacherName}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 bg-elevated p-1 rounded-xl border border-border-subtle">
          {(
            [
              {
                id: "materials" as const,
                icon: "chat",
                label: en ? "Materials & AI" : "Tài liệu & AI",
              },
              {
                id: "studio" as const,
                icon: "auto_awesome",
                label: en ? "Study Studio" : "Học liệu",
              },
              {
                id: "exams" as const,
                icon: "quiz",
                label: en ? "Exams & Grades" : "Kiểm tra & Điểm",
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                if (item.id !== "exams") setActiveExamId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                tab === item.id
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-fg-secondary hover:text-fg"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">
                {item.icon}
              </span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/settings/profile"
            className="p-2 rounded-full hover:bg-elevated text-fg-muted hover:text-fg transition-colors"
            title={en ? "Profile & Password" : "Hồ sơ & Mật khẩu"}
          >
            <span className="material-symbols-outlined text-[20px]">
              person
            </span>
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => auth.signOut().then(() => router.push("/"))}
            className="hidden sm:inline text-xs font-semibold text-fg-muted hover:text-fg px-2"
          >
            {en ? "Sign out" : "Thoát"}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex">
        {/* TAB 1: Published Sources + AI Tutor Chat */}
        {tab === "materials" && (
          <div className="flex-1 flex flex-col md:flex-row gap-3 p-3 overflow-hidden">
            {/* Published Sources Sidebar */}
            <aside className="w-full md:w-80 lg:w-96 shrink-0 bg-surface rounded-2xl border border-border-subtle flex flex-col overflow-hidden max-h-[38vh] md:max-h-none">
              <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">
                    description
                  </span>
                  <h2 className="text-sm font-semibold text-fg">
                    {en ? "Course Materials" : "Tài liệu môn học"}
                  </h2>
                </div>
                <span className="text-xs text-fg-muted">{sources.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {sources.length === 0 ? (
                  <p className="text-xs text-fg-muted text-center py-8">
                    {en
                      ? "No materials have been published yet."
                      : "Giáo viên chưa mở tài liệu nào."}
                  </p>
                ) : (
                  sources.map((s) => {
                    const checked = !excludedSourceIds.has(s.id);
                    const expanded = expandedSourceId === s.id;
                    return (
                      <div
                        key={s.id}
                        className="rounded-xl border border-border-subtle bg-elevated/50 overflow-hidden"
                      >
                        <div className="flex items-center gap-2 p-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setExcludedSourceIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(s.id)) next.delete(s.id);
                                else next.add(s.id);
                                return next;
                              })
                            }
                            aria-label={s.title}
                            className="accent-emerald-600 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSourceId(expanded ? null : s.id)
                            }
                            className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium text-fg truncate">
                              {s.title}
                            </span>
                            <span className="material-symbols-outlined text-[16px] text-fg-muted">
                              {expanded ? "expand_less" : "expand_more"}
                            </span>
                          </button>
                        </div>
                        {expanded && (
                          <div className="px-3 pb-3 pt-1 text-xs text-fg-secondary border-t border-border-subtle/60 max-h-52 overflow-y-auto whitespace-pre-wrap">
                            {s.content
                              ? s.content.slice(0, 4000)
                              : en
                                ? "No preview available"
                                : "Không có nội dung xem trước"}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </aside>

            {/* AI Tutor Chat */}
            <div className="flex-1 flex flex-col overflow-hidden">
              {overview.allowStudentAiChat ? (
                <ChatPanel
                  notebookId={id}
                  sourceIds={selectedSourceIds}
                  sourceCount={sources.length}
                  notebookTitle={overview.title}
                  notebookDescription={overview.description}
                  onOpenUpload={() => {}}
                  readOnly
                />
              ) : (
                <div className="flex-1 rounded-2xl border border-border-subtle bg-surface flex flex-col items-center justify-center p-8 text-center gap-2">
                  <span className="material-symbols-outlined text-4xl text-fg-muted">
                    chat_bubble_outline
                  </span>
                  <h3 className="text-sm font-semibold text-fg">
                    {en
                      ? "AI Tutor is paused for this class"
                      : "Gia sư AI hiện đang tạm tắt cho lớp này"}
                  </h3>
                  <p className="text-xs text-fg-muted max-w-sm">
                    {en
                      ? "You can still read published materials, view studio resources, and take exams."
                      : "Bạn vẫn có thể xem tài liệu, học liệu Studio và làm bài kiểm tra bình thường."}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Published Studio Outputs (Read-Only) */}
        {tab === "studio" && (
          <div className="flex-1 flex flex-col md:flex-row gap-3 p-3 overflow-hidden">
            <aside className="w-full md:w-80 shrink-0 bg-surface rounded-2xl border border-border-subtle flex flex-col overflow-hidden max-h-[32vh] md:max-h-none">
              <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
                <h2 className="text-sm font-semibold text-fg">
                  {en ? "Published Materials" : "Học liệu đã xuất bản"}
                </h2>
                <span className="text-xs text-fg-muted">
                  {studioOutputs.length}
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {studioOutputs.length === 0 ? (
                  <p className="text-xs text-fg-muted text-center py-8">
                    {en
                      ? "No studio outputs published yet."
                      : "Chưa có học liệu Studio nào được mở."}
                  </p>
                ) : (
                  studioOutputs.map((out) => (
                    <button
                      key={out.id}
                      type="button"
                      onClick={() => {
                        setIsStudioExpanded(false);
                        setSelectedStudioId(out.id);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors ${
                        selectedStudio?.id === out.id
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                          : "hover:bg-elevated text-fg-secondary"
                      }`}
                    >
                      <p className="truncate">{out.title}</p>
                      <p className="text-[10px] text-fg-muted uppercase mt-0.5">
                        {out.kind === "video-lecture" && !watchQ.isError
                          ? (() => {
                              const item = watchQ.data?.find((row) => row.id === out.id);
                              if (watchQ.isPending) return en ? "Loading progress…" : "Đang tải tiến độ…";
                              if (!item || item.status === "not_started") return en ? "Not started" : "Chưa xem";
                              return item.status === "completed"
                                ? (en ? "Completed" : "Đã hoàn thành")
                                : `${en ? "In progress" : "Đang học"} · ${item.percent}%`;
                            })()
                          : out.kind}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </aside>

            <div className="flex-1 bg-surface rounded-2xl border border-border-subtle flex flex-col overflow-hidden">
              {selectedStudio ? (
                <>
                  <div className="px-4 py-2.5 border-b border-border-subtle flex items-center justify-between gap-2 shrink-0">
                    <h3 className="text-sm font-semibold text-fg-primary truncate">
                      {selectedStudio.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsStudioExpanded(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-accent-soft text-xs font-medium text-fg-muted hover:text-fg-secondary transition-colors shrink-0"
                      title={en ? "Expand" : "Mở to"}
                      aria-label={en ? "Expand" : "Mở to"}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        open_in_full
                      </span>
                      <span>{en ? "Expand" : "Mở to"}</span>
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto min-h-0">
                    {isStudioExpanded ? (
                      <div className="h-full flex items-center justify-center p-6 text-xs text-fg-muted">
                        {en
                          ? "Viewing in expanded mode"
                          : "Đang hiển thị ở chế độ mở rộng"}
                      </div>
                    ) : (
                      <StudioOutputView output={selectedStudio} readOnly />
                    )}
                  </div>
                  <StudioExpandedModal
                    open={isStudioExpanded}
                    title={selectedStudio.title}
                    kindLabel={
                      selectedStudio.kind === "mind-map"
                        ? en ? "Mind Map" : "Sơ đồ tư duy"
                        : selectedStudio.kind === "video-lecture"
                          ? en ? "Video lesson" : "Video bài giảng"
                          : selectedStudio.kind === "slide-deck"
                            ? en ? "Lecture slides" : "Slide bài giảng"
                            : selectedStudio.kind === "flashcards"
                              ? en ? "Flashcards" : "Thẻ ghi nhớ"
                              : selectedStudio.kind === "study-guide"
                                ? en ? "Study guide" : "Hướng dẫn ôn tập"
                                : selectedStudio.kind === "briefing-doc"
                                  ? en ? "Briefing doc" : "Tài liệu tóm tắt"
                                  : selectedStudio.kind === "faq"
                                    ? en ? "FAQ" : "Câu hỏi thường gặp"
                                    : selectedStudio.kind === "timeline"
                                      ? en ? "Timeline" : "Dòng thời gian"
                                      : selectedStudio.kind === "audio-overview"
                                        ? en ? "Audio overview" : "Bản tin âm thanh"
                                        : selectedStudio.kind
                    }
                    kindIcon="auto_awesome"
                    badgeClassName="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    en={en}
                    onCollapse={() => setIsStudioExpanded(false)}
                  >
                    <StudioOutputView output={selectedStudio} readOnly />
                  </StudioExpandedModal>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-fg-muted p-8">
                  {en
                    ? "Select a learning material on the left to view."
                    : "Chọn một học liệu ở bên trái để xem nội dung."}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Exams & Student's Own Attempts */}
        {tab === "exams" && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {activeExamId ? (
              <StudentExamRunner
                examId={activeExamId}
                notebookId={id}
                onSubmitted={() => {
                  examsQ.refetch();
                  attemptsQ.refetch();
                }}
                onCancel={() => setActiveExamId(null)}
              />
            ) : (
              <div className="max-w-5xl mx-auto space-y-8">
                <section className="space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-fg-muted">
                    {en ? "Available Exams" : "Đề kiểm tra đang mở"}
                  </h2>
                  {exams.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border-subtle bg-surface p-8 text-center text-xs text-fg-muted">
                      {en
                        ? "No published exams in this class yet."
                        : "Lớp học chưa có đề kiểm tra nào đang mở."}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {exams.map((ex) => {
                        const myTries = attempts.filter(
                          (a) => a.examId === ex.id,
                        ).length;
                        const maxAttempts = ex.maxAttempts;
                        const outOfTries =
                          maxAttempts != null && myTries >= maxAttempts;
                        const pastDue =
                          !!ex.dueAt &&
                          new Date(ex.dueAt).getTime() < Date.now();
                        return (
                          <div
                            key={ex.id}
                            className="rounded-2xl border border-border-subtle bg-surface p-5 flex flex-col justify-between gap-4"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-fg">
                                  {ex.title}
                                </h3>
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                                  {ex.durationMinutes} {en ? "min" : "phút"}
                                </span>
                              </div>
                              <p className="text-xs text-fg-muted">
                                {ex.questionCount}{" "}
                                {en ? "questions" : "câu hỏi"} ·{" "}
                                {en
                                  ? `Attempts: ${myTries}/${maxAttempts ?? "Unlimited"}`
                                  : `Số lần làm: ${myTries}/${maxAttempts ?? "Không giới hạn"}`}
                              </p>
                              {ex.dueAt && (
                                <p
                                  className="text-[11px] text-amber-600 dark:text-amber-400"
                                  suppressHydrationWarning
                                >
                                  {en ? "Deadline: " : "Hạn nộp: "}
                                  {new Date(ex.dueAt).toLocaleString(
                                    formatLocaleTag(locale),
                                  )}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={outOfTries || pastDue}
                              onClick={() => setActiveExamId(ex.id)}
                              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-elevated disabled:text-fg-muted text-white text-xs font-semibold transition-colors"
                            >
                              {pastDue
                                ? en
                                  ? "Deadline passed"
                                  : "Đã hết hạn nộp"
                                : outOfTries
                                  ? en
                                    ? "Attempt limit reached"
                                    : "Đã hết lượt làm bài"
                                  : en
                                    ? "Start Exam"
                                    : "Bắt đầu làm bài"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-fg-muted">
                    {en ? "My Submissions" : "Lịch sử làm bài của bạn"}
                  </h2>
                  {attempts.length === 0 ? (
                    <p className="text-xs text-fg-muted">
                      {en
                        ? "You have not submitted any exams in this class yet."
                        : "Bạn chưa nộp bài kiểm tra nào trong lớp này."}
                    </p>
                  ) : (
                    <div className="rounded-2xl border border-border-subtle bg-surface divide-y divide-border-subtle">
                      {attempts.map((a) => {
                        const examTitle =
                          exams.find((e) => e.id === a.examId)?.title ??
                          (en ? "Exam" : "Đề kiểm tra");
                        return (
                          <div
                            key={a.id}
                            className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-fg">
                                {examTitle}
                              </p>
                              <p
                                className="text-fg-muted"
                                suppressHydrationWarning
                              >
                                {new Date(a.completedAt).toLocaleString(
                                  formatLocaleTag(locale),
                                )}
                              </p>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                              {a.score}/{a.maxScore} ({a.percent}%)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        )}
      </main>
      <Toast />
    </div>
  );
}
