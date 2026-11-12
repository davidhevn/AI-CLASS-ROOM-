"use client";

import { type UIMessage, useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLocale } from "../../contexts";
import { useTransport } from "../../contexts/transport";
import { trpc } from "../../trpc/client";
import { showToast } from "./Toast";

/* ── Citation types ─────────────────────────────────────────── */
type CitationEntry = {
  title: string;
  snippet: string;
  sourceId: string;
};
type CitationLookup = Record<number, CitationEntry>;
type CitationsMap = Map<string, CitationLookup>;

const STARTER_QUESTIONS_VI = [
  "Tóm tắt các nội dung cốt lõi của tài liệu",
  "Những khái niệm và thuật ngữ quan trọng nhất là gì?",
  "Lập kế hoạch ôn tập và câu hỏi kiểm tra trọng tâm",
];

const STARTER_QUESTIONS_EN = [
  "Summarize the core topics of the course materials",
  "What are the most important concepts and key terms?",
  "Create a study plan and key review questions",
];

/**
 * Convert citation markers into inline code so ReactMarkdown renders them as badges.
 * Handles: [^1], [1], [^1, ^6], [1, 2, 5], [^1, ^2, ^5] etc.
 */
function preprocessMarkdown(text: string): string {
  let expanded = text.replace(
    /\[(\^?\d{1,2}(?:\s*,\s*\^?\d{1,2})*)\]/g,
    (_, inner: string) => {
      const nums = inner.split(",").map((s) => s.trim().replace(/^\^/, ""));
      return nums.map((n) => `\`[${n}]\``).join(" ");
    },
  );
  // Also detect video timestamp markers like [01:25], [12:30], [01:15:30]
  expanded = expanded.replace(
    /\[(\d{1,2}:\d{2}(?::\d{2})?)\]/g,
    (_, time) => `\`[time:${time}]\``,
  );
  return expanded;
}

/* ── ChatErrorBanner ─────────────────────────────────────────── */
function ChatErrorBanner({ err, en }: { err: unknown; en: boolean }) {
  const chain: { message: string; isWrapper: boolean }[] = [];
  // biome-ignore lint/suspicious/noExplicitAny: walking unknown error chain
  let cur: any = err;
  const seen = new Set<unknown>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const message =
      typeof cur === "string" ? cur : (cur.message ?? String(cur));
    const isWrapper =
      typeof message === "string" && message.startsWith("Failed query:");
    chain.push({ message, isWrapper });
    cur = (cur as { cause?: unknown }).cause;
  }

  const headline =
    chain.find((c) => !c.isWrapper)?.message ??
    chain[0]?.message ??
    String(err);
  const diagnostics = chain
    .filter((c, i) => c.message !== headline || i > 0)
    .map((c) => c.message);
  const credentialFailure = /CREDENTIAL_DECRYPT_FAILED|unable to authenticate data|unsupported state/i.test(headline);
  const displayHeadline = credentialFailure
    ? en
      ? "The saved API key could not be read. Save it again in Settings → AI Providers."
      : "Không thể đọc khóa API đã lưu. Hãy lưu lại khóa trong Cài đặt → Nhà cung cấp AI."
    : headline;

  return (
    <div
      role="alert"
      className="max-w-[85%] rounded-2xl px-4 py-3 bg-danger/10 border border-danger/40"
    >
      <div className="flex items-center gap-2 mb-1.5">
        <span className="material-symbols-outlined text-[16px] text-danger">
          error
        </span>
        <span className="text-xs font-bold uppercase tracking-widest text-danger">
          {en ? "AI response error" : "Lỗi phản hồi AI"}
        </span>
      </div>
      <p className="text-sm text-danger leading-relaxed break-words">
        {displayHeadline}
      </p>
      <p className="text-[11px] text-fg-muted mt-2">
        {en
          ? "If the error persists, open Settings → Providers to check your AI connection or Settings → Models to synchronize the embedding model."
          : "Nếu lỗi tiếp diễn, vui lòng mở Cài đặt → Nhà cung cấp (Providers) để kiểm tra kết nối AI hoặc Cài đặt → Mô hình (Models) để đồng bộ mô hình nhúng."}
      </p>
      {!credentialFailure && diagnostics.length > 0 && (
        <details className="mt-2">
          <summary className="text-[11px] font-bold uppercase tracking-widest text-fg-muted cursor-pointer hover:text-fg-secondary">
            {en ? "Technical details" : "Chi tiết kỹ thuật"}
          </summary>
          <pre className="mt-2 max-h-48 overflow-y-auto text-[10px] text-fg-muted whitespace-pre-wrap break-words font-mono leading-relaxed bg-elevated rounded-lg p-2 border border-border-subtle">
            {diagnostics.join("\n\n")}
          </pre>
        </details>
      )}
    </div>
  );
}

