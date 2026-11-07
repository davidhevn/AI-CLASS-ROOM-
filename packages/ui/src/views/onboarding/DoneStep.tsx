"use client";

import { useEffect, useState } from "react";
import { useLocale, useRouter } from "../../contexts";
import { trpc } from "../../trpc/client";

/**
 * Wizard step #6 — Done.
 *
 * The chat-provider step writes `chatProvider` and the embedding
 * step writes `embeddingProvider`/`embeddingModel`/`embeddingDim`.
 * The aiConfig.update mutation flips `onboardedAt` automatically as
 * soon as both halves are set (see aiConfig.ts:147-165). So here we
 * just verify and bounce.
 *
 * If the user got to this step without a chat OR an embedding
 * configured, we route them BACK to the relevant step instead of
 * forward — that's better than letting them through to /notebooks
 * just to bounce off AuthGate.
 */

export function DoneStep({
 onJumpTo,
}: {
 onJumpTo: (id: "welcome" | "chat" | "embedding" | "audio" | "search") => void;
}) {
 const router = useRouter();
 const { locale } = useLocale();
 const en = locale === "en";
 const aiConfigQ = trpc.aiConfig.get.useQuery();
 const [redirected, setRedirected] = useState(false);

 const cfg = aiConfigQ.data;
 const missingChat = !cfg?.chatProvider;
 const missingEmbed = !cfg?.embeddingProvider;
 const ok = !!cfg && !missingChat && !missingEmbed;

 // Auto-redirect to /notebooks once everything's in place. We give it
 // a beat so the user sees the success screen rather than a snap-cut.
 useEffect(() => {
 if (!ok || redirected) return;
 const t = setTimeout(() => {
 setRedirected(true);
 router.replace("/notebooks");
 }, 1500);
 return () => clearTimeout(t);
 }, [ok, redirected, router]);

 return (
 <div className="space-y-6">
 <div>
 <p className="text-[11px] font-bold uppercase tracking-widest text-fg-muted mb-3">
 {ok
 ? en
 ? "All set"
 : "Đã hoàn tất"
 : en
 ? "Almost there"
 : "Sắp hoàn tất"}
 </p>
 <h1 className="text-3xl sm:text-4xl font-medium tracking-tighter mb-2">
 {ok
 ? en
 ? "You're ready to go."
 : "Không gian lớp học đã sẵn sàng."
 : en
 ? "A couple of things still missing."
 : "Còn một vài mục cần thiết lập."}
 </h1>
 </div>

 {ok ? (
 <>
 <div className="rounded-xl border border-success/30 bg-success/5 p-5 space-y-2 text-sm">
 <ConfigRow
 label={en ? "Chat" : "Trò chuyện"}
 value={`${cfg.chatProvider} · ${cfg.chatModel ?? (en ? "default" : "mặc định")}`}
 />
 <ConfigRow
 label="Embeddings"
 value={`${cfg.embeddingProvider} · ${cfg.embeddingModel ?? (en ? "default" : "mặc định")} (${cfg.embeddingDim}d)`}
 />
 </div>
 <p className="text-[12px] text-fg-muted">
 {en
 ? "Redirecting to your classrooms in a second..."
 : "Đang chuyển đến thư viện lớp học của bạn..."}
 </p>
 <button
 type="button"
 onClick={() => router.replace("/notebooks")}
 className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-fg text-fg-inverted font-medium text-sm hover:bg-fg-secondary transition-colors"
 >
 {en ? "Open my classrooms now" : "Mở thư viện lớp học ngay"}
 <span className="material-symbols-outlined text-base">
 arrow_forward
 </span>
 </button>
 </>
 ) : (
 <div className="space-y-3">
 {missingChat && (
 <MissingItem
 title={en ? "No chat AI provider" : "Chưa chọn nhà cung cấp AI trò chuyện"}
 body={
 en
 ? "Pick a provider in step 2 — without one the app can't answer questions."
 : "Hãy chọn một nhà cung cấp ở bước 2 — ứng dụng cần mô hình này để trả lời câu hỏi."
 }
 fixLabel={en ? "Fix it" : "Thiết lập"}
 onFix={() => onJumpTo("chat")}
 />
 )}
 {missingEmbed && (
 <MissingItem
 title={en ? "No embedding model" : "Chưa chọn mô hình embedding"}
 body={
 en
 ? "Pick a model in step 3 — needed to find relevant chunks of your sources."
 : "Hãy chọn một mô hình ở bước 3 — cần thiết để tìm các đoạn nội dung liên quan trong học liệu."
 }
 fixLabel={en ? "Fix it" : "Thiết lập"}
 onFix={() => onJumpTo("embedding")}
 />
 )}
 </div>
 )}
 </div>
 );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
 return (
 <div className="flex items-baseline gap-3">
 <span className="text-[10px] font-bold uppercase tracking-widest text-success w-24 shrink-0">
 {label}
 </span>
 <span className="text-sm text-fg font-mono break-all">
 {value}
 </span>
 </div>
 );
}

function MissingItem({
 title,
 body,
 fixLabel,
 onFix,
}: {
 title: string;
 body: string;
 fixLabel: string;
 onFix: () => void;
}) {
 return (
 <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 flex items-start justify-between gap-4">
 <div>
 <h3 className="text-sm font-medium text-warning">
 {title}
 </h3>
 <p className="text-[12px] text-warning mt-1 leading-relaxed">
 {body}
 </p>
 </div>
 <button
 type="button"
 onClick={onFix}
 className="text-[10px] font-bold uppercase tracking-widest px-3 py-2 border border-warning/40 hover:border-warning text-warning transition-colors rounded"
 >
 {fixLabel}
 </button>
 </div>
 );
}
