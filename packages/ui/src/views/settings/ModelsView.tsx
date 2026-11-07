"use client";

import type { AppRouter } from "@notebooklm/server";
import { Link, useLocale } from "@notebooklm/ui/contexts";
import { trpc } from "@notebooklm/ui/trpc/client";
import type { inferRouterOutputs } from "@trpc/server";
import { useEffect, useRef, useState } from "react";
import { getSettingsCopy, translateSettingsError } from "../../i18n/settings";
import { SettingsSection } from "./SettingsSection";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type ProviderCatalog = RouterOutputs["provider"]["catalog"][number];

export function ModelsView() {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const cfgQ = trpc.aiConfig.get.useQuery();
  const catalogQ = trpc.provider.catalog.useQuery();
  const listQ = trpc.provider.list.useQuery();
  const updateMut = trpc.aiConfig.update.useMutation();
  const utils = trpc.useUtils();

  const [chatProvider, setChatProvider] = useState<string>("");
  const [chatModel, setChatModel] = useState<string>("");
  const [embedProvider, setEmbedProvider] = useState<string>("");
  const [embedModel, setEmbedModel] = useState<string>("");
  const [customEmbedDim, setCustomEmbedDim] = useState("");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cfgQ.data) {
      setChatProvider(cfgQ.data.chatProvider ?? "");
      setChatModel(cfgQ.data.chatModel ?? "");
      setEmbedProvider(cfgQ.data.embeddingProvider ?? "");
      setEmbedModel(cfgQ.data.embeddingModel ?? "");
      setCustomEmbedDim(
        cfgQ.data.embeddingDim ? String(cfgQ.data.embeddingDim) : "",
      );
    }
  }, [cfgQ.data]);

  const catalog = catalogQ.data ?? [];
  const credentials = listQ.data ?? [];
  const configuredProviders = new Set(credentials.map((c) => c.provider));

  // `authType: "none"` providers (built-in local) need no credentials
  // and are always available in the dropdowns.
  const isAvailable = (p: ProviderCatalog) =>
    p.authType === "none" || configuredProviders.has(p.id);

  const chatOptions = catalog.filter(
    (p) =>
      isAvailable(p) &&
      (p.supportsCustomModels ||
        p.models.some((m) => m.capabilities.includes("chat"))),
  );
  const embedOptions = catalog.filter(
    (p) =>
      isAvailable(p) &&
      (p.supportsCustomModels ||
        p.models.some((m) => m.capabilities.includes("embed"))),
  );

  const chatModels = (() => {
    const p = catalog.find((x) => x.id === chatProvider);
    return p?.models.filter((m) => m.capabilities.includes("chat")) ?? [];
  })();
  const embedModels = (() => {
    const p = catalog.find((x) => x.id === embedProvider);
    return p?.models.filter((m) => m.capabilities.includes("embed")) ?? [];
  })();

  const selectedEmbedModel = embedModels.find((m) => m.id === embedModel);
  const embedProviderDef = catalog.find((p) => p.id === embedProvider);
  const isCustomEmbedProvider = !!embedProviderDef?.supportsCustomModels;
  const parsedCustomEmbedDim = Number(customEmbedDim);
  const customEmbedDimIsValid =
    Number.isInteger(parsedCustomEmbedDim) && parsedCustomEmbedDim > 0;
  const embedDim = selectedEmbedModel?.embedDim ??
    (isCustomEmbedProvider && customEmbedDimIsValid
      ? parsedCustomEmbedDim
      : undefined);

  async function handleSave() {
    setSaveMessage(null);
    if (isCustomEmbedProvider && embedModel && !customEmbedDimIsValid) {
      setSaveMessage(copy.models.customDimensionRequired);
      return;
    }
    try {
      await updateMut.mutateAsync({
        chatProvider: chatProvider || null,
        chatModel: chatModel || null,
        embeddingProvider: embedProvider || null,
        embeddingModel: embedModel || null,
        embeddingDim: embedDim ?? null,
      });
      utils.aiConfig.get.invalidate();
      setSaveMessage(copy.common.saved);
    } catch (err) {
      setSaveMessage(translateSettingsError(err, locale));
    }
  }

  // No credentials AND no built-in providers means there's literally no way
  // to pick a chat model -- show the "add a key" warning. If a `none`-auth
  // provider exists (built-in local embedder), at least embedding is usable
  // without any setup, so we don't disable the Save button on its account.
  const hasNoneAuthProvider = catalog.some((p) => p.authType === "none");
  const noCredentials = credentials.length === 0 && !hasNoneAuthProvider;
  const ready = !!cfgQ.data?.isOnboarded;
  const currentEmbedDimChanged =
    cfgQ.data?.embeddingModel !== embedModel ||
    cfgQ.data?.embeddingProvider !== embedProvider;

  return (
    <SettingsSection
      tagline={`${copy.pages.models.tagline}${ready ? copy.models.onboardedSuffix : ""}`}
      title={copy.pages.models.title}
      description={copy.pages.models.description}
    >
      {cfgQ.isLoading || catalogQ.isLoading || listQ.isLoading ? (
        <div className="py-20 text-center text-[10px] font-bold uppercase tracking-widest text-fg-muted">
          {copy.common.loading}
        </div>
      ) : (
        <div className="space-y-6">
          {noCredentials ? (
            <div className="border border-warning/40 bg-warning/5 px-5 py-4 text-sm text-warning">
              {copy.models.noCredentialsNotice}{" "}
              <Link
                href="/settings/providers"
                className="underline font-medium hover:opacity-80 transition-opacity"
              >
                {copy.models.addProviderLink}
              </Link>
            </div>
          ) : null}

          <RoleBlock
            tag={copy.models.chatTag}
            title={copy.models.chatTitle}
            description={copy.models.chatDescription}
          >
            <ProviderModelPicker
              providerOptions={chatOptions}
              modelOptions={chatModels}
              providerValue={chatProvider}
              modelValue={chatModel}
              onProviderChange={(v) => {
                setChatProvider(v);
                setChatModel("");
              }}
              onModelChange={setChatModel}
              allowCustom={
                !!catalog.find((p) => p.id === chatProvider)
                  ?.supportsCustomModels
              }
            />
          </RoleBlock>

          <RoleBlock
            tag={copy.models.embedTag}
            title={copy.models.embedTitle}
            description={copy.models.embedDescription}
          >
            <ProviderModelPicker
              providerOptions={embedOptions}
              modelOptions={embedModels}
              providerValue={embedProvider}
              modelValue={embedModel}
              onProviderChange={(v) => {
                setEmbedProvider(v);
                setEmbedModel("");
                setCustomEmbedDim("");
              }}
              onModelChange={setEmbedModel}
              allowCustom={
                !!catalog.find((p) => p.id === embedProvider)
                  ?.supportsCustomModels
              }
            />
            {isCustomEmbedProvider ? (
              <label className="block mt-3">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-fg-muted mb-2">
                  {copy.models.customDimensionLabel}
                </span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={customEmbedDim}
                  onChange={(e) => setCustomEmbedDim(e.target.value)}
                  placeholder="1024"
                  className="w-full h-11 bg-surface border border-border-subtle rounded-input px-4 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:border-fg-accent transition-colors"
                />
                <span className="mt-2 block text-xs text-fg-muted">
                  {copy.models.customDimensionHint}
                </span>
              </label>
            ) : null}
            {embedDim ? (
              <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-fg-muted inline-flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[12px]">
                  memory
                </span>
                {copy.models.vectorDimensions(embedDim)}
              </p>
            ) : null}
            {currentEmbedDimChanged && cfgQ.data?.embeddingModel ? (
              <ReembedNotice />
            ) : null}
          </RoleBlock>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={updateMut.isPending || noCredentials}
              className="flex items-center justify-center gap-2 h-11 px-6 border border-success/70 bg-success/10 text-success text-[10px] font-bold uppercase tracking-widest hover:bg-success hover:text-success-fg rounded-button transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[14px]">
                save
              </span>
              {updateMut.isPending ? copy.common.saving : copy.models.saveSelections}
            </button>
            {saveMessage ? (
              <span
                className={`text-[10px] font-bold uppercase tracking-widest ${
                  updateMut.isError ? "text-danger" : "text-success"
                }`}
              >
                {saveMessage}
              </span>
            ) : null}
          </div>

          {ready ? <ReembedSection /> : null}
        </div>
      )}
    </SettingsSection>
  );
}

