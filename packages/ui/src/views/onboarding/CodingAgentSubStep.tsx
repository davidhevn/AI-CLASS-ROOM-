"use client";

import { useState } from "react";
import { useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";

/**
 * Coding-agent branch of the wizard's AI-provider step.
 *
 * Three sub-options, each gated on detection of the underlying CLI:
 * - Claude Code (`claude` binary) → claude-agent-sdk runtime
 * - OpenAI Codex (`codex` binary) → codex-cli runtime
 * - GitHub Copilot (`gh copilot` ext.) → copilot-cli runtime (stub)
 *
 * Picking one writes `userAiConfig.preferences.chat = [<id>, "ai-sdk"]`
 * (the runtime first, ai-sdk as a fallback for tasks the runtime
 * doesn't support yet) and skips the API-key step entirely. Onboarding
 * accepts this as "chat configured" — see aiConfig.update's
 * `chatConfigured` check.
 *
 * Cards are always visible; not-detected ones render disabled with an
 * install hint so the user can fix and retry without leaving the
 * wizard. A "Recheck" button retriggers the detection query.
 */

type CodingAgent = {
 id: "claude-agent-sdk" | "codex-cli" | "copilot-cli";
 label: string;
 tagline: { vi: string; en: string };
 /** Where the user gets it. */
 installUrl: string;
 installCommand?: string;
 /** What this agent can do for chat in our app. */
 notes: { vi: string; en: string };
 /** Maps to which detection field on detectAvailable's payload. */
 detectKey: "claude" | "codex" | "ghCopilot";
};

const AGENTS: CodingAgent[] = [
 {
 id: "claude-agent-sdk",
 label: "Claude Code",
 tagline: {
 vi: "Tác nhân lập trình của Anthropic — dùng xác thực CLI hiện có",
 en: "Anthropic's coding agent — uses your existing CLI auth",
 },
 installUrl: "https://claude.ai/code",
 notes: {
 vi: "Hỗ trợ đầy đủ trò chuyện, nghiên cứu và Studio qua Claude Agent SDK. Cần đăng nhập CLI `claude` trên máy này.",
 en: "Full chat, research, and studio support via the Claude Agent SDK. Requires a logged-in `claude` CLI on this machine.",
 },
 detectKey: "claude",
 },
 {
 id: "codex-cli",
 label: "OpenAI Codex",
 tagline: {
 vi: "Codex CLI qua @openai/codex-sdk — trò chuyện trong sandbox",
 en: "Codex CLI via @openai/codex-sdk — sandboxed chat",
 },
 installUrl: "https://github.com/openai/codex",
 installCommand: "npm i -g @openai/codex",
 notes: {
 vi: "Truyền phản hồi qua Codex SDK chính thức trong sandbox chỉ đọc và không tương tác. Studio và nghiên cứu dùng AI SDK dự phòng.",
 en: "Streams through the official Codex SDK in a read-only sandbox. Studio and research fall back to the AI SDK.",
 },
 detectKey: "codex",
 },
 {
 id: "copilot-cli",
 label: "GitHub Copilot CLI",
 tagline: {
 vi: "`gh copilot` — sẽ có ở bản phát hành sau",
 en: "`gh copilot` — coming in a later release",
 },
 installUrl: "https://docs.github.com/en/copilot/github-copilot-in-the-cli",
 installCommand: "gh extension install github/gh-copilot",
 notes: {
 vi: "Chưa hỗ trợ. Hiện `gh copilot` chỉ gợi ý lệnh shell; trò chuyện sẽ được tích hợp khi `gh copilot chat` ổn định.",
 en: "Deferred. `gh copilot` today exposes shell-suggestion / explanation only — not freeform chat. We'll wire real chat once `gh copilot chat` stabilizes.",
 },
 detectKey: "ghCopilot",
 },
];

export function CodingAgentSubStep({
 onBack,
 onContinue,
}: {
 onBack: () => void;
 onContinue: () => void;
}) {
 const { locale } = useLocale();
 const en = locale === "en";
 const [selected, setSelected] = useState<CodingAgent["id"] | null>(null);
 const [error, setError] = useState<string | null>(null);
 const [saving, setSaving] = useState(false);

 const detectQ = trpc.runtimes.detectAvailable.useQuery(undefined, {
 staleTime: 30_000,
 refetchOnWindowFocus: false,
 });
 const setAiConfig = trpc.aiConfig.update.useMutation();
 const utils = trpc.useUtils();

 const agent = AGENTS.find((a) => a.id === selected) ?? null;
 const detection = detectQ.data;

 const isDetected = (key: CodingAgent["detectKey"]): boolean => {
 if (!detection) return false;
 return !!detection[key]?.ok;
 };

 async function handleSave() {
 if (!agent) return;
 setError(null);
 setSaving(true);
 try {
 await setAiConfig.mutateAsync({
 runtimePreferences: {
 chat: [agent.id, "ai-sdk"],
 },
 });
 await utils.aiConfig.get.invalidate();
 onContinue();
 } catch (err) {
 setError(err instanceof Error ? err.message : String(err));
 } finally {
 setSaving(false);
 }
 }

 return (
 <div className="space-y-6">
 <div>
 <button
 type="button"
 onClick={onBack}
 className="text-[11px] font-bold uppercase tracking-widest text-fg-muted hover:text-fg transition-colors mb-3 inline-flex items-center gap-1"
 >
 <span className="material-symbols-outlined text-[14px]">
 arrow_back
 </span>
 {en ? "Choose a different path" : "Chọn phương thức khác"}
 </button>
 <h1 className="text-3xl sm:text-4xl font-medium tracking-tighter mb-2">
 {en ? "Pick your coding agent" : "Chọn tác nhân lập trình của bạn"}
 </h1>
 <p className="text-fg-secondary text-sm leading-relaxed max-w-xl">
 {en
 ? "We'll route chat through the tool you already use — no API key on our side. Cards greyed out below aren't installed on this machine yet; click the install link to fix and hit Recheck."
 : "Trò chuyện sẽ đi qua công cụ CLI bạn đã cài đặt — không cần nhập khóa API. Các mục mờ bên dưới chưa được cài trên máy này; hãy xem hướng dẫn cài đặt rồi bấm Kiểm tra lại."}
 </p>
 </div>

 {detectQ.isPending && (
 <div className="text-[11px] text-fg-muted flex items-center gap-2">
 <span className="material-symbols-outlined text-[14px] animate-spin">
 progress_activity
 </span>
 {en
 ? "Detecting installed coding agents..."
 : "Đang dò tìm các tác nhân lập trình đã cài đặt..."}
 </div>
 )}

 <div className="space-y-3">
 {AGENTS.map((a) => {
 const detected = isDetected(a.detectKey);
 const stub = a.id === "copilot-cli";
 const enabled = detected && !stub;
 const active = selected === a.id;
 const probe = detection?.[a.detectKey];
 return (
 <button
 key={a.id}
 type="button"
 disabled={!enabled}
 onClick={() => {
 if (!enabled) return;
 setSelected(a.id);
 setError(null);
 }}
 className={`w-full text-left rounded-xl border p-4 transition-all ${
 !enabled
 ? "border-border-subtle opacity-50 cursor-not-allowed bg-accent-soft"
 : active
 ? "border-fg-accent bg-accent-soft ring-2 ring-fg-accent/20"
 : detected
 ? "border-success/30 hover:border-success bg-success/5"
 : "border-border-subtle hover:border-border-strong bg-accent-soft"
 }`}
 >
 <div className="flex items-start justify-between gap-3 mb-2">
 <div className="min-w-0">
 <div className="flex items-center gap-2 flex-wrap">
 <h3 className="text-sm font-medium">{a.label}</h3>
 {detected ? (
 <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-success/15 text-success inline-flex items-center gap-0.5">
 <span className="material-symbols-outlined text-[10px]">
 check
 </span>
 {en ? "Detected" : "Đã phát hiện"}
 </span>
 ) : (
 <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-border-subtle text-fg-secondary">
 {en ? "Not installed" : "Chưa cài đặt"}
 </span>
 )}
 {stub && (
 <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-warning/15 text-amber-800 dark:text-amber-300">
 {en ? "Coming soon" : "Sắp ra mắt"}
 </span>
 )}
 </div>
 <p className="text-[11px] text-fg-muted mt-0.5">
 {a.tagline[locale]}
 </p>
 </div>
 </div>
 <p className="text-[11px] text-fg-secondary leading-snug">
 {a.notes[locale]}
 </p>
 {probe?.ok && probe.version && (
 <p className="text-[10px] text-success mt-2 font-mono truncate">
 {probe.version}
 </p>
 )}
 {probe && !probe.ok && (
 <div className="mt-2 text-[11px] text-fg-muted">
 {probe.error}
 <div className="mt-1.5 flex flex-wrap items-center gap-2">
 <a
 href={a.installUrl}
 target="_blank"
 rel="noreferrer"
 onClick={(e) => e.stopPropagation()}
 className="text-[10px] underline hover:text-fg"
 >
 {en ? "Install instructions →" : "Hướng dẫn cài đặt →"}
 </a>
 {a.installCommand && (
 <code className="text-[10px] font-mono bg-accent-soft px-1.5 py-0.5 rounded">
 {a.installCommand}
 </code>
 )}
 </div>
 </div>
 )}
 </button>
 );
 })}
 </div>

 <div className="flex flex-wrap items-center gap-3">
 <button
 type="button"
 onClick={handleSave}
 disabled={!agent || saving}
 className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-fg text-fg-inverted font-medium text-sm hover:bg-fg-secondary transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
 >
 {saving
 ? en
 ? "Saving..."
 : "Đang lưu..."
 : agent
 ? en
 ? `Use ${agent.label}`
 : `Dùng ${agent.label}`
 : en
 ? "Pick one above"
 : "Chọn một tác nhân ở trên"}
 {!saving && agent && (
 <span className="material-symbols-outlined text-base">
 arrow_forward
 </span>
 )}
 </button>
 <button
 type="button"
 onClick={() => detectQ.refetch()}
 className="text-[11px] font-bold uppercase tracking-widest text-fg-muted hover:text-fg transition-colors"
 >
 {en ? "Recheck" : "Kiểm tra lại"}
 </button>
 </div>

 {error && (
 <div className="text-[11px] text-danger">
 {error}
 </div>
 )}
 </div>
 );
}