/* ── AssistantMessage with clickable citation popovers ─────── */
function AssistantMessage({
  messageId,
  text,
  citationsMap,
  isStreaming,
  en,
  children,
}: {
  messageId: string;
  text: string;
  citationsMap: CitationsMap;
  isStreaming: boolean;
  en: boolean;
  children?: ReactNode;
}) {
  const [popover, setPopover] = useState<{
    n: number;
    title: string;
    snippet: string;
    rect: DOMRect;
  } | null>(null);

  useEffect(() => {
    if (!popover) return;
    function close() {
      setPopover(null);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [popover]);

  useEffect(() => {
    if (!popover) return;
    function close() {
      setPopover(null);
    }
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [popover]);

  function handleCitationClick(n: number, event: React.MouseEvent) {
    event.stopPropagation();
    const lookup = citationsMap.get(messageId);
    if (!lookup?.[n]) return;
    const rect = (event.target as HTMLElement).getBoundingClientRect();
    setPopover({ n, title: lookup[n].title, snippet: lookup[n].snippet, rect });
  }

  return (
    <div className="relative">
      <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1.5 prose-headings:my-2 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 prose-pre:bg-accent-soft dark:prose-pre:bg-elevated prose-pre:rounded-lg prose-code:text-blue-600 dark:prose-code:text-fg-accent">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            code: ({ children: codeChildren, className }) => {
              const raw = String(codeChildren);
              const timeMatch = raw.match(
                /^\[time:(\d{1,2}:\d{2}(?::\d{2})?)\]$/,
              );
              if (timeMatch && !className) {
                const timeStr = timeMatch[1];
                const parts = timeStr.split(":").map(Number);
                const totalSeconds =
                  parts.length === 3
                    ? parts[0] * 3600 + parts[1] * 60 + parts[2]
                    : parts[0] * 60 + parts[1];
                return (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.dispatchEvent(
                        new CustomEvent("classroom:seek-video", {
                          detail: { seconds: totalSeconds, timestamp: timeStr },
                        }),
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-mono font-bold mx-1 align-middle hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors shadow-sm"
                    title={
                      en
                        ? `Jump to timestamp ${timeStr} in video lecture`
                        : `Nhảy tới mốc thời gian ${timeStr} trong video bài giảng`
                    }
                    aria-label={
                      en
                        ? `Play video at timestamp ${timeStr}`
                        : `Phát video tại mốc thời gian ${timeStr}`
                    }
                  >
                    <span className="material-symbols-outlined text-[13px] text-rose-600 dark:text-rose-400">
                      play_circle
                    </span>
                    {timeStr}
                  </button>
                );
              }
              const cite = raw.match(/^\[(\d{1,2})\]$/);
              if (cite && !className) {
                const n = Number.parseInt(cite[1], 10);
                const lookup = citationsMap.get(messageId);
                const hasCitation = !!lookup?.[n];
                return (
                  <button
                    type="button"
                    onClick={(e) => handleCitationClick(n, e)}
                    onMouseDown={(e) => e.stopPropagation()}
                    className={`inline-flex items-center justify-center w-5 h-5 rounded-full bg-fg-accent text-white text-[10px] font-bold mx-0.5 align-middle hover:bg-accent-hover transition-colors ${
                      hasCitation ? "cursor-pointer" : "cursor-help"
                    }`}
                    title={
                      hasCitation
                        ? en
                          ? `Citation ${n} — click to view source excerpt`
                          : `Nguồn trích dẫn ${n} — nhấn để xem đoạn gốc`
                        : en
                          ? `Citation ${n}`
                          : `Nguồn trích dẫn ${n}`
                    }
                    aria-label={
                      en
                        ? `View citation source ${n}`
                        : `Xem nguồn trích dẫn số ${n}`
                    }
                  >
                    {n}
                  </button>
                );
              }
              return <code className={className}>{codeChildren}</code>;
            },
          }}
        >
          {preprocessMarkdown(text)}
        </ReactMarkdown>
      </div>

      {isStreaming && (
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse ml-1 align-middle" />
      )}

      {/* Citation popover */}
      {popover && (
        <div
          role="dialog"
          aria-label={
            en ? `Citation source ${popover.n}` : `Trích dẫn nguồn ${popover.n}`
          }
          className="fixed z-[60] w-80 bg-elevated rounded-xl shadow-2xl border border-border-subtle overflow-hidden"
          style={{
            top: popover.rect.bottom + 8,
            left: Math.min(popover.rect.left, window.innerWidth - 340),
          }}
        >
          <div className="p-3 bg-accent-soft border-b border-fg-accent/20">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-fg-accent text-white text-[10px] font-bold shrink-0">
                {popover.n}
              </span>
              <span className="text-sm font-semibold text-fg-secondary truncate">
                {popover.title}
              </span>
            </div>
          </div>
          <div className="p-3 max-h-48 overflow-y-auto">
            <p className="text-xs text-fg-muted leading-relaxed whitespace-pre-wrap">
              {popover.snippet}
            </p>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}

type Props = {
  notebookId: string;
  sourceIds: string[];
  sourceCount: number;
  notebookTitle: string;
  notebookDescription: string | null;
  onOpenUpload: () => void;
  externalPrompt?: string | null;
  onExternalPromptConsumed?: () => void;
  readOnly?: boolean;
};

export function ChatPanel({
  notebookId,
  sourceIds,
  sourceCount,
  notebookTitle,
  notebookDescription,
  onOpenUpload,
  externalPrompt,
  onExternalPromptConsumed,
  readOnly,
}: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const starterQuestions = en ? STARTER_QUESTIONS_EN : STARTER_QUESTIONS_VI;
  const utils = trpc.useUtils();
  const scrollRef = useRef<HTMLDivElement>(null);

  // ─── Load persisted messages from DB ───────────────────────
  const historyQ = trpc.message.list.useQuery({ notebookId });
  const initialMessages = useMemo<UIMessage[]>(() => {
    if (!historyQ.data || historyQ.data.length === 0) return [];
    const rows = [...historyQ.data].reverse();
    return rows.map((r) => ({
      id: r.id,
      role: r.role as "user" | "assistant",
      parts: [{ type: "text" as const, text: r.content }],
      createdAt: new Date(r.createdAt),
    }));
  }, [historyQ.data]);

  // ─── Build citation lookup: messageId → { [n]: CitationEntry } ──
  const citationsMap = useMemo<CitationsMap>(() => {
    const map: CitationsMap = new Map();
    if (!historyQ.data) return map;
    for (const msg of historyQ.data) {
      if (msg.citations && Array.isArray(msg.citations)) {
        const lookup: CitationLookup = {};
        for (const c of msg.citations as {
          n: number;
          title: string;
          snippet: string;
          sourceId: string;
        }[]) {
          lookup[c.n] = {
            title: c.title,
            snippet: c.snippet,
            sourceId: c.sourceId,
          };
        }
        map.set(msg.id, lookup);
      }
    }
    return map;
  }, [historyQ.data]);

  // ─── Chat transport + hook ─────────────────────────────────
  const transportCtx = useTransport();
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: transportCtx.chat.url,
        body: () => ({ notebookId, sourceIds }),
      }),
    [notebookId, sourceIds, transportCtx.chat.url],
  );

  const { messages, sendMessage, status, setMessages, error } = useChat({
    transport,
  });
  const busy = status === "submitted" || status === "streaming";

  const seeded = useRef(false);
  useEffect(() => {
    if (!seeded.current && initialMessages.length > 0) {
      seeded.current = true;
      setMessages(initialMessages);
    }
  }, [initialMessages, setMessages]);

  const prevStatus = useRef(status);
  useEffect(() => {
    if (prevStatus.current === "streaming" && status === "ready") {
      utils.message.list.invalidate({ notebookId });
    }
    prevStatus.current = status;
  }, [status, utils.message.list, notebookId]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll when message count or busy state changes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, busy]);

  const [input, setInput] = useState("");

  const submitText = useCallback(
    async (text: string) => {
      if (!text || busy) return;
      setInput("");
      await sendMessage({ text });
    },
    [busy, sendMessage],
  );

  const prevExternalPrompt = useRef<string | null>(null);
  useEffect(() => {
    if (
      externalPrompt &&
      externalPrompt !== prevExternalPrompt.current &&
      !busy
    ) {
      prevExternalPrompt.current = externalPrompt;
      submitText(externalPrompt);
      onExternalPromptConsumed?.();
    }
  }, [externalPrompt, busy, submitText, onExternalPromptConsumed]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitText(input.trim());
  }

  function handleStarterClick(question: string) {
    setInput(question);
    submitText(question);
  }

  // ─── Message actions: Add as Source / Save as Note ─────────
  const addFromText = trpc.source.addFromText.useMutation({
    onSuccess: () => {
      utils.source.list.invalidate({ notebookId });
    },
  });

  function handleAddAsSource(text: string) {
    const title = `${text.slice(0, 60).replace(/\n/g, " ").trim()}...`;
    addFromText.mutate(
      {
        notebookId,
        title: `${en ? "Chat" : "Hội thoại"}: ${title}`,
        text,
        kind: "text",
      },
      {
        onSuccess: () =>
          showToast(
            en ? "Added to course sources" : "Đã thêm vào nguồn tài liệu",
          ),
        onError: (err) => showToast(err.message),
      },
    );
  }

  function handleSaveAsNote(text: string) {
    const title = `${text.slice(0, 60).replace(/\n/g, " ").trim()}...`;
    addFromText.mutate(
      {
        notebookId,
        title: `${en ? "Note" : "Ghi chú"}: ${title}`,
        text,
        kind: "note",
      },
      {
        onSuccess: () =>
          showToast(en ? "Saved as note" : "Đã lưu thành ghi chú"),
        onError: (err) => showToast(err.message),
      },
    );
  }

  return (
    <section className="flex-1 bg-surface rounded-2xl flex flex-col border border-border-subtle dark:border-transparent shadow-sm overflow-hidden min-h-0">
      <div className="p-4 flex items-center justify-between border-b border-border-subtle shrink-0">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-lg text-fg-accent">
            forum
          </span>
          <h2 className="font-semibold text-fg-secondary">
            {en ? "Contextual Q&A" : "Hỏi–đáp theo ngữ cảnh"}
          </h2>
        </div>
        <span className="text-xs text-fg-muted">
          {sourceIds.length > 0
            ? en
              ? `${sourceIds.length}/${sourceCount} sources selected`
              : `Đang chọn ${sourceIds.length}/${sourceCount} tài liệu`
            : en
              ? `${sourceCount} ${sourceCount === 1 ? "source" : "sources"}`
              : `${sourceCount} tài liệu`}
        </span>
      </div>

      <div
        ref={scrollRef}
        aria-live="polite"
        className="flex-1 flex flex-col overflow-y-auto p-4 gap-4 min-h-0"
      >
        {messages.length === 0 && sourceCount === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-fg-accent mb-4">
              <span className="material-symbols-outlined">upload_file</span>
            </div>
            <h3 className="text-lg font-semibold mb-1.5 text-fg-secondary dark:text-white">
              {readOnly
                ? en
                  ? "No published materials yet"
                  : "Chưa có tài liệu nào được mở"
                : en
                  ? "Add sources to start Q&A"
                  : "Thêm tài liệu để bắt đầu hỏi–đáp"}
            </h3>
            <p className="text-xs text-fg-muted max-w-xs mb-4 leading-relaxed">
              {readOnly
                ? en
                  ? "Your teacher has not published any course materials to this class yet."
                  : "Giáo viên hiện chưa mở tài liệu học tập nào cho lớp học này."
                : en
                  ? "Upload PDFs, Word docs, slides, or text so the AI assistant can answer grounded in your course materials."
                  : "Tải lên giáo trình PDF, Word, Slide hoặc văn bản để trợ lý AI giải đáp bám sát nội dung môn học."}
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="px-5 py-2.5 bg-elevated hover:bg-border-subtle dark:hover:bg-border-strong border border-border-subtle rounded-full text-sm font-semibold transition-colors text-fg-accent"
              >
                {en ? "Upload sources" : "Tải tài liệu lên"}
              </button>
            )}
          </div>
        )}

        {messages.length === 0 && sourceCount > 0 && (
          <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8">
            <div className="w-full max-w-md rounded-2xl bg-accent-soft p-6 sm:p-8 text-center border border-fg-accent/20">
              {notebookTitle === "Untitled notebook" ||
              notebookTitle === "Lớp học mới" ||
              notebookTitle === "New course" ? (
                <h3 className="text-xl font-semibold mb-3 text-fg-secondary dark:text-white">
                  {en
                    ? "Ready to discuss your course"
                    : "Sẵn sàng trao đổi về bài học"}
                </h3>
              ) : (
                <h3 className="text-xl sm:text-2xl font-semibold mb-3 text-fg-secondary dark:text-white">
                  {notebookTitle}
                </h3>
              )}
              {notebookDescription ? (
                <p className="text-sm text-fg-muted leading-relaxed mb-6">
                  {notebookDescription}
                </p>
              ) : (
                <p className="text-xs text-fg-muted leading-relaxed mb-5">
                  {en
                    ? "Pick a suggested prompt below or ask your own question about the course materials."
                    : "Chọn một câu hỏi gợi ý bên dưới hoặc nhập câu hỏi của bạn về nội dung học liệu."}
                </p>
              )}
              <div className="flex flex-col gap-2">
                {starterQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => handleStarterClick(question)}
                    disabled={busy}
                    className="w-full text-left px-4 py-2.5 rounded-xl bg-white/70 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 border border-border-subtle/60 dark:border-border-strong/50 text-xs sm:text-sm text-fg-secondary transition-colors disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[16px] align-middle mr-2 text-blue-500 dark:text-fg-accent">
                      arrow_forward
                    </span>
                    {question}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {messages.map((m) => {
          const text = (m.parts ?? [])
            .filter(
              (p): p is { type: "text"; text: string } => p.type === "text",
            )
            .map((p) => p.text)
            .join("");

          if (m.role === "user") {
            return (
              <div
                key={m.id}
                className="max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ml-auto bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm font-medium"
              >
                {text}
              </div>
            );
          }

          const isStreamingThis =
            status === "streaming" &&
            m.id === messages[messages.length - 1]?.id;

          return (
            <div key={m.id} className="max-w-[85%] group/msg">
              <div className="rounded-2xl px-4 py-3 text-sm leading-relaxed bg-elevated text-fg-secondary">
                <AssistantMessage
                  messageId={m.id}
                  text={text}
                  citationsMap={citationsMap}
                  isStreaming={isStreamingThis}
                  en={en}
                />
              </div>
              {text && (
                <div className="flex flex-wrap items-center gap-1 mt-1 opacity-0 group-hover/msg:opacity-100 focus-within:opacity-100 transition-opacity">
                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveAsNote(text)}
                        disabled={addFromText.isPending}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-fg-muted hover:bg-accent-soft dark:hover:bg-border-strong hover:text-fg-secondary transition-colors disabled:opacity-50"
                        title={en ? "Save as note" : "Lưu thành ghi chú"}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          edit_note
                        </span>
                        <span>{en ? "Save note" : "Lưu ghi chú"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddAsSource(text)}
                        disabled={addFromText.isPending}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-fg-muted hover:bg-accent-soft dark:hover:bg-border-strong hover:text-fg-secondary transition-colors disabled:opacity-50"
                        title={en ? "Add as source" : "Thêm vào tài liệu nguồn"}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          add_circle
                        </span>
                        <span>{en ? "Add as source" : "Thêm vào nguồn"}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(text);
                      showToast(
                        en
                          ? "Copied to clipboard"
                          : "Đã sao chép vào bộ nhớ tạm",
                      );
                    }}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-fg-muted hover:bg-accent-soft dark:hover:bg-border-strong hover:text-fg-secondary transition-colors"
                    title={en ? "Copy answer" : "Sao chép câu trả lời"}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      content_copy
                    </span>
                    <span>{en ? "Copy" : "Sao chép"}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {busy && messages.length === 0 && (
          <div className="max-w-[85%] rounded-2xl px-4 py-4 bg-elevated animate-pulse space-y-2.5">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-block w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <div className="h-3 w-24 bg-border-subtle dark:bg-gray-600 rounded" />
            </div>
            <div className="h-3 w-full bg-border-subtle dark:bg-gray-600 rounded" />
            <div className="h-3 w-5/6 bg-border-subtle dark:bg-gray-600 rounded" />
            <div className="h-3 w-4/6 bg-border-subtle dark:bg-gray-600 rounded" />
          </div>
        )}

        {busy &&
          messages.length > 0 &&
          messages[messages.length - 1].role === "user" && (
            <div className="max-w-[85%] rounded-2xl px-4 py-4 bg-elevated space-y-2.5">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-block w-2 h-2 rounded-full bg-fg-accent animate-pulse" />
                <div className="h-3 w-24 bg-border-subtle rounded animate-pulse" />
              </div>
              <div className="h-3 w-full bg-border-subtle rounded animate-pulse" />
              <div className="h-3 w-5/6 bg-border-subtle rounded animate-pulse" />
              <div className="h-3 w-3/6 bg-border-subtle rounded animate-pulse" />
            </div>
          )}

        {error && !busy && <ChatErrorBanner err={error} en={en} />}
      </div>

      <form
        onSubmit={onSubmit}
        className="p-3 sm:p-4 shrink-0 border-t border-border-subtle"
      >
        <div className="bg-elevated rounded-2xl px-3.5 py-2.5 flex items-center gap-2 border border-border-subtle/70 focus-within:border-fg-accent transition-colors">
          <input
            aria-label={
              en
                ? "Ask a question about the course materials"
                : "Nhập câu hỏi về nội dung bài học"
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            className="flex-1 bg-transparent border-none p-1 text-sm text-fg placeholder:text-fg-muted focus:outline-none disabled:opacity-60"
            placeholder={
              sourceCount === 0
                ? en
                  ? "Add sources to start asking questions..."
                  : "Thêm tài liệu để bắt đầu trao đổi..."
                : en
                  ? "Ask a question about your lectures, syllabus..."
                  : "Đặt câu hỏi về nội dung bài giảng, giáo trình..."
            }
            type="text"
          />
          <button
            type="submit"
            aria-label={en ? "Send question" : "Gửi câu hỏi"}
            disabled={!input.trim() || busy}
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              input.trim() && !busy
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-border-subtle text-fg-muted cursor-not-allowed"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_forward
            </span>
          </button>
        </div>
        <div className="text-center mt-1.5">
          <p className="text-[10px] text-fg-muted">
            {en
              ? "AI Class Room synthesizes from your sources; please verify important details."
              : "AI Class Room tổng hợp từ tài liệu nguồn; vui lòng đối chiếu lại các thông tin quan trọng."}
          </p>
        </div>
      </form>
    </section>
  );
}