/* ------------------------------------------------------------------ */

function RoleBlock({
  tag,
  title,
  description,
  children,
}: {
  tag: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-border-subtle bg-accent-soft rounded-card p-5">
      <div className="flex items-center gap-3 mb-1">
        <span className="text-[10px] font-bold uppercase tracking-widest text-fg-accent">
          {tag}
        </span>
      </div>
      <h3 className="text-lg font-medium text-fg tracking-tight">
        {title}
      </h3>
      <p className="mt-1 text-sm text-fg-muted font-light leading-relaxed mb-5">
        {description}
      </p>
      {children}
    </section>
  );
}

function ProviderModelPicker({
  providerOptions,
  modelOptions,
  providerValue,
  modelValue,
  onProviderChange,
  onModelChange,
  allowCustom,
}: {
  providerOptions: ProviderCatalog[];
  modelOptions: ProviderCatalog["models"];
  providerValue: string;
  modelValue: string;
  onProviderChange: (v: string) => void;
  onModelChange: (v: string) => void;
  allowCustom: boolean;
}) {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="block">
        <span className="block text-[10px] font-bold uppercase tracking-widest text-fg-muted mb-2">
          {copy.models.providerLabel}
        </span>
        <select
          value={providerValue}
          onChange={(e) => onProviderChange(e.target.value)}
          className="w-full h-11 bg-surface border border-border-subtle rounded-input px-4 text-sm text-fg focus:outline-none focus:border-fg-accent transition-colors"
        >
          <option value="">{copy.models.selectProviderOption}</option>
          {providerOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: input is a conditional child, biome can't statically see through it */}
      <label className="block">
        <span className="block text-[10px] font-bold uppercase tracking-widest text-fg-muted mb-2">
          {copy.models.modelLabel}
        </span>
        {allowCustom ? (
          <input
            type="text"
            value={modelValue}
            onChange={(e) => onModelChange(e.target.value)}
            list={`models-${providerValue}`}
            placeholder="model-id"
            className="w-full h-11 bg-surface border border-border-subtle rounded-input px-4 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:border-fg-accent transition-colors"
          />
        ) : (
          <select
            value={modelValue}
            onChange={(e) => onModelChange(e.target.value)}
            disabled={!providerValue}
            className="w-full h-11 bg-surface border border-border-subtle rounded-input px-4 text-sm text-fg focus:outline-none focus:border-fg-accent transition-colors disabled:opacity-50"
          >
            <option value="">{copy.models.selectModelOption}</option>
            {modelOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
                {m.deprecated ? copy.models.deprecatedSuffix : ""}
              </option>
            ))}
          </select>
        )}
        {allowCustom && providerValue ? (
          <datalist id={`models-${providerValue}`}>
            {modelOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </datalist>
        ) : null}
      </label>
    </div>
  );
}

