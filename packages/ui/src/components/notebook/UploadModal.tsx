"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast } from "./Toast";

type Tab = "research" | "files" | "link" | "drive";

type PendingFile = {
 file: File;
 status: "queued" | "uploading" | "done" | "error";
 error?: string;
};

type Source = { n: number; url: string; title: string; snippet: string };

type Props = {
 open: boolean;
 onClose: () => void;
 notebookId: string;
 defaultTab?: Tab;
};

export function UploadModal({
 open,
 onClose,
 notebookId,
 defaultTab = "research",
}: Props) {
 const { locale } = useLocale();
 const en = locale === "en";
 const [tab, setTab] = useState<Tab>(defaultTab);
 const [pending, setPending] = useState<PendingFile[]>([]);
 const [limits, setLimits] = useState({ maxFileMiB: 4, multipartMaxFileMiB: 4 });
 const { maxFileMiB, multipartMaxFileMiB } = limits;
 const [link, setLink] = useState("");
 const fileInputRef = useRef<HTMLInputElement>(null);
 const utils = trpc.useUtils();

 useEffect(() => {
 if (!open) return;
 const controller = new AbortController();
 void fetch("/api/upload", { signal: controller.signal })
 .then(async (response) => {
 if (!response.ok) return;
 const { maxFileMiB: limit, multipartMaxFileMiB: multipartLimit = limit } = await response.json();
 if (Number.isFinite(limit) && Number.isFinite(multipartLimit) && multipartLimit > 0 && multipartLimit <= limit) {
 setLimits({ maxFileMiB: limit, multipartMaxFileMiB: multipartLimit });
 }
 })
 .catch(() => {
 // Keep the conservative limit if the server cannot report it.
 });
 return () => controller.abort();
 }, [open]);

 // Research state
 const [query, setQuery] = useState("");
 const [mode, setMode] = useState<"fast" | "deep">("deep");
 const [running, setRunning] = useState(false);
 const [plan, setPlan] = useState<string[]>([]);
 const [logs, setLogs] = useState<string[]>([]);
 const [sources, setSources] = useState<Source[]>([]);
 const [report, setReport] = useState("");
 const [stageMsg, setStageMsg] = useState("");
 const [errMsg, setErrMsg] = useState<string | null>(null);
 const abortRef = useRef<AbortController | null>(null);
 const addedAllRef = useRef(false);

 const addLink = trpc.source.addLink.useMutation({
 onSuccess: () => {
 utils.source.list.invalidate({ notebookId });
 showToast(en ? "Link added — parsing" : "Đã thêm liên kết — đang đọc nội dung");
 setLink("");
 },
 onError: (e) => showToast(e.message),
 });
 const addFromUrl = trpc.source.addFromUrl.useMutation();

 const resetResearch = useCallback(() => {
 setPlan([]);
 setLogs([]);
 setSources([]);
 setReport("");
 setStageMsg("");
 setErrMsg(null);
 addedAllRef.current = false;
 }, []);

 const runResearch = useCallback(async () => {
 const q = query.trim();
 if (!q) return;
 resetResearch();
 setRunning(true);

 const ctrl = new AbortController();
 abortRef.current = ctrl;

 try {
 const res = await fetch("/api/deep-research", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ notebookId, query: q, mode }),
 signal: ctrl.signal,
 });
 if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

 const reader = res.body.getReader();
 const decoder = new TextDecoder();
 let buf = "";
 let lastSources: Source[] = [];

 for (;;) {
 const { value, done } = await reader.read();
 if (done) break;
 buf += decoder.decode(value, { stream: true });
 const lines = buf.split("\n");
 buf = lines.pop() ?? "";
 for (const line of lines) {
 if (!line.trim()) continue;
 let evt: { type: string; data: unknown };
 try {
 evt = JSON.parse(line);
 } catch {
 continue;
 }
 switch (evt.type) {
 case "stage": {
 const d = evt.data as { stage: string; message: string };
 setStageMsg(d.message);
 setLogs((l) => [...l, d.message]);
 break;
 }
 case "plan": {
 const d = evt.data as { subqueries: string[] };
 setPlan(d.subqueries);
 break;
 }
 case "search": {
 const d = evt.data as {
 subquery: string;
 results: { url: string }[];
 };
 setLogs((l) => [
 ...l,
 ` → ${d.results.length} result(s) for "${d.subquery}"`,
 ]);
 break;
 }
 case "fetch": {
 const d = evt.data as {
 url: string;
 title?: string;
 ok: boolean;
 };
 setLogs((l) => [
 ...l,
 ` ${d.ok ? "✓" : "✗"} ${d.title ?? d.url}`,
 ]);
 break;
 }
 case "sources": {
 const d = evt.data as { sources: Source[] };
 setSources(d.sources);
 lastSources = d.sources;
 // Auto-add on success
 if (!addedAllRef.current && d.sources.length > 0) {
 addedAllRef.current = true;
 (async () => {
 for (const s of d.sources) {
 try {
 await addFromUrl.mutateAsync({
 notebookId,
 url: s.url,
 title: s.title,
 });
 } catch {}
 }
 utils.source.list.invalidate({ notebookId });
 showToast(
 en
 ? `${d.sources.length} sources added to course`
 : `Đã thêm ${d.sources.length} nguồn vào lớp học`,
 );
 })();
 }
 break;
 }
 case "report-delta": {
 setReport((r) => r + (evt.data as string));
 break;
 }
 case "done": {
 setStageMsg(en ? "Research complete" : "Hoàn tất nghiên cứu");
 break;
 }
 case "error": {
 const d = evt.data as { message: string };
 setErrMsg(d.message);
 break;
 }
 }
 }
 }
 if (lastSources.length === 0 && !errMsg) {
 setErrMsg(en ? "No sources returned." : "Không tìm thấy nguồn phù hợp.");
 }
 } catch (err) {
 if ((err as Error).name !== "AbortError") {
 setErrMsg(err instanceof Error ? err.message : String(err));
 }
 } finally {
 setRunning(false);
 }
 }, [query, mode, notebookId, addFromUrl, utils, errMsg, en, resetResearch]);

 async function uploadOne(p: PendingFile, idx: number) {
 const sizeError = en
 ? `File exceeds the ${maxFileMiB} MiB upload limit. Choose a smaller file.`
 : `Tệp vượt giới hạn ${maxFileMiB} MiB. Hãy chọn tệp nhỏ hơn.`;
 if (p.file.size > maxFileMiB * 1024 * 1024) {
 setPending((prev) =>
 prev.map((x, i) => i === idx ? { ...x, status: "error", error: sizeError } : x),
 );
 return;
 }
 setPending((prev) =>
 prev.map((x, i) => (i === idx ? { ...x, status: "uploading" } : x)),
 );
 try {
 let res: Response;
 if (p.file.size > multipartMaxFileMiB * 1024 * 1024) {
 const postDirect = (body: object) => fetch("/api/upload/direct", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify(body),
 });
 const start = await postDirect({
 action: "start", notebookId, filename: p.file.name,
 mimeType: p.file.type, size: p.file.size,
 });
 if (!start.ok) throw new Error(await start.text());
 const { sourceId, uploadUrl } = await start.json();
 const put = await fetch(uploadUrl, {
 method: "PUT",
 headers: { "If-None-Match": "*" },
 body: p.file,
 credentials: "omit",
 });
 if (!put.ok) throw new Error(en ? "Could not upload to storage." : "Không thể tải tệp lên kho lưu trữ.");
 res = await postDirect({ action: "finish", sourceId });
 } else {
 const fd = new FormData();
 fd.append("notebookId", notebookId);
 fd.append("file", p.file);
 res = await fetch("/api/upload", { method: "POST", body: fd });
 }
 if (res.status === 413) throw new Error(sizeError);
 if (!res.ok) throw new Error(await res.text());
 const source = await res.json();
 void utils.source.list.invalidate({ notebookId });
 if (source.status === "error") {
 throw new Error(
 en
 ? "File added, but processing failed. Open Sources for details and retry."
 : "Đã thêm tệp nhưng xử lý thất bại. Mở mục Tài liệu để xem lỗi và thử lại.",
 );
 }
 setPending((prev) =>
 prev.map((x, i) => (i === idx ? { ...x, status: "done" } : x)),
 );
 } catch (err) {
 setPending((prev) =>
 prev.map((x, i) =>
 i === idx
 ? {
 ...x,
 status: "error",
 error: err instanceof Error ? err.message : String(err),
 }
 : x,
 ),
 );
 }
 }

 function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
 const files = Array.from(e.target.files ?? []);
 if (!files.length) return;
 const added: PendingFile[] = files.map((f) => ({
 file: f,
 status: "queued",
 }));
 const startIdx = pending.length;
 setPending((prev) => [...prev, ...added]);
 added.forEach((p, i) => {
 void uploadOne(p, startIdx + i);
 });
 if (fileInputRef.current) fileInputRef.current.value = "";
 }

 if (!open) return null;

 return (
 <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-4">
 <button
 type="button"
 aria-label={en ? "Close" : "Đóng"}
 className="absolute inset-0 bg-canvas/40 backdrop-blur-sm"
 onClick={() => {
 abortRef.current?.abort();
 onClose();
 }}
 />
 <div className="relative w-full max-w-5xl bg-surface sm:rounded-2xl rounded-none shadow-2xl flex flex-col max-h-full sm:max-h-[92vh] h-full sm:h-auto overflow-hidden">
 <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-border-subtle shrink-0">
 <h2 className="text-xl font-medium text-fg-secondary">
 {en ? "Add & Manage Sources" : "Thêm & quản lý tài liệu"}
 </h2>
 <button
 type="button"
 aria-label={en ? "Close" : "Đóng"}
 onClick={() => {
 abortRef.current?.abort();
 onClose();
 }}
 className="p-2 rounded-full hover:bg-accent-soft dark:hover:bg-border-strong text-fg-muted"
 >
 <span className="material-symbols-outlined">close</span>
 </button>
 </div>
 <div className="flex px-4 sm:px-6 pt-2 border-b border-gray-100 dark:border-border-subtle shrink-0 gap-4 sm:gap-8 overflow-x-auto">
 {(
 [
 {
 id: "research",
 icon: "science",
 label: en ? "Research" : "Nghiên cứu",
 },
 {
 id: "files",
 icon: "upload_file",
 label: en ? "Upload Files" : "Tải tệp lên",
 },
 {
 id: "link",
 icon: "link",
 label: en ? "Link" : "Liên kết",
 },
 { id: "drive", icon: "add_to_drive", label: "Google Drive" },
 ] as const
 ).map((t) => (
 <button
 key={t.id}
 type="button"
 onClick={() => setTab(t.id)}
 className={`pb-3 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap ${
 tab === t.id
 ? "border-blue-600 text-fg-accent"
 : "border-transparent text-fg-muted hover:text-fg-secondary "
 }`}
 >
 <span className="material-symbols-outlined text-lg">
 {t.icon}
 </span>
 {t.label}
 </button>
 ))}
 </div>

 {tab === "research" && (
 <div className="overflow-y-auto p-6 flex-1 space-y-5">
 <div className="rounded-2xl border border-fg-accent/30 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 p-5">
 <div className="flex items-center gap-2 mb-3">
 <span className="material-symbols-outlined text-fg-accent">
 science
 </span>
 <h3 className="text-sm font-semibold text-fg-secondary">
 {en
 ? "Let the agent find your sources"
 : "Để trợ lý AI tìm kiếm tài liệu cho bạn"}
 </h3>
 </div>
 <p className="text-xs text-fg-muted mb-4 leading-relaxed">
 {en
 ? "Describe what you want to research. The agent plans sub-questions, searches the web, reads the top pages, writes a report, and adds everything it used as sources."
 : "Mô tả chủ đề bạn muốn tìm hiểu. Trợ lý sẽ lập kế hoạch câu hỏi phụ, tìm kiếm trên web, đọc các trang phù hợp nhất, viết báo cáo tổng hợp và tự động thêm vào danh sách tài liệu."}
 </p>

 <div className="flex flex-col sm:flex-row gap-2">
 <div className="flex-1 flex items-center gap-2 rounded-xl border border-border-subtle bg-elevated focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/30 transition-colors">
 <span className="material-symbols-outlined text-fg-muted ml-3">
 search
 </span>
 <input
 type="text"
 value={query}
 onChange={(e) => setQuery(e.target.value)}
 disabled={running}
 onKeyDown={(e) => {
 if (e.key === "Enter" && !running) runResearch();
 }}
 placeholder={
 en
 ? "What do you want to research?"
 : "Bạn muốn tìm hiểu chủ đề gì?"
 }
 className="flex-1 bg-transparent py-3 pr-4 text-sm text-fg placeholder:text-fg-muted outline-none"
 />
 </div>
 <div className="flex items-center gap-1 p-1 rounded-xl bg-accent-soft dark:bg-elevated">
 <button
 type="button"
 onClick={() => setMode("fast")}
 disabled={running}
 className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
 mode === "fast"
 ? "bg-white dark:bg-border-strong text-fg dark:text-white shadow-sm"
 : "text-fg-muted hover:text-fg-secondary "
 }`}
 >
 <span className="material-symbols-outlined text-sm">
 bolt
 </span>
 {en ? "Fast" : "Nhanh"}
 </button>
 <button
 type="button"
 onClick={() => setMode("deep")}
 disabled={running}
 className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
 mode === "deep"
 ? "bg-white dark:bg-border-strong text-fg dark:text-white shadow-sm"
 : "text-fg-muted hover:text-fg-secondary "
 }`}
 >
 <span className="material-symbols-outlined text-sm">
 science
 </span>
 {en ? "Deep" : "Chuyên sâu"}
 </button>
 </div>
 <button
 type="button"
 onClick={() =>
 running ? abortRef.current?.abort() : runResearch()
 }
 disabled={!running && !query.trim()}
 className={`px-5 py-3 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 ${
 running
 ? "bg-red-600 hover:bg-red-700 text-white"
 : "bg-fg-accent hover:bg-accent-hover text-fg-on-accent"
 }`}
 >
 {running
 ? en
 ? "Stop"
 : "Dừng"
 : en
 ? "Research"
 : "Tìm kiếm"}
 </button>
 </div>

 {stageMsg && (
 <div className="mt-3 text-xs text-fg-muted flex items-center gap-2">
 <span className="material-symbols-outlined text-sm">
 {running ? "autorenew" : "check_circle"}
 </span>
 {stageMsg}
 </div>
 )}
 {errMsg && (
 <div className="mt-3 text-xs text-red-600">{errMsg}</div>
 )}
 </div>

 {(plan.length > 0 || logs.length > 0) && (
 <div className="grid md:grid-cols-[260px_1fr] gap-4">
 {/* Left: Plan + Activity */}
 <div className="rounded-xl border border-border-subtle bg-gray-50/50 dark:bg-white/[0.02] p-4 space-y-4 max-h-[50vh] overflow-y-auto">
 {plan.length > 0 && (
 <div>
 <h4 className="text-[10px] uppercase tracking-widest font-semibold text-fg-muted mb-3">
 {en ? "Plan" : "Kế hoạch"}
 </h4>
 <div className="space-y-2">
 {plan.map((p, i) => (
 <div
 key={p}
 className="flex gap-2.5 text-xs text-fg-secondary"
 >
 <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-accent-soft0/20 text-fg-accent flex items-center justify-center text-[10px] font-bold shrink-0">
 {i + 1}
 </span>
 <span className="leading-relaxed">{p}</span>
 </div>
 ))}
 </div>
 </div>
 )}
 {logs.length > 0 && (
 <div>
 <h4 className="text-[10px] uppercase tracking-widest font-semibold text-fg-muted mb-3">
 {en ? "Activity" : "Hoạt động"}
 </h4>
 <div className="rounded-lg bg-accent-soft/80 dark:bg-black/20 p-3 max-h-52 overflow-y-auto space-y-1.5">
 {logs.map((l, i) => {
 const isSuccess = l.includes("✓");
 const isFail = l.includes("✗");
 const isSearch = l.includes("→");
 const isStage =
 !isSuccess &&
 !isFail &&
 !isSearch &&
 !l.startsWith(" ");
 return (
 <div
 key={`${i}-${l.slice(0, 10)}`}
 className={`flex items-start gap-1.5 text-[10px] leading-relaxed ${
 isStage
 ? "font-medium text-fg-secondary"
 : isSuccess
 ? "text-success pl-2"
 : isFail
 ? "text-red-500 dark:text-red-400 pl-2"
 : isSearch
 ? "text-fg-accent pl-2"
 : "text-fg-muted pl-2"
 }`}
 >
 {isStage && (
 <span className="material-symbols-outlined text-[11px] text-fg-accent mt-0.5 shrink-0">
 arrow_right
 </span>
 )}
 <span className="break-all font-mono">{l}</span>
 </div>
 );
 })}
 {running && (
 <div className="flex items-center gap-1.5 pt-1 border-t border-border-subtle/50 dark:border-white/5 mt-1">
 <span className="material-symbols-outlined text-xs animate-spin text-fg-accent">
 progress_activity
 </span>
 <span className="text-[10px] font-medium text-fg-accent">
 {en ? "Working..." : "Đang xử lý..."}
 </span>
 </div>
 )}
 </div>
 </div>
 )}
 </div>

 {/* Right: Report */}
 <div className="rounded-xl border border-border-subtle p-5 max-h-[50vh] overflow-y-auto">
 <h4 className="text-[10px] uppercase tracking-widest font-semibold text-fg-muted mb-3">
 {en
 ? "Report (auto-added to course)"
 : "Báo cáo (tự động thêm vào lớp học)"}
 </h4>
 {report ? (
 <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5">
 <ReactMarkdown remarkPlugins={[remarkGfm]}>
 {report}
 </ReactMarkdown>
 </div>
 ) : (
 <p className="text-xs text-fg-muted">
 {running
 ? en
 ? "Report will stream here as the agent writes..."
 : "Báo cáo sẽ hiển thị trực tiếp tại đây khi trợ lý tổng hợp..."
 : en
 ? "Run a query to see the report here."
 : "Chạy tìm kiếm để xem báo cáo tại đây."}
 </p>
 )}
 </div>
 </div>
 )}

 {sources.length > 0 && (
 <div>
 <h4 className="text-[10px] uppercase tracking-widest text-fg-muted mb-2">
 {en
 ? `Discovered sources (${sources.length}) — automatically added`
 : `Tài liệu tìm thấy (${sources.length}) — đã tự động thêm`}
 </h4>
 <div className="grid sm:grid-cols-2 gap-2">
 {sources.map((s) => (
 <a
 key={s.url}
 href={s.url}
 target="_blank"
 rel="noreferrer"
 className="p-2 rounded-lg border border-border-subtle text-xs hover:border-blue-400"
 >
 <div className="flex items-start gap-2">
 <span className="font-mono text-[9px] text-fg-muted mt-0.5">
 [{s.n}]
 </span>
 <div className="flex-1 min-w-0">
 <p className="font-medium line-clamp-2 text-fg-secondary">
 {s.title}
 </p>
 <p className="text-blue-600 hover:underline truncate">
 {new URL(s.url).hostname}
 </p>
 </div>
 </div>
 </a>
 ))}
 </div>
 </div>
 )}
 </div>
 )}

 {tab === "files" && (
 <div className="overflow-y-auto p-6 flex-1">
 {pending.length > 0 && (
 <div className="mb-6">
 <h3 className="text-sm font-semibold text-fg-secondary mb-3">
 {en ? "Uploading & Embedding" : "Đang tải lên & lập chỉ mục"}
 </h3>
 <div className="space-y-2">
 {pending.map((p, i) => (
 <div
 key={`${p.file.name}-${i}`}
 className="flex items-center gap-3 p-3 rounded-xl bg-elevated"
 >
 <span className="material-symbols-outlined text-blue-500">
 description
 </span>
 <div className="flex-1 min-w-0">
 <p className="text-sm font-medium truncate">
 {p.file.name}
 </p>
 <p className="text-xs text-fg-muted">
 {(p.file.size / 1024).toFixed(1)} KB
 </p>
 </div>
 <span className="text-xs text-fg-muted capitalize">
 {p.status === "error"
 ? `${en ? "error" : "lỗi"}: ${p.error?.slice(0, 40)}`
 : en
 ? p.status
 : p.status === "queued"
 ? "đang chờ"
 : p.status === "uploading"
 ? "đang tải lên"
 : "hoàn tất"}
 </span>
 </div>
 ))}
 </div>
 </div>
 )}

 <button
 type="button"
 onClick={() => fileInputRef.current?.click()}
 onDragOver={(e) => e.preventDefault()}
 onDrop={(e) => {
 e.preventDefault();
 const files = Array.from(e.dataTransfer.files ?? []);
 if (!files.length) return;
 const added: PendingFile[] = files.map((f) => ({
 file: f,
 status: "queued",
 }));
 const startIdx = pending.length;
 setPending((prev) => [...prev, ...added]);
 added.forEach((p, i) => {
 void uploadOne(p, startIdx + i);
 });
 }}
 className="w-full border-2 border-dashed border-border-subtle rounded-2xl p-10 flex flex-col items-center justify-center text-center bg-gray-50 dark:bg-elevated/50 hover:bg-blue-50 dark:hover:bg-blue-900/10 hover:border-blue-300 transition-all cursor-pointer group"
 >
 <div className="w-14 h-14 rounded-full bg-surface shadow-sm flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
 <span className="material-symbols-outlined text-3xl text-fg-accent">
 cloud_upload
 </span>
 </div>
 <p className="text-base font-medium text-fg-secondary mb-1">
 {en ? "Drag & drop or " : "Kéo thả hoặc "}
 <span className="text-blue-600 hover:underline">
 {en ? "choose files" : "chọn tệp"}
 </span>
 {en ? " to upload" : " để tải lên"}
 </p>
 <p className="text-xs text-fg-muted">
 {en ? `PDF, TXT, MD (Max ${maxFileMiB} MiB)` : `PDF, TXT, MD (Tối đa ${maxFileMiB} MiB)`}
 </p>
 <input
 ref={fileInputRef}
 type="file"
 className="hidden"
 multiple
 accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
 onChange={onFiles}
 />
 </button>
 </div>
 )}

 {tab === "link" && (
 <div className="p-6 flex-1">
 <label
 htmlFor="linkInput"
 className="text-sm font-medium text-fg-secondary mb-2 block"
 >
 {en ? "Enter URL" : "Nhập địa chỉ URL"}
 </label>
 <input
 id="linkInput"
 type="url"
 value={link}
 onChange={(e) => setLink(e.target.value)}
 className="w-full px-4 py-3 rounded-xl border border-border-subtle bg-elevated text-fg-secondary focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 mb-6"
 placeholder="https://example.com/article"
 />
 <button
 type="button"
 disabled={!link || addLink.isPending}
 onClick={() => addLink.mutate({ notebookId, url: link })}
 className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
 >
 {addLink.isPending
 ? en
 ? "Adding..."
 : "Đang thêm..."
 : en
 ? "Add Link"
 : "Thêm liên kết"}
 </button>
 </div>
 )}

 {tab === "drive" && (
 <div className="p-6 flex-1">
 <div className="text-center py-10">
 <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-4">
 <span className="material-symbols-outlined text-3xl text-success">
 add_to_drive
 </span>
 </div>
 <p className="text-base font-medium text-fg-secondary mb-2">
 {en ? "Connect Google Drive" : "Kết nối Google Drive"}
 </p>
 <p className="text-sm text-fg-muted">
 {en
 ? "Import files directly from your Google Drive"
 : "Nhập trực tiếp tài liệu từ Google Drive của bạn"}
 </p>
 <button
 type="button"
 onClick={() =>
 showToast(
 en
 ? "Google Drive integration coming soon!"
 : "Tích hợp Google Drive sắp ra mắt!",
 )
 }
 className="mt-4 px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-full font-medium transition-colors"
 >
 {en ? "Connect Drive" : "Kết nối Drive"}
 </button>
 </div>
 </div>
 )}

 <div className="px-5 py-3 bg-gray-50/80 dark:bg-surface border-t border-gray-100 dark:border-border-subtle flex items-center justify-between shrink-0">
 <div className="flex items-center gap-2 text-sm text-fg-muted">
 {tab === "research" && running ? (
 <span className="material-symbols-outlined text-lg animate-spin text-fg-accent">
 progress_activity
 </span>
 ) : (
 <span className="material-symbols-outlined text-lg text-emerald-500">
 check_circle
 </span>
 )}
 <span>
 {tab === "files"
 ? en
 ? `${pending.filter((p) => p.status === "done").length} of ${pending.length} uploaded`
 : `Đã tải lên ${pending.filter((p) => p.status === "done").length}/${pending.length} tệp`
 : tab === "research"
 ? running
 ? en
 ? "Researching..."
 : "Đang nghiên cứu..."
 : en
 ? `${sources.length} sources from research`
 : `${sources.length} nguồn từ nghiên cứu`
 : en
 ? "Ready"
 : "Sẵn sàng"}
 </span>
 </div>
 <button
 type="button"
 onClick={onClose}
 disabled={tab === "research" && running}
 className="px-5 py-2 text-sm font-medium rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-border-subtle hover:bg-gray-300 dark:bg-border-strong dark:hover:bg-gray-600 text-fg-secondary"
 >
 {en ? "Done" : "Xong"}
 </button>
 </div>
 </div>
 </div>
 );
}
