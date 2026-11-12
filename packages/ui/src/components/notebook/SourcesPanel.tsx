"use client";

import { useState } from "react";
import { formatLocaleTag, Link, useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast } from "./Toast";

type Props = {
  notebookId: string;
  onOpenUpload: () => void;
  onOpenDeepResearch: (query?: string) => void;
  selectedSourceIds: string[];
  setSelectedSourceIds: (ids: string[]) => void;
};

const STATUS_LABELS_VI: Record<string, string> = {
  uploading: "Đang tải tệp",
  ready: "Sẵn sàng",
  pending: "Đang chờ",
  parsing: "Đang đọc tệp",
  embedding: "Đang lập chỉ mục",
  error: "Lỗi xử lý",
};

const STATUS_LABELS_EN: Record<string, string> = {
  uploading: "Uploading file",
  ready: "Ready",
  pending: "Pending",
  parsing: "Parsing file",
  embedding: "Indexing",
  error: "Error",
};

function hasCredentialError(source: { status: string; error?: string | null }) {
  return (
    source.status === "error" && source.error === "CREDENTIAL_DECRYPT_FAILED"
  );
}

export function SourcesPanel({
  notebookId,
  onOpenUpload,
  onOpenDeepResearch,
  selectedSourceIds,
  setSelectedSourceIds,
}: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const statusLabels = en ? STATUS_LABELS_EN : STATUS_LABELS_VI;
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);
  const [searchMode, setSearchMode] = useState<"local" | "web">("local");
  const [searchType, setSearchType] = useState<"fast" | "deep">("fast");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    {
      url: string;
      title: string;
      snippet: string;
    }[]
  >([]);

  const utils = trpc.useUtils();
  const list = trpc.source.list.useQuery(
    { notebookId },
    { refetchInterval: 2500 },
  );
  const addFromUrl = trpc.source.addFromUrl.useMutation({
    onSuccess: () => {
      utils.source.list.invalidate({ notebookId });
      showToast(en ? "Source added to course" : "Đã thêm tài liệu vào lớp học");
    },
    onError: (e) => showToast(e.message),
  });
  const del = trpc.source.delete.useMutation({
    onSuccess: () => utils.source.list.invalidate({ notebookId }),
  });
  const setPublished = trpc.source.setPublished.useMutation({
    onSuccess: () => {
      utils.source.list.invalidate({ notebookId });
      utils.classroom.teacherDashboardStats.invalidate();
    },
    onError: (e) => showToast(e.message),
  });
  const retry = trpc.source.retry.useMutation({
    onSuccess: () => {
      utils.source.list.invalidate({ notebookId });
      showToast(
        en ? "Retrying source processing..." : "Đang thử xử lý lại tài liệu...",
      );
    },
    onError: (e) => showToast(e.message),
  });
  const searchWeb = trpc.search.web.useMutation({
    onSuccess: (r) => setResults(r),
    onError: (e) => showToast(e.message),
  });

  function runSearch() {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    if (searchMode !== "web") return;
    if (searchType === "deep") {
      onOpenDeepResearch(q);
      return;
    }
    searchWeb.mutate({ query: q, mode: "fast", limit: 8 });
  }

  async function addAll() {
    const settled = await Promise.allSettled(
      results.map((r) =>
        addFromUrl.mutateAsync({ notebookId, url: r.url, title: r.title }),
      ),
    );
    const succeeded = settled.filter((r) => r.status === "fulfilled").length;
    utils.source.list.invalidate({ notebookId });
    showToast(
      en
        ? `Added ${succeeded}/${results.length} sources`
        : `Đã thêm ${succeeded}/${results.length} tài liệu`,
    );
  }

  function toggleSelected(id: string) {
    if (selectedSourceIds.includes(id)) {
      setSelectedSourceIds(selectedSourceIds.filter((x) => x !== id));
    } else {
      setSelectedSourceIds([...selectedSourceIds, id]);
    }
  }

  const localFiltered = (list.data ?? []).filter((s) =>
    query ? s.title.toLowerCase().includes(query.toLowerCase()) : true,
  );

  return (
    <>
      <div className="p-4 flex items-center justify-between border-b border-border-subtle shrink-0">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-lg text-fg-accent">
            library_books
          </span>
          <h2 className="font-semibold text-fg-secondary">
            {en ? "Learning materials" : "Tài liệu học tập"}
          </h2>
        </div>
        <span className="text-xs text-fg-muted font-medium">
          {(list.data ?? []).length.toLocaleString(formatLocaleTag(locale))}{" "}
          {en
            ? (list.data ?? []).length === 1
              ? "source"
              : "sources"
            : "nguồn"}
        </span>
      </div>

      <div className="px-4 pt-4 flex flex-col gap-3.5 overflow-y-auto flex-1 pb-6">
        <button
          type="button"
          onClick={onOpenUpload}
          className="w-full flex items-center justify-center gap-2 py-2.5 border border-border-subtle rounded-full text-sm font-semibold hover:bg-accent-soft dark:hover:bg-elevated transition-colors text-fg-accent"
        >
          <span className="material-symbols-outlined">add</span>
          <span>{en ? "Add sources" : "Thêm tài liệu"}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDeepResearch()}
          className="w-full text-left p-3 rounded-xl bg-accent-soft border border-fg-accent/20 flex gap-3 cursor-pointer hover:border-fg-accent/40 transition-colors"
        >
          <span className="material-symbols-outlined text-fg-accent mt-0.5 shrink-0">
            travel_explore
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-fg-accent">
              {en ? "Deep academic research" : "Tìm kiếm học liệu chuyên sâu"}
            </span>
            <p className="text-[11px] text-fg-secondary leading-relaxed">
              {en
                ? "Expand reference sources and synthesize an academic report"
                : "Mở rộng nguồn tham khảo và tổng hợp báo cáo học thuật"}
            </p>
          </div>
        </button>

        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-fg-muted text-lg pointer-events-none">
            search
          </span>
          <input
            aria-label={
              searchMode === "web"
                ? en
                  ? "Search learning materials on the web"
                  : "Tìm kiếm học liệu trên web"
                : en
                  ? "Search within course sources"
                  : "Tìm kiếm trong tài liệu của lớp"
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") runSearch();
            }}
            className="w-full bg-elevated border border-border-subtle/60 rounded-full py-2 pl-10 pr-4 text-sm placeholder:text-fg-muted text-fg-secondary"
            placeholder={
              searchMode === "web"
                ? en
                  ? "Search the web..."
                  : "Tìm kiếm trên web..."
                : en
                  ? "Filter course sources..."
                  : "Tìm trong tài liệu lớp học..."
            }
            type="text"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-elevated rounded-lg">
          <button
            type="button"
            onClick={() => {
              setSearchMode("local");
              setResults([]);
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              searchMode === "local"
                ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-fg-accent"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            <span className="material-symbols-outlined text-sm">folder</span>
            <span>{en ? "Course files" : "Tài liệu lớp"}</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchMode("web")}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              searchMode === "web"
                ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-fg-accent"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            <span className="material-symbols-outlined text-sm">language</span>
            <span>{en ? "Web search" : "Tìm trên Web"}</span>
          </button>
        </div>

        {searchMode === "web" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchType("fast")}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                searchType === "fast"
                  ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                  : "text-fg-muted hover:text-green-700 dark:hover:text-green-300"
              }`}
            >
              <span className="material-symbols-outlined text-xs">bolt</span>
              <span>{en ? "Fast" : "Nhanh"}</span>
            </button>
            <button
              type="button"
              onClick={() => setSearchType("deep")}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                searchType === "deep"
                  ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                  : "text-fg-muted hover:text-green-700 dark:hover:text-green-300"
              }`}
            >
              <span className="material-symbols-outlined text-xs">science</span>
              <span>{en ? "Deep" : "Chuyên sâu"}</span>
            </button>
          </div>
        )}

        {searchMode === "web" &&
          (results.length > 0 || searchWeb.isPending) && (
            <div
              className="mt-1 p-3 bg-elevated rounded-xl border border-border-subtle flex flex-col max-h-[60vh]"
              aria-live="polite"
            >
              <div className="flex items-center justify-between mb-2 shrink-0">
                <span className="text-xs font-medium text-fg-secondary">
                  {searchWeb.isPending
                    ? en
                      ? "Searching..."
                      : "Đang tìm kiếm..."
                    : en
                      ? `${results.length} results`
                      : `${results.length} kết quả`}
                </span>
                {results.length > 0 && (
                  <button
                    type="button"
                    onClick={addAll}
                    disabled={addFromUrl.isPending}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-full font-medium transition-colors disabled:opacity-50"
                  >
                    {en ? "Add all" : "Thêm tất cả"}
                  </button>
                )}
              </div>
              <div className="space-y-2 overflow-y-auto flex-1">
                {results.map((r) => (
                  <div
                    key={r.url}
                    className="p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-border-strong text-xs"
                  >
                    <p className="font-medium text-fg-secondary line-clamp-2">
                      {r.title}
                    </p>
                    <p className="text-fg-muted line-clamp-2 mt-1">
                      {r.snippet}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline truncate max-w-[60%]"
                      >
                        {new URL(r.url).hostname}
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await addFromUrl.mutateAsync({
                              notebookId,
                              url: r.url,
                              title: r.title,
                            });
                            showToast(
                              en ? `Added: ${r.title}` : `Đã thêm: ${r.title}`,
                            );
                          } catch (e) {
                            showToast((e as Error).message);
                          }
                        }}
                        className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-fg-accent hover:bg-blue-200 transition-colors"
                      >
                        {en ? "Add" : "Thêm"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        <div className="flex flex-col gap-1.5 mt-1" aria-live="polite">
          {list.data?.some(hasCredentialError) && (
            <div className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-xs leading-relaxed text-fg-secondary">
              <p>
                {en
                  ? "The saved AI API key could not be read. Save it again, then select Retry on the affected sources."
                  : "Không đọc được khóa API AI đã lưu. Hãy lưu lại khóa rồi bấm Thử lại ở tài liệu bị lỗi."}
              </p>
              <Link
                href="/settings/providers"
                className="mt-1 inline-block font-semibold text-fg-accent underline"
              >
                {en ? "AI provider settings" : "Cài đặt nhà cung cấp AI"}
              </Link>
            </div>
          )}
          {list.isPending && (
            <div className="space-y-2 animate-pulse">
              {["src-sk-1", "src-sk-2", "src-sk-3", "src-sk-4"].map((k) => (
                <div key={k} className="flex items-center gap-2 p-2">
                  <div className="w-4 h-4 bg-border-subtle rounded" />
                  <div className="w-5 h-5 bg-border-subtle rounded" />
                  <div className="flex-1 space-y-1">
                    <div className="h-4 w-3/4 bg-border-subtle rounded" />
                    <div className="h-2.5 w-1/3 bg-border-subtle rounded" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {!list.isPending && localFiltered.length === 0 && (
            <div className="mt-6 flex flex-col items-center justify-center text-center px-4 opacity-75">
              <span className="material-symbols-outlined text-4xl mb-2.5 text-fg-muted">
                description
              </span>
              <p className="text-sm font-medium text-fg-secondary">
                {en
                  ? "Course materials will appear here"
                  : "Tài liệu học tập sẽ hiển thị tại đây"}
              </p>
              <p className="text-xs mt-1.5 text-fg-muted leading-relaxed">
                {en
                  ? 'Click "Add sources" above to upload PDFs, Word docs, slides, text notes, or web links.'
                  : 'Nhấn "Thêm tài liệu" phía trên để tải lên giáo trình PDF, Word, Slide, văn bản hoặc liên kết web.'}
              </p>
            </div>
          )}
          {localFiltered.map((s) => (
            <div key={s.id}>
              <div
                className={`group flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-elevated transition-colors ${
                  s.status === "error"
                    ? "bg-red-50/50 dark:bg-danger/5 border border-danger/30 dark:border-red-500/10"
                    : ""
                } ${expandedSourceId === s.id ? "bg-gray-50 dark:bg-elevated" : ""}`}
              >
                <input
                  type="checkbox"
                  aria-label={
                    en ? `Select source ${s.title}` : `Chọn tài liệu ${s.title}`
                  }
                  checked={selectedSourceIds.includes(s.id)}
                  onChange={() => toggleSelected(s.id)}
                  className="shrink-0 cursor-pointer"
                  disabled={s.status === "error"}
                />
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSourceId(expandedSourceId === s.id ? null : s.id)
                  }
                  aria-expanded={expandedSourceId === s.id}
                  className="flex-1 min-w-0 flex items-center gap-2 text-left"
                >
                  <span
                    className={`material-symbols-outlined text-lg shrink-0 ${
                      s.status === "ready"
                        ? "text-blue-500"
                        : s.status === "error"
                          ? "text-red-500"
                          : "text-fg-muted animate-pulse"
                    }`}
                  >
                    {s.status === "error"
                      ? "error"
                      : s.kind === "link"
                        ? "link"
                        : s.kind === "note"
                          ? "edit_note"
                          : s.kind === "text"
                            ? "text_snippet"
                            : "description"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate text-fg-secondary">
                      {s.title}
                    </p>
                    <p
                      className={`text-[10px] ${
                        s.status === "error"
                          ? "text-red-500 dark:text-red-400"
                          : "text-fg-muted"
                      }`}
                    >
                      {statusLabels[s.status] ?? s.status}
                      {hasCredentialError(s)
                        ? en
                          ? " — Saved API key unreadable"
                          : " — Không đọc được khóa API"
                        : s.error
                          ? ` — ${s.error.slice(0, 60)}`
                          : ""}
                    </p>
                  </div>
                  <span
                    className={`material-symbols-outlined text-sm text-fg-muted transition-transform shrink-0 ${expandedSourceId === s.id ? "rotate-180" : ""}`}
                  >
                    expand_more
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPublished.mutate({
                      id: s.id,
                      isPublished: !(s.isPublished ?? true),
                    })
                  }
                  disabled={setPublished.isPending}
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold transition-colors shrink-0 border ${
                    s.isPublished !== false
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/20"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25 hover:bg-amber-500/20"
                  }`}
                  title={
                    s.isPublished !== false
                      ? en
                        ? "Published to students — click to set Draft"
                        : "Đang mở cho sinh viên — bấm để chuyển Nháp"
                      : en
                        ? "Draft (hidden from students) — click to Publish"
                        : "Bản nháp (ẩn với sinh viên) — bấm để Công khai"
                  }
                >
                  {s.isPublished !== false
                    ? en
                      ? "Public"
                      : "Mở"
                    : en
                      ? "Draft"
                      : "Nháp"}
                </button>
                {s.status === "error" && (
                  <button
                    type="button"
                    onClick={() => retry.mutate({ id: s.id })}
                    disabled={retry.isPending}
                    className="p-1 text-blue-500 hover:opacity-80 dark:text-fg-accent transition-opacity shrink-0"
                    title={en ? "Retry" : "Thử lại"}
                    aria-label={
                      en
                        ? `Retry processing source ${s.title}`
                        : `Thử xử lý lại tài liệu ${s.title}`
                    }
                  >
                    <span className="material-symbols-outlined text-base">
                      refresh
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => del.mutate({ id: s.id })}
                  className={`p-1 transition-opacity shrink-0 ${
                    s.status === "error"
                      ? "opacity-100 text-red-400 hover:text-red-600"
                      : "opacity-0 group-hover:opacity-100 focus:opacity-100 text-fg-muted hover:text-red-500"
                  }`}
                  title={en ? "Delete source" : "Xoá tài liệu"}
                  aria-label={
                    en ? `Delete source ${s.title}` : `Xoá tài liệu ${s.title}`
                  }
                >
                  <span className="material-symbols-outlined text-base">
                    {s.status === "error" ? "close" : "delete"}
                  </span>
                </button>
              </div>

              {/* Expanded content */}
              {expandedSourceId === s.id && s.content && (
                <div className="ml-7 mr-1 mb-2 p-3 rounded-xl bg-gray-50 dark:bg-elevated/50 border border-border-subtle max-h-[40vh] overflow-y-auto">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
                      {en ? "Extracted content" : "Nội dung trích xuất"}
                    </span>
                    {s.uri && (
                      <a
                        href={s.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-blue-500 hover:underline flex items-center gap-0.5"
                      >
                        <span className="material-symbols-outlined text-[12px]">
                          open_in_new
                        </span>
                        {en ? "Open original" : "Mở gốc"}
                      </a>
                    )}
                  </div>
                  <div className="text-xs text-fg-muted leading-relaxed whitespace-pre-wrap">
                    {s.content.slice(0, 5000)}
                    {s.content.length > 5000 && (
                      <span className="text-fg-muted italic">
                        {" "}
                        {en
                          ? `... (${s.content.length.toLocaleString(formatLocaleTag(locale))} characters total)`
                          : `... (tổng ${s.content.length.toLocaleString(formatLocaleTag(locale))} ký tự)`}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* No content message for errored/pending sources */}
              {expandedSourceId === s.id && !s.content && (
                <div className="ml-7 mr-1 mb-2 p-3 rounded-xl bg-gray-50 dark:bg-elevated/50 border border-border-subtle">
                  <p className="text-xs text-fg-muted italic">
                    {s.status === "error"
                      ? en
                        ? "Unable to read content (processing failed)"
                        : "Không thể đọc nội dung (tài liệu gặp lỗi khi xử lý)"
                      : s.status === "pending" ||
                          s.status === "parsing" ||
                          s.status === "embedding"
                        ? en
                          ? "Source is being parsed and indexed..."
                          : "Tài liệu đang được xử lý và lập chỉ mục..."
                        : en
                          ? "No content available"
                          : "Chưa có nội dung hiển thị"}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