function ReembedNotice() {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  return (
    <div className="mt-4 border border-warning/40 bg-warning/5 p-3 text-xs text-warning flex items-start gap-2">
      <span className="material-symbols-outlined text-[14px] mt-px flex-shrink-0">
        sync
      </span>
      <span>{copy.models.reembedNotice}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Re-embed all sources -- streamed NDJSON                            */
/* ------------------------------------------------------------------ */

type ReembedEvent =
  | {
      type: "source-start";
      sourceId: string;
      title: string;
      notebookId: string;
    }
  | { type: "source-done"; sourceId: string; chunkCount: number }
  | { type: "source-error"; sourceId: string; error: string }
  | { type: "summary"; total: number; succeeded: number; failed: number }
  | { type: "fatal"; error: string };

function ReembedSection() {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<{ id: number; ev: ReembedEvent }[]>([]);
  const nextId = useRef(0);

  async function start() {
    if (running) return;
    if (!confirm(copy.models.confirmReembed)) return;
    setRunning(true);
    setEvents([]);
    try {
      const res = await fetch("/api/reembed", { method: "POST" });
      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const ev = JSON.parse(line) as ReembedEvent;
            setEvents((prev) => [...prev, { id: nextId.current++, ev }]);
          } catch {
            // ignore malformed line
          }
        }
      }
    } catch (err) {
      setEvents((prev) => [
        ...prev,
        {
          id: nextId.current++,
          ev: {
            type: "fatal",
            error: err instanceof Error ? err.message : String(err),
          },
        },
      ]);
    } finally {
      setRunning(false);
    }
  }

  const summary = events.map((x) => x.ev).find((e) => e.type === "summary") as
    | (ReembedEvent & { type: "summary" })
    | undefined;

  return (
    <section className="border border-border-subtle bg-accent-soft rounded-card p-5 mt-2">
      <div className="flex items-start gap-3 mb-1">
        <span className="text-[10px] font-bold uppercase tracking-widest text-fg-accent">
          {copy.models.maintenanceTag}
        </span>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-lg font-medium text-fg tracking-tight">
            {copy.models.reembedTitle}
          </h3>
          <p className="mt-1 text-sm text-fg-muted font-light leading-relaxed">
            {copy.models.reembedDescription}
          </p>
        </div>
        <button
          type="button"
          onClick={start}
          disabled={running}
          className="flex items-center justify-center gap-2 h-11 px-5 border border-success/70 bg-success/10 text-success text-[10px] font-bold uppercase tracking-widest hover:bg-success hover:text-success-fg rounded-button transition-colors disabled:opacity-60 self-start sm:self-auto whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[14px]">
            {running ? "sync" : "play_arrow"}
          </span>
          {running ? copy.models.runningBtn : copy.models.startBtn}
        </button>
      </div>

      {events.length > 0 ? (
        <div className="border border-border-subtle bg-surface rounded-card p-3 max-h-60 overflow-y-auto space-y-1 text-[11px] font-mono">
          {events.map((entry) => (
            <ReembedLine key={entry.id} event={entry.ev} />
          ))}
        </div>
      ) : null}

      {summary ? (
        <div className="mt-3 text-[10px] font-bold uppercase tracking-widest text-fg-secondary">
          {copy.models.summaryDone(summary.succeeded, summary.total, summary.failed)}
        </div>
      ) : null}
    </section>
  );
}

function ReembedLine({ event }: { event: ReembedEvent }) {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  switch (event.type) {
    case "source-start":
      return <div className="text-fg-muted">↻ {event.title}</div>;
    case "source-done":
      return (
        <div className="text-success">
          ✓ {event.sourceId.slice(0, 8)} · {copy.models.chunksCount(event.chunkCount)}
        </div>
      );
    case "source-error":
      return (
        <div className="text-danger">
          ✗ {event.sourceId.slice(0, 8)} · {event.error}
        </div>
      );
    case "fatal":
      return (
        <div className="text-danger font-bold">{copy.models.fatalErrorPrefix}: {event.error}</div>
      );
    case "summary":
      return null;
  }
}
