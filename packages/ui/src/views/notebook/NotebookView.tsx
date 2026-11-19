"use client";

import { LoadingScreen } from "@notebooklm/ui/components/LoadingScreen";
import { ChatPanel } from "@notebooklm/ui/components/notebook/ChatPanel";
import { DeepResearchModal } from "@notebooklm/ui/components/notebook/DeepResearchModal";
import { ResizeHandle } from "@notebooklm/ui/components/notebook/ResizeHandle";
import { SourcesPanel } from "@notebooklm/ui/components/notebook/SourcesPanel";
import { StudioPanel } from "@notebooklm/ui/components/notebook/StudioPanel";
import { showToast, Toast } from "@notebooklm/ui/components/notebook/Toast";
import { UploadModal } from "@notebooklm/ui/components/notebook/UploadModal";
import { ThemeToggle } from "@notebooklm/ui/components/ThemeToggle";
import {
  formatLocaleTag,
  Link,
  useAuth,
  useLocale,
  useRouter,
} from "@notebooklm/ui/contexts";
import { trpc } from "@notebooklm/ui/trpc/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { ClassRosterGradebookTab } from "../teacher/ClassRosterGradebookTab";
import { ClassSharingModal } from "../teacher/ClassSharingModal";

export function NotebookView({ id }: { id: string }) {
  // ── Hooks (stable order on every render — Rules of Hooks) ──
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();

  const q = trpc.notebook.byId.useQuery(
    { id },
    { enabled: !!auth.user, refetchInterval: 4000 },
  );
  const sourcesQ = trpc.source.list.useQuery(
    { notebookId: id },
    { enabled: !!auth.user, refetchInterval: 2500 },
  );

  const [mobileTab, setMobileTab] = useState<"sources" | "chat" | "studio">(
    "chat",
  );
  const [sourcesWidth, setSourcesWidth] = useState(320);
  const [studioWidth, setStudioWidth] = useState(320);
  const [studioWide, setStudioWide] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deepOpen, setDeepOpen] = useState(false);
  const [deepQuery, setDeepQuery] = useState<string | undefined>(undefined);
  const [sharingOpen, setSharingOpen] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<"studio" | "roster">(
    "studio",
  );
  // Source selection model — track EXCLUSIONS, derive selected from the
  // current source list. Default state (no exclusions) means "every source
  // is part of the chat's RAG scope"; the user toggles a checkbox off to
  // remove a source from the chat's retrieval. Sources added later (via
  // upload, link ingest, deep-research) auto-join the selection because
  // they aren't in the excluded set. A source the user explicitly excluded
  // stays excluded across source-list refetches — survives polling, new
  // uploads, etc. — until they re-toggle it.
  const [excludedSourceIds, setExcludedSourceIds] = useState<Set<string>>(
    () => new Set(),
  );
  const allSourceIds = useMemo(
    () => (sourcesQ.data ?? []).map((s) => s.id),
    [sourcesQ.data],
  );
  const selectedSourceIds = useMemo(
    () => allSourceIds.filter((id) => !excludedSourceIds.has(id)),
    [allSourceIds, excludedSourceIds],
  );
  // Adapter: SourcesPanel's checkbox handler still calls
  // setSelectedSourceIds(newIds). Translate that new selection back into
  // the excluded set we actually persist. ChatPanel keeps reading
  // `sourceIds={selectedSourceIds}` unchanged.
  const setSelectedSourceIds = useCallback(
    (newIds: string[]) => {
      const selected = new Set(newIds);
      setExcludedSourceIds(
        new Set(allSourceIds.filter((id) => !selected.has(id))),
      );
    },
    [allSourceIds],
  );
  const [chatPrompt, setChatPrompt] = useState<string | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");

  const analyticsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const addFromText = trpc.source.addFromText.useMutation({
    onSuccess: () => {
      utils.source.list.invalidate({ notebookId: id });
      setNoteOpen(false);
      setNoteText("");
      showToast(en ? "Note saved" : "Đã lưu ghi chú");
    },
  });

  const updateNotebook = trpc.notebook.update.useMutation({
    onSuccess: () => {
      utils.notebook.byId.invalidate({ id });
      setEditTitle("");
      setSettingsOpen(false);
      showToast(en ? "Course renamed" : "Đã đổi tên lớp học");
    },
    onError: (err) => showToast(err.message),
  });

  const deleteNotebook = trpc.notebook.delete.useMutation({
    onSuccess: () => {
      showToast(en ? "Course deleted" : "Đã xoá lớp học");
      router.push("/notebooks");
    },
    onError: (err) => showToast(err.message),
  });

  function handleRename() {
    const title = editTitle.trim();
    if (!title) return;
    updateNotebook.mutate({ id, title });
  }

  function handleDeleteNotebook() {
    if (
      !confirm(
        en
          ? "Are you sure you want to delete this course? This action cannot be undone."
          : "Bạn có chắc chắn muốn xoá lớp học này? Hành động này không thể hoàn tác.",
      )
    )
      return;
    deleteNotebook.mutate({ id });
  }

  // Close all dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        analyticsOpen &&
        analyticsRef.current &&
        !analyticsRef.current.contains(e.target as Node)
      ) {
        setAnalyticsOpen(false);
      }
      if (
        settingsOpen &&
        settingsRef.current &&
        !settingsRef.current.contains(e.target as Node)
      ) {
        setSettingsOpen(false);
      }
      if (
        profileOpen &&
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [analyticsOpen, settingsOpen, profileOpen]);

  function handleSaveNote() {
    const text = noteText.trim();
    if (!text) return;
    const title =
      text.slice(0, 60).replace(/\n/g, " ") + (text.length > 60 ? "..." : "");
    addFromText.mutate({
      notebookId: id,
      title: `${en ? "Note" : "Ghi chú"}: ${title}`,
      text,
      kind: "note",
    });
  }

  /** Called when a mindmap node is clicked – sends a contextual question to chat */
  const handleMindmapNodeClick = useCallback(
    (nodeText: string) => {
      setChatPrompt(
        en
          ? `Please explain the concept "${nodeText}" in detail based on the current sources in this course.`
          : `Hãy giải thích chi tiết khái niệm "${nodeText}" dựa trên các tài liệu hiện có trong lớp học.`,
      );
    },
    [en],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    // The desktop app uses TanStack Router's hash history, so a URL
    // like `/notebooks/abc?onboard=1` lives inside `window.location
    // .hash` (`#/notebooks/abc?onboard=1`) and `.search` is always
    // empty. The web app uses normal browser history, where the
    // query is in `.search`. Try the hash form first; fall back
    // to `.search` so this works for both.
    const hash = window.location.hash;
    const hashQueryIdx = hash.indexOf("?");
    const search =
      hashQueryIdx !== -1
        ? hash.slice(hashQueryIdx + 1)
        : window.location.search;
    const params = new URLSearchParams(search);
    if (params.get("onboard") === "1") {
      setUploadOpen(true);
      params.delete("onboard");
      const remaining = params.toString();
      // Strip the consumed param from whichever location it lived in
      // so a refresh doesn't re-trigger the modal.
      if (hashQueryIdx !== -1) {
        const hashPath = hash.slice(0, hashQueryIdx);
        const nextHash = remaining ? `${hashPath}?${remaining}` : hashPath;
        window.history.replaceState(
          {},
          "",
          `${window.location.pathname}${nextHash}`,
        );
      } else {
        const url = `${window.location.pathname}${remaining ? `?${remaining}` : ""}`;
        window.history.replaceState({}, "", url);
      }
    }
  }, []);

  // Real-time sign-out detection
  useEffect(() => {
    if (auth.status === "unauthenticated") {
      router.replace("/auth/sign-in");
    }
  }, [auth.status, router]);

  // ── Early returns AFTER every hook is registered. AuthGate keeps the
  // user present in normal flows; this guard is the brief sign-out window.
  if (!auth.user) {
    return (
      <LoadingScreen message={en ? "Loading course..." : "Đang tải lớp học..."} />
    );
  }
  const user = auth.user;

  if (q.isPending) {
    return (
      <div className="h-screen flex flex-col overflow-hidden bg-canvas dark:bg-canvas">
        {/* Skeleton header */}
        <div className="h-16 flex items-center px-4 gap-4 shrink-0 animate-pulse">
          <div className="w-8 h-8 bg-border-subtle rounded-full" />
          <div className="w-8 h-8 bg-border-subtle rounded-full" />
          <div className="h-5 w-48 bg-border-subtle rounded" />
        </div>
        {/* Skeleton panels */}
        <main
          id="main-content"
          className="flex-1 flex px-3 pb-3 gap-2 overflow-hidden"
        >
          {/* Sources skeleton */}
          <div className="w-[320px] shrink-0 bg-surface rounded-2xl p-4 animate-pulse space-y-3">
            <div className="h-5 w-20 bg-border-subtle rounded" />
            <div className="h-10 w-full bg-border-subtle rounded-full" />
            <div className="h-20 w-full bg-border-subtle rounded-xl" />
            <div className="space-y-2 mt-4">
              {["src-1", "src-2", "src-3", "src-4", "src-5"].map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-border-subtle rounded" />
                  <div className="w-5 h-5 bg-border-subtle rounded" />
                  <div className="flex-1 h-4 bg-border-subtle rounded" />
                </div>
              ))}
            </div>
          </div>
          {/* Chat skeleton */}
          <div className="flex-1 bg-surface rounded-2xl p-4 animate-pulse space-y-4">
            <div className="h-5 w-12 bg-border-subtle rounded" />
            <div className="flex-1 flex items-center justify-center">
              <div className="w-64 space-y-3">
                <div className="h-8 w-full bg-border-subtle rounded-xl mx-auto" />
                <div className="h-4 w-3/4 bg-border-subtle rounded mx-auto" />
                <div className="h-4 w-1/2 bg-border-subtle rounded mx-auto" />
              </div>
            </div>
            <div className="h-14 w-full bg-border-subtle rounded-3xl" />
          </div>
          {/* Studio skeleton */}
          <div className="w-[320px] shrink-0 bg-surface rounded-2xl p-4 animate-pulse space-y-3">
            <div className="h-5 w-16 bg-border-subtle rounded" />
            <div className="h-32 w-full bg-border-subtle rounded-2xl" />
            <div className="grid grid-cols-2 gap-2">
              {["std-1", "std-2", "std-3", "std-4", "std-5", "std-6"].map(
                (k) => (
                  <div key={k} className="h-14 bg-border-subtle rounded-xl" />
                ),
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!q.data) {
    return (
      <main
        id="main-content"
        className="min-h-screen flex items-center justify-center flex-col gap-3"
      >
        <p>{en ? "Course not found." : "Không tìm thấy lớp học."}</p>
        <Link href="/teacher" className="text-blue-600 hover:underline">
          {en ? "Back to courses" : "Quay lại danh sách lớp học"}
        </Link>
      </main>
    );
  }

  const n = q.data;
  const sources = sourcesQ.data ?? [];
  const readySourceCount = sources.filter(
    (source) => source.status === "ready",
  ).length;
  const pendingSourceCount = sources.filter((source) =>
    ["uploading", "pending", "parsing", "embedding"].includes(source.status),
  ).length;
  const sourceReadiness = {
    totalSourceCount: sources.length,
    readySourceCount,
    pendingSourceCount,
    isLoading: sourcesQ.isPending,
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-canvas dark:bg-canvas">
      <header className="h-16 flex items-center justify-between px-4 shrink-0 bg-canvas dark:bg-canvas">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/teacher"
            className="p-2 rounded-full hover:bg-border-subtle dark:hover:bg-elevated transition-colors shrink-0"
            title={en ? "Back to courses" : "Quay lại danh sách lớp học"}
            aria-label={en ? "Back to courses" : "Quay lại danh sách lớp học"}
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center text-white font-bold shrink-0">
              <BrandLogo variant="symbol" size="xs" />
            </div>
            {n.title === "Untitled notebook" ? (
              <span className="inline-block w-40 h-5 bg-border-subtle rounded animate-pulse" />
            ) : (
              <span className="text-base sm:text-lg font-medium text-fg-secondary truncate max-w-[160px] sm:max-w-[320px] md:max-w-[420px]">
                {n.title}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Add Note button in header action bar so it never overlaps ChatPanel composer */}
          <button
            type="button"
            onClick={() => {
              setNoteOpen(true);
              setTimeout(() => noteRef.current?.focus(), 100);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface hover:bg-border-subtle dark:hover:bg-elevated text-fg-secondary transition-colors border border-border-subtle text-xs sm:text-sm font-medium"
            title={en ? "Add new note" : "Thêm ghi chú mới"}
            aria-label={en ? "Add new note" : "Thêm ghi chú mới"}
          >
            <span className="material-symbols-outlined text-[18px] text-fg-accent">
              edit_note
            </span>
            <span className="hidden sm:inline">
              {en ? "Add note" : "Thêm ghi chú"}
            </span>
          </button>

          {/* Analytics dropdown */}
          <div ref={analyticsRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => {
                setAnalyticsOpen((v) => !v);
                setSettingsOpen(false);
                setProfileOpen(false);
              }}
              className="p-2 rounded-full hover:bg-border-subtle dark:hover:bg-elevated transition-colors"
              title={en ? "Course analytics" : "Thống kê lớp học"}
              aria-label={en ? "Course analytics" : "Thống kê lớp học"}
            >
              <span className="material-symbols-outlined">trending_up</span>
            </button>
            {analyticsOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-elevated rounded-xl shadow-xl border border-border-subtle p-4 z-50">
                <h3 className="text-sm font-semibold text-fg-secondary mb-3">
                  {en ? "Course analytics" : "Thống kê lớp học"}
                </h3>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-fg-muted">
                      {en ? "Total sources" : "Tổng số tài liệu"}
                    </span>
                    <span className="text-xs font-semibold text-fg-secondary">
                      {sources.length.toLocaleString(formatLocaleTag(locale))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-fg-muted">
                      {en ? "Ready" : "Sẵn sàng"}
                    </span>
                    <span className="text-xs font-medium text-success">
                      {readySourceCount.toLocaleString(formatLocaleTag(locale))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-fg-muted">
                      {en ? "Processing" : "Đang xử lý"}
                    </span>
                    <span className="text-xs font-medium text-warning">
                      {pendingSourceCount.toLocaleString(
                        formatLocaleTag(locale),
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-fg-muted">
                      {en ? "Errors" : "Lỗi xử lý"}
                    </span>
                    <span className="text-xs font-medium text-red-600">
                      {sources
                        .filter((s) => s.status === "error")
                        .length.toLocaleString(formatLocaleTag(locale))}
                    </span>
                  </div>
                  <div className="border-t border-gray-100 dark:border-border-strong pt-2 mt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-fg-muted">
                        {en ? "Created" : "Ngày tạo"}
                      </span>
                      <span
                        className="text-xs text-fg-muted"
                        suppressHydrationWarning
                      >
                        {new Date(n.createdAt).toLocaleDateString(
                          formatLocaleTag(locale),
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setWorkspaceView((v) => (v === "studio" ? "roster" : "studio"))
            }
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors border text-xs sm:text-sm font-medium ${
              workspaceView === "roster"
                ? "bg-accent text-fg-on-accent border-accent"
                : "bg-surface hover:bg-border-subtle dark:hover:bg-elevated text-fg-secondary border-border-subtle"
            }`}
            title={
              en
                ? "Students & Gradebook"
                : "Quản lý sinh viên & Bảng điểm"
            }
          >
            <span className="material-symbols-outlined text-[18px]">
              {workspaceView === "roster" ? "auto_awesome" : "groups"}
            </span>
            <span className="hidden sm:inline">
              {workspaceView === "roster"
                ? en
                  ? "Studio Workspace"
                  : "Soạn giảng & Studio"
                : en
                  ? "Students & Grades"
                  : "Sinh viên & Điểm"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSharingOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-border-subtle dark:hover:bg-elevated transition-colors border border-border-subtle bg-surface text-xs sm:text-sm font-medium"
            title={en ? "Share class & join code" : "Chia sẻ lớp & mã tham gia"}
            aria-label={en ? "Share course" : "Chia sẻ lớp học"}
          >
            <span className="material-symbols-outlined text-lg text-fg-accent">
              share
            </span>
            <span className="hidden md:inline">
              {n.joinCode ? `${en ? "Code" : "Mã"}: ${n.joinCode}` : en ? "Share" : "Chia sẻ"}
            </span>
          </button>

          {/* Settings dropdown */}
          <div ref={settingsRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => {
                setSettingsOpen((v) => !v);
                setAnalyticsOpen(false);
                setProfileOpen(false);
                if (!settingsOpen)
                  setEditTitle(n.title === "Untitled notebook" ? "" : n.title);
              }}
              className="p-2 rounded-full hover:bg-border-subtle dark:hover:bg-elevated transition-colors"
              title={en ? "Course settings" : "Cài đặt lớp học"}
              aria-label={en ? "Course settings" : "Cài đặt lớp học"}
            >
              <span className="material-symbols-outlined">settings</span>
            </button>
            {settingsOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-elevated rounded-xl shadow-xl border border-border-subtle p-4 z-50">
                <h3 className="text-sm font-semibold text-fg-secondary mb-3">
                  {en ? "Course settings" : "Cài đặt lớp học"}
                </h3>

                {/* Rename */}
                <div className="mb-3">
                  <label
                    htmlFor="notebook-rename-input"
                    className="text-xs text-fg-muted mb-1 block"
                  >
                    {en ? "Course title" : "Tên lớp học"}
                  </label>
                  <div className="flex gap-2 items-stretch min-w-0">
                    <input
                      id="notebook-rename-input"
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename();
                      }}
                      // min-w-0 lets the input shrink below its intrinsic
                      // placeholder width — without it, a long notebook title
                      // pushes the Save button past the popover's right edge.
                      className="flex-1 min-w-0 text-sm px-3 py-1.5 rounded-lg border border-border-subtle bg-surface text-fg outline-none focus:ring-2 focus:ring-fg-accent/40"
                      placeholder={n.title}
                    />
                    <button
                      type="button"
                      onClick={handleRename}
                      disabled={!editTitle.trim() || updateNotebook.isPending}
                      className="shrink-0 px-3 py-1.5 text-xs font-medium bg-fg text-fg-inverted rounded-lg hover:bg-fg-secondary disabled:opacity-50 transition-colors"
                    >
                      {updateNotebook.isPending
                        ? "..."
                        : en
                          ? "Save"
                          : "Lưu"}
                    </button>
                  </div>
                </div>

                {/* Divider + Delete */}
                <div className="border-t border-border-subtle pt-3">
                  <button
                    type="button"
                    onClick={handleDeleteNotebook}
                    disabled={deleteNotebook.isPending}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-danger hover:bg-danger/10 transition-colors disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      delete
                    </span>
                    {deleteNotebook.isPending
                      ? en
                        ? "Deleting..."
                        : "Đang xoá..."
                      : en
                        ? "Delete course"
                        : "Xoá lớp học"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Profile dropdown */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              aria-label={en ? "User account" : "Tài khoản người dùng"}
              title={en ? "User account" : "Tài khoản người dùng"}
              onClick={() => {
                setProfileOpen((v) => !v);
                setAnalyticsOpen(false);
                setSettingsOpen(false);
              }}
              className="w-8 h-8 rounded-full bg-fg-accent text-white flex items-center justify-center text-sm ml-1 cursor-pointer hover:ring-2 hover:ring-fg-accent/40 transition-shadow"
            >
              {(user.name ?? user.email).slice(0, 2).toUpperCase()}
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-elevated rounded-xl shadow-xl border border-border-subtle overflow-hidden z-50">
                <div className="p-4 border-b border-gray-100 dark:border-border-strong">
                  <p className="text-sm font-semibold text-fg-secondary">
                    {user.name}
                  </p>
                  <p className="text-xs text-fg-muted">{user.email}</p>
                </div>
                <div className="p-2">
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-sm text-fg-secondary">
                      {en ? "Theme" : "Giao diện"}
                    </span>
                    <ThemeToggle />
                  </div>
                  <Link
                    href="/settings/appearance"
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-fg-secondary hover:bg-border-subtle/50 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      settings
                    </span>
                    {en ? "Settings" : "Cài đặt"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => auth.signOut().then(() => router.push("/"))}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-danger/10 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      logout
                    </span>
                    {en ? "Sign out" : "Đăng xuất"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1 flex flex-col overflow-hidden">
        {workspaceView === "roster" ? (
          <ClassRosterGradebookTab notebookId={id} />
        ) : (
          <>
        {/* Desktop layout: 3-panel with resize handles */}
        <div className="flex-1 hidden md:flex px-3 pb-3 overflow-hidden">
          <aside
            className="panel-resizable bg-surface rounded-2xl flex flex-col border border-border-subtle dark:border-transparent shadow-sm shrink-0"
            style={{ width: sourcesWidth }}
          >
            <SourcesPanel
              notebookId={id}
              onOpenUpload={() => setUploadOpen(true)}
              onOpenDeepResearch={(q) => {
                setDeepQuery(q);
                setDeepOpen(true);
              }}
              selectedSourceIds={selectedSourceIds}
              setSelectedSourceIds={setSelectedSourceIds}
            />
          </aside>

          <ResizeHandle
            side="right"
            width={sourcesWidth}
            setWidth={setSourcesWidth}
          />

          <ChatPanel
            notebookId={id}
            sourceIds={selectedSourceIds}
            sourceCount={sources.length}
            notebookTitle={n.title}
            notebookDescription={n.description}
            onOpenUpload={() => setUploadOpen(true)}
            externalPrompt={chatPrompt}
            onExternalPromptConsumed={() => setChatPrompt(null)}
          />

          <ResizeHandle
            side="left"
            width={studioWidth}
            setWidth={(width) => {
              setStudioWide(false);
              setStudioWidth(width);
            }}
          />

          <aside
            className="panel-resizable bg-surface rounded-2xl flex flex-col border border-border-subtle dark:border-transparent shadow-sm shrink-0"
            style={{ width: studioWide ? "clamp(320px, 46vw, 680px)" : studioWidth }}
          >
            <button
              type="button"
              aria-pressed={studioWide}
              onClick={() => setStudioWide((wide) => !wide)}
              className="self-end mr-3 mt-2 rounded-md px-2 py-1 text-xs text-fg-secondary hover:bg-elevated"
            >
              {studioWide
                ? (en ? "Restore Studio width" : "Thu gọn Studio")
                : (en ? "Widen Studio" : "Mở rộng Studio")}
            </button>
            <StudioPanel
              notebookId={id}
              onMindmapNodeClick={handleMindmapNodeClick}
              sourceReadiness={sourceReadiness}
              onOpenUpload={() => setUploadOpen(true)}
            />
          </aside>
        </div>

        {/* Mobile layout: tab-based single panel */}
        <div className="flex-1 flex flex-col md:hidden overflow-hidden">
          <div className="flex-1 overflow-hidden">
            {mobileTab === "sources" && (
              <div className="h-full bg-surface flex flex-col overflow-hidden">
                <SourcesPanel
                  notebookId={id}
                  onOpenUpload={() => setUploadOpen(true)}
                  onOpenDeepResearch={(q) => {
                    setDeepQuery(q);
                    setDeepOpen(true);
                  }}
                  selectedSourceIds={selectedSourceIds}
                  setSelectedSourceIds={setSelectedSourceIds}
                />
              </div>
            )}
            {mobileTab === "chat" && (
              // NOTE: externalPrompt is INTENTIONALLY not passed here.
              // The desktop ChatPanel above (md:flex) and this mobile one
              // both stay mounted in the React tree on desktop (they're
              // hidden via Tailwind's md: visibility, not unmounted), so
              // wiring externalPrompt to both made every mindmap-driven
              // chat submission fire twice — duplicating the user message
              // and racing the response stream. Mindmap shift+click is a
              // pointer gesture without a touch equivalent, so the mobile
              // ChatPanel never needs the externalPrompt path.
              <ChatPanel
                notebookId={id}
                sourceIds={selectedSourceIds}
                sourceCount={sources.length}
                notebookTitle={n.title}
                notebookDescription={n.description}
                onOpenUpload={() => setUploadOpen(true)}
              />
            )}
            {mobileTab === "studio" && (
              <div className="h-full bg-surface flex flex-col overflow-hidden">
                <StudioPanel
                  notebookId={id}
                  onMindmapNodeClick={handleMindmapNodeClick}
                  sourceReadiness={sourceReadiness}
                  onOpenUpload={() => setUploadOpen(true)}
                />
              </div>
            )}
          </div>

          {/* Bottom tab bar */}
          <div className="shrink-0 flex border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)]">
            {(
              [
                {
                  id: "sources" as const,
                  icon: "description",
                  label: en ? "Sources" : "Tài liệu",
                },
                {
                  id: "chat" as const,
                  icon: "chat",
                  label: en ? "Q&A" : "Hỏi–Đáp",
                },
                {
                  id: "studio" as const,
                  icon: "auto_awesome",
                  label: "Studio",
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileTab(tab.id)}
                className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium transition-colors ${
                  mobileTab === tab.id ? "text-fg-accent" : "text-fg-muted"
                }`}
              >
                <span className="material-symbols-outlined text-xl">
                  {tab.icon}
                </span>
                {tab.label}
              </button>
            ))}
          </div>
        </div>
          </>
        )}
      </main>

      {noteOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center pb-8 sm:pb-0 px-4">
          <button
            type="button"
            aria-label={en ? "Close note dialog" : "Đóng hộp thoại ghi chú"}
            className="absolute inset-0 bg-canvas/30 backdrop-blur-sm"
            onClick={() => setNoteOpen(false)}
          />
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl border border-border-subtle overflow-hidden">
            <div className="p-4 border-b border-border-subtle flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg-secondary flex items-center gap-2">
                <span className="material-symbols-outlined text-lg text-fg-accent">
                  edit_note
                </span>
                {en ? "New note" : "Ghi chú mới"}
              </h3>
              <button
                type="button"
                aria-label={en ? "Close" : "Đóng"}
                onClick={() => setNoteOpen(false)}
                className="p-1 rounded-full hover:bg-accent-soft dark:hover:bg-border-strong text-fg-muted"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
            <div className="p-4">
              <textarea
                ref={noteRef}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={
                  en
                    ? "Enter your study note... This note will be saved as a source in the course."
                    : "Nhập nội dung ghi chú học tập... Ghi chú này sẽ được lưu thành một tài liệu nguồn trong lớp học."
                }
                className="w-full h-32 bg-elevated border border-border-subtle rounded-xl p-3 text-sm text-fg-secondary placeholder:text-fg-muted resize-none focus:outline-none focus:ring-2 focus:ring-fg-accent/40 focus:border-fg-accent"
              />
              <div className="flex items-center justify-end gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => setNoteOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-fg-muted hover:bg-accent-soft dark:hover:bg-border-strong transition-colors"
                >
                  {en ? "Cancel" : "Huỷ"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={!noteText.trim() || addFromText.isPending}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-fg-accent hover:bg-accent-hover text-fg-on-accent transition-colors disabled:opacity-50"
                >
                  {addFromText.isPending
                    ? en
                      ? "Saving..."
                      : "Đang lưu..."
                    : en
                      ? "Save note"
                      : "Lưu ghi chú"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        notebookId={id}
      />
      <DeepResearchModal
        open={deepOpen}
        onClose={() => setDeepOpen(false)}
        notebookId={id}
        initialQuery={deepQuery}
      />
      <ClassSharingModal
        notebookId={id}
        open={sharingOpen}
        onClose={() => setSharingOpen(false)}
      />
      <Toast />
    </div>
  );
}
