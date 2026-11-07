"use client";

import { useEffect, useState } from "react";
import { useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";
import { CodingAgentSubStep } from "./CodingAgentSubStep";

type CuratedProvider = {
 id:
 | "google"
 | "groq"
 | "openai"
 | "anthropic"
 | "mistral"
 | "cohere"
 | "xai"
 | "together"
 | "openrouter"
 | "openai_compatible"
 | "ollama";
 label: string;
 tagline: { vi: string; en: string };
 authType: "api_key" | "base_url_only" | "api_key_and_base_url";
 signupUrl?: string;
 /** Models hard-coded for the wizard — the per-provider full list lives in Settings. */
 recommendedModel: string;
 recommendedModelLabel: string;
 /** What we tell the user about the cost / capability profile. */
 notes: { vi: string; en: string };
 /** Headline pricing/availability badge — drives the visual grouping. */
 freePath?: "Free" | "Paid" | "Local" | "Custom";
};

const CURATED: CuratedProvider[] = [
 // ── Free tier ─────────────────────────────────────────────────────
 {
 id: "google",
 label: "Google Gemini",
 tagline: {
 vi: "Gói miễn phí — khuyên dùng để bắt đầu",
 en: "Free tier — recommended starting point",
 },
 authType: "api_key",
 signupUrl: "https://aistudio.google.com/apikey",
 recommendedModel: "gemini-2.5-flash",
 recommendedModelLabel: "Gemini 2.5 Flash",
 notes: {
 vi: "Gói miễn phí hào phóng, phản hồi nhanh, ngữ cảnh 1M token.",
 en: "Generous free tier, fast, 1M-token context window.",
 },
 freePath: "Free",
 },
 {
 id: "groq",
 label: "Groq",
 tagline: {
 vi: "Gói miễn phí — tốc độ suy luận cực nhanh",
 en: "Free tier — fastest inference available",
 },
 authType: "api_key",
 signupUrl: "https://console.groq.com/keys",
 recommendedModel: "llama-3.3-70b-versatile",
 recommendedModelLabel: "Llama 3.3 70B",
 notes: {
 vi: "Tốc độ ~500 token/giây với hạn mức miễn phí theo ngày.",
 en: "Free tier hits ~500 tokens/sec. Limited daily quota.",
 },
 freePath: "Free",
 },
 // ── Paid cloud ────────────────────────────────────────────────────
 {
 id: "openai",
 label: "OpenAI",
 tagline: {
 vi: "Trả phí — danh mục mô hình đa dạng",
 en: "Paid — broad model catalog",
 },
 authType: "api_key",
 signupUrl: "https://platform.openai.com/api-keys",
 recommendedModel: "gpt-4o-mini",
 recommendedModelLabel: "GPT-4o mini",
 notes: {
 vi: "Tính phí theo token. GPT-4o mini tiết kiệm và mạnh mẽ.",
 en: "Pay-per-token. GPT-4o mini is cheap and capable.",
 },
 freePath: "Paid",
 },
 {
 id: "anthropic",
 label: "Anthropic",
 tagline: {
 vi: "Trả phí — tối ưu cho suy luận ngữ cảnh dài",
 en: "Paid — best for long-context reasoning",
 },
 authType: "api_key",
 signupUrl: "https://console.anthropic.com/settings/keys",
 recommendedModel: "claude-haiku-4-5-20251001",
 recommendedModelLabel: "Claude Haiku 4.5",
 notes: {
 vi: "Tính phí theo token. Suy luận nhiều bước xuất sắc trong tầm giá.",
 en: "Pay-per-token. Strongest multi-step reasoning at the price.",
 },
 freePath: "Paid",
 },
 {
 id: "mistral",
 label: "Mistral",
 tagline: {
 vi: "Trả phí — mô hình châu Âu, suy luận tiên tiến",
 en: "Paid — European, frontier reasoning",
 },
 authType: "api_key",
 signupUrl: "https://console.mistral.ai/api-keys",
 recommendedModel: "mistral-large-latest",
 recommendedModelLabel: "Mistral Large",
 notes: {
 vi: "Máy chủ đặt tại EU. Mạnh về lập trình, toán học và đa ngôn ngữ.",
 en: "EU-hosted inference. Strong at code, math, and multilingual.",
 },
 freePath: "Paid",
 },
 {
 id: "cohere",
 label: "Cohere",
 tagline: {
 vi: "Trả phí — chuyên biệt cho truy xuất & RAG",
 en: "Paid — built for retrieval & RAG",
 },
 authType: "api_key",
 signupUrl: "https://dashboard.cohere.com/api-keys",
 recommendedModel: "command-a-03-2025",
 recommendedModelLabel: "Command A",
 notes: {
 vi: "Ngữ cảnh 256k. Tối ưu cho luồng công việc RAG và gọi công cụ.",
 en: "256k context. Tuned for RAG / tool-use workflows.",
 },
 freePath: "Paid",
 },
 {
 id: "xai",
 label: "xAI",
 tagline: {
 vi: "Trả phí — dòng mô hình Grok",
 en: "Paid — Grok family",
 },
 authType: "api_key",
 signupUrl: "https://console.x.ai/",
 recommendedModel: "grok-2-latest",
 recommendedModelLabel: "Grok 2",
 notes: {
 vi: "Ngữ cảnh 131k. Hội thoại tự nhiên với khả năng suy luận nhạy bén.",
 en: "131k context. Conversational with web-aware reasoning.",
 },
 freePath: "Paid",
 },
 // ── Aggregators ──────────────────────────────────────────────────
 {
 id: "together",
 label: "Together AI",
 tagline: {
 vi: "Trả phí — chạy mô hình mã nguồn mở quy mô lớn",
 en: "Paid — open-weights at scale",
 },
 authType: "api_key",
 signupUrl: "https://api.together.xyz/settings/api-keys",
 recommendedModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
 recommendedModelLabel: "Llama 3.3 70B Turbo",
 notes: {
 vi: "Chi phí tốt cho các mô hình Llama, Mixtral và mã nguồn mở.",
 en: "Best-priced hosted Llama / Mixtral / open-weights inference.",
 },
 freePath: "Paid",
 },
 {
 id: "openrouter",
 label: "OpenRouter",
 tagline: {
 vi: "Trả phí — một khóa cho mọi mô hình",
 en: "Paid — one key, any model",
 },
 authType: "api_key",
 signupUrl: "https://openrouter.ai/keys",
 recommendedModel: "anthropic/claude-sonnet-4.5",
 recommendedModelLabel: "Claude Sonnet 4.5 (via OpenRouter)",
 notes: {
 vi: "Thanh toán tập trung cho Claude, GPT, Gemini, Llama và nhiều mô hình khác.",
 en: "Single billing across Claude, GPT, Gemini, Llama and more.",
 },
 freePath: "Paid",
 },
 // ── Local & custom ───────────────────────────────────────────────
 {
 id: "ollama",
 label: "Ollama (local)",
 tagline: {
 vi: "Hoàn toàn ngoại tuyến — chạy mô hình trên máy của bạn",
 en: "Fully offline — runs models on your machine",
 },
 authType: "base_url_only",
 recommendedModel: "llama3.2",
 recommendedModelLabel: "llama3.2",
 notes: {
 vi: "Cài đặt Ollama và tải mô hình trước (`ollama pull llama3.2`). Không tốn phí, không cần đám mây.",
 en: "Install Ollama and pull a model first (`ollama pull llama3.2`). Zero cost, zero cloud.",
 },
 freePath: "Local",
 },
 {
 id: "openai_compatible",
 label: "OpenAI-compatible (custom)",
 tagline: {
 vi: "Tự cấu hình endpoint — LM Studio, vLLM, gateway",
 en: "Bring your own endpoint — LM Studio, vLLM, gateways",
 },
 authType: "api_key_and_base_url",
 recommendedModel: "",
 recommendedModelLabel: "Custom model id",
 notes: {
 vi: "Trỏ tới bất kỳ endpoint chuẩn OpenAI `/v1` nào và nhập mã mô hình bạn muốn dùng.",
 en: "Point at any OpenAI-shaped /v1 endpoint and supply the model id you want to use.",
 },
 freePath: "Custom",
 },
];

const FREE_PATH_LABELS: Record<
 NonNullable<CuratedProvider["freePath"]>,
 { vi: string; en: string }
> = {
 Free: { vi: "Miễn phí", en: "Free" },
 Paid: { vi: "Trả phí", en: "Paid" },
 Local: { vi: "Cục bộ", en: "Local" },
 Custom: { vi: "Tuỳ chỉnh", en: "Custom" },
};

type Path = "model" | "coding-agent" | null;

export function ChatProviderStep({
 onContinue,
}: {
 onContinue: () => void;
}) {
 const { locale } = useLocale();
 const en = locale === "en";
 const [path, setPath] = useState<Path>(null);
 const [selected, setSelected] = useState<CuratedProvider["id"] | null>(null);
 const [apiKey, setApiKey] = useState("");
 const [baseUrl, setBaseUrl] = useState("http://localhost:11434");
 const [pickedOllamaModel, setPickedOllamaModel] = useState<string | null>(
 null,
 );
 const [customModelId, setCustomModelId] = useState("");
 const [error, setError] = useState<string | null>(null);
 const [testResult, setTestResult] = useState<
 { ok: boolean; latencyMs?: number; message?: string } | null
 >(null);
 const [saving, setSaving] = useState(false);

 const upsertCred = trpc.provider.upsert.useMutation();
 const testConn = trpc.provider.test.useMutation();
 const setAiConfig = trpc.aiConfig.update.useMutation();
 const aiConfigQ = trpc.aiConfig.get.useQuery();
 const detectQ = trpc.runtimes.detectAvailable.useQuery(undefined, {
 staleTime: Number.POSITIVE_INFINITY,
 refetchOnWindowFocus: false,
 });
 const ollamaQ = { data: detectQ.data?.ollama, refetch: detectQ.refetch };
 const utils = trpc.useUtils();

 const provider = selected ? CURATED.find((c) => c.id === selected) : null;

 useEffect(() => {
 const existing = aiConfigQ.data?.chatProvider;
 if (existing && CURATED.some((c) => c.id === existing) && !selected) {
 setSelected(existing as CuratedProvider["id"]);
 }
 }, [aiConfigQ.data?.chatProvider, selected]);

 async function handleTestAndSave() {
 if (!provider) return;
 setError(null);
 setTestResult(null);

 const needsApiKey =
 provider.authType === "api_key" ||
 provider.authType === "api_key_and_base_url";
 const needsBaseUrl =
 provider.authType === "base_url_only" ||
 provider.authType === "api_key_and_base_url";

 if (needsApiKey && !apiKey.trim()) {
 setError(
 en ? "Paste your API key first." : "Vui lòng dán khóa API của bạn trước.",
 );
 return;
 }
 if (needsBaseUrl && !baseUrl.trim()) {
 setError(
 en
 ? "Enter the base URL of your endpoint first."
 : "Vui lòng nhập Base URL của endpoint trước.",
 );
 return;
 }

 const modelToUse =
 provider.id === "ollama" && pickedOllamaModel
 ? pickedOllamaModel
 : provider.recommendedModel || customModelId.trim();

 if (!modelToUse) {
 setError(
 en ? "Enter a model id to use." : "Vui lòng nhập mã mô hình cần sử dụng.",
 );
 return;
 }

 try {
 setSaving(true);
 const saved = await upsertCred.mutateAsync({
 provider: provider.id,
 label: "default",
 apiKey: needsApiKey ? apiKey : undefined,
 baseUrl: needsBaseUrl ? baseUrl : null,
 });

 const t = await testConn.mutateAsync({
 credentialId: saved.id,
 kind: "chat",
 model: modelToUse,
 });
 if (!t.ok) {
 setTestResult({ ok: false, message: t.error });
 setError(
 en
 ? `${provider.label} rejected the request: ${t.error}. Double-check the key / base URL and try again.`
 : `${provider.label} từ chối yêu cầu: ${t.error}. Vui lòng kiểm tra lại khóa API hoặc Base URL rồi thử lại.`,
 );
 return;
 }
 setTestResult({ ok: true, latencyMs: t.latencyMs });

 await setAiConfig.mutateAsync({
 chatProvider: provider.id,
 chatModel: modelToUse,
 });
 await utils.aiConfig.get.invalidate();
 onContinue();
 } catch (err) {
 setError(err instanceof Error ? err.message : String(err));
 } finally {
 setSaving(false);
 }
 }

 if (path === null) {
 const codingAgentDetected =
 detectQ.data?.claude.ok ||
 detectQ.data?.codex.ok ||
 detectQ.data?.ghCopilot.ok;
 return (
 <div className="space-y-6">
 <div>
 <p className="text-[11px] font-bold uppercase tracking-widest text-fg-muted mb-3">
 {en ? "Step 2 · Required" : "Bước 2 · Bắt buộc"}
 </p>
 <h1 className="text-3xl sm:text-4xl font-medium tracking-tighter mb-2">
 {en
 ? "How do you want to provide AI?"
 : "Bạn muốn kết nối AI theo cách nào?"}
 </h1>
 <p className="text-fg-secondary text-sm leading-relaxed max-w-xl">
 {en
 ? "Two ways. Pick the one that matches what you already have — either way you can switch later in Settings."
 : "Có hai phương thức. Hãy chọn cách phù hợp với công cụ bạn sẵn có — bạn luôn có thể đổi lại sau trong Cài đặt."}
 </p>
 </div>

 <div className="grid sm:grid-cols-2 gap-3">
 <button
 type="button"
 onClick={() => setPath("model")}
 className="text-left rounded-xl border border-border-subtle hover:border-border-strong bg-accent-soft p-5 transition-all group"
 >
 <div className="flex items-center gap-2 mb-2">
 <span className="material-symbols-outlined text-[20px] text-fg-accent">
 hub
 </span>
 <h3 className="text-base font-medium">
 {en ? "Use a model directly" : "Dùng mô hình trực tiếp"}
 </h3>
 </div>
 <p className="text-[12px] text-fg-secondary leading-relaxed mb-3">
 {en
 ? "Cloud (Google, OpenAI, Anthropic, Groq) or fully local (Ollama). Paste an API key once and we encrypt it on disk."
 : "Đám mây (Google, OpenAI, Anthropic, Groq) hoặc cục bộ (Ollama). Dán khóa API một lần và hệ thống sẽ mã hoá an toàn."}
 </p>
 <ul className="text-[11px] text-fg-muted space-y-1">
 <li>
 {en
 ? "· Free tiers available (Google, Groq)"
 : "· Có gói miễn phí (Google, Groq)"}
 </li>
 <li>
 {en
 ? "· Works for chat, audio summaries, deep research"
 : "· Hoạt động cho trò chuyện, tóm tắt âm thanh, nghiên cứu sâu"}
 </li>
 {detectQ.data?.ollama.ok && (
 <li className="text-success">
 {en
 ? "· Ollama detected on this machine"
 : "· Đã phát hiện Ollama trên máy này"}
 </li>
 )}
 </ul>
 </button>

 <button
 type="button"
 onClick={() => setPath("coding-agent")}
 className={`text-left rounded-xl border p-5 transition-all group ${
 codingAgentDetected
 ? "border-success/30 hover:border-success bg-success/5"
 : "border-border-subtle hover:border-border-strong bg-accent-soft"
 }`}
 >
 <div className="flex items-center gap-2 mb-2">
 <span className="material-symbols-outlined text-[20px] text-fg-accent">
 terminal
 </span>
 <h3 className="text-base font-medium">
 {en ? "Use my coding agent" : "Dùng tác nhân lập trình"}
 </h3>
 {codingAgentDetected && (
 <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-success/15 text-success">
 {en ? "Detected" : "Đã phát hiện"}
 </span>
 )}
 </div>
 <p className="text-[12px] text-fg-secondary leading-relaxed mb-3">
 {en
 ? "Route through Claude Code, OpenAI Codex, or `gh copilot`. Uses your existing CLI auth — no API key on our side."
 : "Định tuyến qua Claude Code, OpenAI Codex hoặc `gh copilot`. Tận dụng xác thực CLI sẵn có mà không cần khóa API."}
 </p>
 <ul className="text-[11px] text-fg-muted space-y-1">
 <li className={detectQ.data?.claude.ok ? "text-success" : ""}>
 · Claude Code
 {detectQ.data?.claude.ok
 ? en
 ? " — installed"
 : " — đã cài đặt"
 : ""}
 </li>
 <li className={detectQ.data?.codex.ok ? "text-success" : ""}>
 · OpenAI Codex
 {detectQ.data?.codex.ok
 ? en
 ? " — installed"
 : " — đã cài đặt"
 : ""}
 </li>
 <li className={detectQ.data?.ghCopilot.ok ? "text-success" : ""}>
 · GitHub Copilot
 {detectQ.data?.ghCopilot.ok
 ? en
 ? " — installed"
 : " — đã cài đặt"
 : ""}
 </li>
 </ul>
 </button>
 </div>

 {detectQ.isPending && (
 <p className="text-[11px] text-fg-muted text-center">
 {en
 ? "Probing your machine for installed runtimes..."
 : "Đang kiểm tra các runtime đã cài đặt trên máy của bạn..."}
 </p>
 )}
 </div>
 );
 }

 if (path === "coding-agent") {
 return (
 <CodingAgentSubStep
 onBack={() => setPath(null)}
 onContinue={onContinue}
 />
 );
 }

 return (
 <div className="space-y-6">
 <div>
 <button
 type="button"
 onClick={() => setPath(null)}
 className="text-[11px] font-bold uppercase tracking-widest text-fg-muted hover:text-fg transition-colors mb-3 inline-flex items-center gap-1"
 >
 <span className="material-symbols-outlined text-[14px]">
 arrow_back
 </span>
 {en ? "Choose a different path" : "Chọn phương thức khác"}
 </button>
 <h1 className="text-3xl sm:text-4xl font-medium tracking-tighter mb-2">
 {en ? "Pick your AI provider" : "Chọn nhà cung cấp AI của bạn"}
 </h1>
 <p className="text-fg-secondary text-sm leading-relaxed max-w-xl">
 {en
 ? "This is the model that answers your questions and writes summaries. Pick whichever you have access to — you can switch later in Settings."
 : "Đây là mô hình trả lời câu hỏi, soạn bài giảng và tóm tắt học liệu. Hãy chọn nhà cung cấp bạn có sẵn — có thể đổi bất cứ lúc nào trong Cài đặt."}
 </p>
 </div>

 {ollamaQ.data?.ok && (
 <div className="rounded-xl border border-success/30 bg-success/5 p-4">
 <div className="flex items-center gap-2 mb-2">
 <span className="material-symbols-outlined text-[16px] text-success">
 check_circle
 </span>
 <span className="text-[10px] font-bold uppercase tracking-widest text-success">
 {en
 ? "Detected on this machine — no API key needed"
 : "Đã phát hiện trên máy này — không cần khóa API"}
 </span>
 </div>
 <button
 type="button"
 onClick={() => {
 setSelected("ollama");
 setError(null);
 setTestResult(null);
 setBaseUrl(ollamaQ.data?.baseUrl ?? "http://localhost:11434");
 if (
 ollamaQ.data?.models &&
 ollamaQ.data.models.length > 0 &&
 !pickedOllamaModel
 ) {
 setPickedOllamaModel(ollamaQ.data.models[0]?.name ?? null);
 }
 }}
 className={`w-full text-left rounded-lg border p-3 transition-all ${
 selected === "ollama"
 ? "border-fg-accent bg-accent-soft"
 : "border-success/20 hover:border-success/40 bg-white dark:bg-white/[0.02]"
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <div>
 <h3 className="text-sm font-medium">Ollama</h3>
 <p className="text-[11px] text-fg-muted mt-0.5">
 {ollamaQ.data.models.length > 0
 ? en
 ? `${ollamaQ.data.models.length} model${ollamaQ.data.models.length === 1 ? "" : "s"} pulled · ${ollamaQ.data.baseUrl} · ${ollamaQ.data.latencyMs}ms`
 : `Đã tải ${ollamaQ.data.models.length} mô hình · ${ollamaQ.data.baseUrl} · ${ollamaQ.data.latencyMs}ms`
 : en
 ? `Server running at ${ollamaQ.data.baseUrl} — but no models pulled yet. Run \`ollama pull llama3.2\` first.`
 : `Máy chủ đang chạy tại ${ollamaQ.data.baseUrl} — nhưng chưa tải mô hình nào. Hãy chạy \`ollama pull llama3.2\` trước.`}
 </p>
 </div>
 <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-success/30 text-success shrink-0">
 {FREE_PATH_LABELS.Local[locale]}
 </span>
 </div>
 </button>
 </div>
 )}

 {ollamaQ.data && !ollamaQ.data.ok && (
 <div className="text-[11px] text-fg-muted px-1">
 <span className="material-symbols-outlined text-[12px] align-text-bottom mr-1">
 info
 </span>
 {en ? "Tip: install " : "Mẹo: cài đặt "}
 <a
 href="https://ollama.com"
 target="_blank"
 rel="noreferrer"
 className="underline hover:text-fg"
 >
 Ollama
 </a>
 {en
 ? " for a fully-local, fully-free chat option (no API key needed)."
 : " để chạy trò chuyện hoàn toàn cục bộ và miễn phí (không cần khóa API)."}
 </div>
 )}

 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
 {CURATED.filter((c) =>
 c.id === "ollama" ? !ollamaQ.data?.ok : true,
 ).map((c) => {
 const active = selected === c.id;
 const badgeTone =
 c.freePath === "Free" || c.freePath === "Local"
 ? "bg-success/15 text-success"
 : c.freePath === "Custom"
 ? "bg-fg-accent/15 text-fg-accent"
 : "bg-border-subtle text-fg-secondary";
 return (
 <button
 key={c.id}
 type="button"
 onClick={() => {
 setSelected(c.id);
 setError(null);
 setTestResult(null);
 setApiKey("");
 if (c.id === "openai_compatible") {
 setBaseUrl("");
 setPickedOllamaModel(null);
 }
 }}
 className={`text-left rounded-xl border p-4 transition-all ${
 active
 ? "border-fg-accent bg-accent-soft ring-2 ring-fg-accent/20"
 : "border-border-subtle hover:border-border-strong bg-accent-soft"
 }`}
 >
 <div className="flex items-start justify-between gap-2 mb-2">
 <div className="min-w-0">
 <h3 className="text-sm font-medium truncate">{c.label}</h3>
 <p className="text-[11px] text-fg-muted mt-0.5">
 {c.tagline[locale]}
 </p>
 </div>
 {c.freePath && (
 <span
 className={`text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded shrink-0 ${badgeTone}`}
 >
 {FREE_PATH_LABELS[c.freePath][locale]}
 </span>
 )}
 </div>
 <p className="text-[11px] text-fg-secondary leading-snug">
 {c.notes[locale]}
 </p>
 </button>
 );
 })}
 </div>

 {provider && (
 <div className="rounded-xl border border-border-subtle p-4 bg-accent-soft space-y-3">
 <div>
 <h3 className="text-sm font-medium mb-0.5">
 {en ? `Configure ${provider.label}` : `Cấu hình ${provider.label}`}
 </h3>
 <p className="text-[11px] text-fg-muted">
 {en
 ? `We'll use ${provider.recommendedModelLabel} as the default.`
 : `Hệ thống sẽ dùng ${provider.recommendedModelLabel} làm mặc định.`}
 {provider.signupUrl && (
 <>
 {" "}
 <a
 href={provider.signupUrl}
 target="_blank"
 rel="noreferrer"
 className="underline hover:text-fg"
 >
 {en ? "Get a key →" : "Lấy khóa API →"}
 </a>
 </>
 )}
 </p>
 </div>

 {provider.authType === "api_key" ? (
 <label className="block">
 <div className="text-[10px] font-bold uppercase tracking-widest text-fg-secondary mb-1">
 API key
 </div>
 <input
 type="password"
 value={apiKey}
 onChange={(e) => setApiKey(e.target.value)}
 placeholder="sk-... / AIza... / gsk_..."
 className="w-full bg-surface border border-border-subtle px-3 py-2 text-sm rounded focus:border-fg-accent focus:outline-none"
 />
 </label>
 ) : provider.authType === "api_key_and_base_url" ? (
 <div className="space-y-3">
 <label className="block">
 <div className="text-[10px] font-bold uppercase tracking-widest text-fg-secondary mb-1">
 API key
 </div>
 <input
 type="password"
 value={apiKey}
 onChange={(e) => setApiKey(e.target.value)}
 placeholder="sk-..."
 className="w-full bg-surface border border-border-subtle px-3 py-2 text-sm rounded focus:border-fg-accent focus:outline-none"
 />
 </label>
 <label className="block">
 <div className="text-[10px] font-bold uppercase tracking-widest text-fg-secondary mb-1">
 Base URL
 </div>
 <input
 type="text"
 value={baseUrl}
 onChange={(e) => setBaseUrl(e.target.value)}
 placeholder="https://your-host.example/v1"
 className="w-full bg-surface border border-border-subtle px-3 py-2 text-sm rounded focus:border-fg-accent focus:outline-none font-mono"
 />
 </label>
 <label className="block">
 <div className="text-[10px] font-bold uppercase tracking-widest text-fg-secondary mb-1">
 {en ? "Model id" : "Mã mô hình"}
 </div>
 <input
 type="text"
 value={customModelId}
 onChange={(e) => setCustomModelId(e.target.value)}
 placeholder="e.g. llama-3.1-8b-instruct"
 className="w-full bg-surface border border-border-subtle px-3 py-2 text-sm rounded focus:border-fg-accent focus:outline-none font-mono"
 />
 <p className="text-[10px] text-fg-muted mt-1">
 {en ? (
 <>
 Whatever model id your endpoint accepts in the OpenAI{" "}
 <code className="font-mono">/v1/chat/completions</code> body.
 </>
 ) : (
 <>
 Mã mô hình mà endpoint của bạn chấp nhận trong thân yêu cầu{" "}
 <code className="font-mono">/v1/chat/completions</code>.
 </>
 )}
 </p>
 </label>
 </div>
 ) : (
 <div className="space-y-3">
 <label className="block">
 <div className="text-[10px] font-bold uppercase tracking-widest text-fg-secondary mb-1">
 Base URL
 </div>
 <input
 type="text"
 value={baseUrl}
 onChange={(e) => setBaseUrl(e.target.value)}
 placeholder="http://localhost:11434"
 className="w-full bg-surface border border-border-subtle px-3 py-2 text-sm rounded focus:border-fg-accent focus:outline-none font-mono"
 />
 <p className="text-[10px] text-fg-muted mt-1">
 {en
 ? "Default Ollama port. Ensure the service is running and at least one model is pulled."
 : "Cổng mặc định của Ollama. Hãy đảm bảo dịch vụ đang chạy và đã tải ít nhất một mô hình."}
 </p>
 </label>

 <div className="block">
 <label
 htmlFor="ollama-model-input"
 className="block text-[10px] font-bold uppercase tracking-widest text-fg-secondary mb-1"
 >
 {en ? "Model" : "Mô hình"}
 </label>
 {ollamaQ.data?.ok && ollamaQ.data.models.length > 0 ? (
 <select
 id="ollama-model-input"
 value={pickedOllamaModel ?? ""}
 onChange={(e) => setPickedOllamaModel(e.target.value)}
 className="w-full bg-surface border border-border-subtle px-3 py-2 text-sm rounded focus:border-fg-accent focus:outline-none font-mono"
 >
 {ollamaQ.data.models.map((m) => (
 <option key={m.name} value={m.name}>
 {m.name}
 {m.size
 ? ` (${(m.size / 1024 / 1024 / 1024).toFixed(1)}GB)`
 : ""}
 </option>
 ))}
 </select>
 ) : (
 <input
 id="ollama-model-input"
 type="text"
 value={pickedOllamaModel ?? ""}
 onChange={(e) =>
 setPickedOllamaModel(e.target.value || null)
 }
 placeholder="llama3.2"
 className="w-full bg-surface border border-border-subtle px-3 py-2 text-sm rounded focus:border-fg-accent focus:outline-none font-mono"
 />
 )}
 {ollamaQ.data?.ok && ollamaQ.data.models.length === 0 && (
 <p className="text-[10px] text-warning mt-1">
 {en ? "No models pulled yet — run " : "Chưa tải mô hình nào — hãy chạy "}
 <code className="font-mono bg-warning/15 px-1 py-0.5 rounded">
 ollama pull llama3.2
 </code>
 {en ? " in a terminal, then come back." : " trong terminal rồi quay lại."}
 </p>
 )}
 </div>
 </div>
 )}

 {testResult?.ok && (
 <div className="text-[11px] text-success flex items-center gap-1.5">
 <span className="material-symbols-outlined text-[14px]">
 check_circle
 </span>
 {en
 ? `Verified — ${testResult.latencyMs}ms round-trip.`
 : `Đã xác minh — phản hồi ${testResult.latencyMs}ms.`}
 </div>
 )}
 {error && (
 <div className="text-[11px] text-danger">
 {error}
 </div>
 )}

 <button
 type="button"
 onClick={handleTestAndSave}
 disabled={saving}
 className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-fg text-fg-inverted font-medium text-sm hover:bg-fg-secondary transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
 >
 {saving ? (
 <>
 <span className="material-symbols-outlined text-base animate-spin">
 progress_activity
 </span>
 {en ? "Testing & saving..." : "Đang kiểm tra & lưu..."}
 </>
 ) : (
 <>
 {en ? "Test & continue" : "Kiểm tra & tiếp tục"}
 <span className="material-symbols-outlined text-base">
 arrow_forward
 </span>
 </>
 )}
 </button>
 </div>
 )}
 </div>
 );
}
