"use client";

import { Button, Pill, Spinner, Text, cn } from "@notebooklm/ui";
import { useLocale } from "@notebooklm/ui/contexts";
import { trpc } from "@notebooklm/ui/trpc/client";
import { useState } from "react";
import { getSettingsCopy, translateSettingsError } from "../../i18n/settings";
import { SettingsSection } from "./SettingsSection";

type CodingAgentMeta = {
  id: "claude-agent-sdk" | "codex-cli" | "copilot-cli";
  copyKey: "claude" | "codex" | "copilot";
  label: string;
  detectKey: "claude" | "codex" | "ghCopilot";
  installUrl: string;
  installCommand?: string;
  /** True for runtimes that ship as a stub but aren't usable end-to-end yet. */
  stub?: boolean;
};

const AGENTS: CodingAgentMeta[] = [
  {
    id: "claude-agent-sdk",
    copyKey: "claude",
    label: "Claude Code",
    detectKey: "claude",
    installUrl: "https://claude.ai/code",
  },
  {
    id: "codex-cli",
    copyKey: "codex",
    label: "OpenAI Codex",
    detectKey: "codex",
    installUrl: "https://github.com/openai/codex",
    installCommand: "npm i -g @openai/codex",
  },
  {
    id: "copilot-cli",
    copyKey: "copilot",
    label: "GitHub Copilot CLI",
    detectKey: "ghCopilot",
    installUrl: "https://docs.github.com/en/copilot/github-copilot-in-the-cli",
    installCommand: "gh extension install github/gh-copilot",
    stub: true,
  },
];

export function CodingAgentsView() {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const cfgQ = trpc.aiConfig.get.useQuery();
  const detectQ = trpc.runtimes.detectAvailable.useQuery(undefined, {
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const updateMut = trpc.aiConfig.update.useMutation();
  const utils = trpc.useUtils();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The active agent is whichever runtime sits at chat[0] when it
  // matches one of the coding-agent ids. The server stores this in
  // `preferences` (typed `unknown`); aiConfig.update accepts the
  // mirror-image `runtimePreferences` input. Anything that isn't a
  // coding-agent id (or empty) means chat routes through a regular
  // AI provider.
  const activeAgentId = (() => {
    const prefs = cfgQ.data?.preferences as
      | { chat?: unknown }
      | null
      | undefined;
    const raw = prefs?.chat;
    if (!Array.isArray(raw) || raw.length === 0) return null;
    const head = raw[0];
    return AGENTS.some((a) => a.id === head)
      ? (head as CodingAgentMeta["id"])
      : null;
  })();

  async function activate(id: CodingAgentMeta["id"]) {
    setError(null);
    setBusyId(id);
    try {
      // Same shape the onboarding step writes — keep "ai-sdk" as the
      // fallback so non-chat workloads (research, studio) still work
      // when the user has a regular AI provider configured.
      await updateMut.mutateAsync({
        runtimePreferences: { chat: [id, "ai-sdk"] },
      });
      await utils.aiConfig.get.invalidate();
    } catch (err) {
      setError(translateSettingsError(err, locale));
    } finally {
      setBusyId(null);
    }
  }

  async function clearAgent() {
    setError(null);
    setBusyId("__clear__");
    try {
      // Drop the coding-agent runtime — chat falls back to whatever
      // chatProvider/chatModel the user has saved.
      await updateMut.mutateAsync({
        runtimePreferences: { chat: ["ai-sdk"] },
      });
      await utils.aiConfig.get.invalidate();
    } catch (err) {
      setError(translateSettingsError(err, locale));
    } finally {
      setBusyId(null);
    }
  }

  const loading = cfgQ.isPending || detectQ.isPending;
  const activeAgent = activeAgentId
    ? AGENTS.find((agent) => agent.id === activeAgentId) ?? null
    : null;

  return (
    <SettingsSection
      tagline={
        activeAgentId
          ? `${copy.pages.agents.tagline} · ${copy.agents.activeTaglinePrefix}: ${
              AGENTS.find((a) => a.id === activeAgentId)?.label
            }`
          : copy.pages.agents.tagline
      }
      title={copy.pages.agents.title}
      description={copy.pages.agents.description}
    >
      {loading ? (
        <div className="py-20 text-center">
          <Spinner size={18} className="text-fg-muted" />
        </div>
      ) : (
        <div className="space-y-6">
          {activeAgent ? (
            <ActiveBanner
              agent={activeAgent}
              onClear={clearAgent}
              busy={busyId === "__clear__"}
            />
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {AGENTS.map((a) => {
              const probe = detectQ.data?.[a.detectKey];
              const detected = !!probe?.ok;
              const usable = detected && !a.stub;
              const active = activeAgentId === a.id;
              return (
                <AgentCard
                  key={a.id}
                  agent={a}
                  detected={detected}
                  usable={usable}
                  active={active}
                  busy={busyId === a.id}
                  probeVersion={probe?.ok ? probe.version : undefined}
                  probeError={
                    probe && !probe.ok ? probe.error : undefined
                  }
                  onActivate={() => activate(a.id)}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => detectQ.refetch()}
              disabled={detectQ.isFetching}
              className="uppercase tracking-widest text-[10px] font-bold"
            >
              <span className="material-symbols-outlined text-[14px]">
                {detectQ.isFetching ? "sync" : "refresh"}
              </span>
              {detectQ.isFetching ? copy.agents.recheckingBtn : copy.agents.recheckBtn}
            </Button>
            {error ? (
              <Text variant="caption" tone="danger">
                {error}
              </Text>
            ) : null}
          </div>
        </div>
      )}
    </SettingsSection>
  );
}

/* ------------------------------------------------------------------ */

function ActiveBanner({
  agent,
  onClear,
  busy,
}: {
  agent: CodingAgentMeta;
  onClear: () => void;
  busy: boolean;
}) {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  return (
    <div className="flex items-start justify-between gap-4 p-4 rounded-card border border-fg-accent/40 bg-accent-soft">
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-[20px] text-fg-accent mt-0.5">
          bolt
        </span>
        <div>
          <p className="text-sm font-medium text-fg">
            {copy.agents.activeBannerTitle(agent.label)}
          </p>
          <Text
            variant="body"
            tone="secondary"
            className="text-xs leading-relaxed mt-1"
          >
            {copy.agents.activeBannerDescription(agent.label)}
          </Text>
        </div>
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={onClear}
        disabled={busy}
        className="uppercase tracking-widest text-[10px] font-bold shrink-0"
      >
        {busy ? copy.agents.disablingBtn : copy.agents.useApiProviderBtn}
      </Button>
    </div>
  );
}

function AgentCard({
  agent,
  detected,
  usable,
  active,
  busy,
  probeVersion,
  probeError,
  onActivate,
}: {
  agent: CodingAgentMeta;
  detected: boolean;
  usable: boolean;
  active: boolean;
  busy: boolean;
  probeVersion?: string;
  probeError?: string;
  onActivate: () => void;
}) {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const itemCopy = copy.agents.items[agent.copyKey];
  return (
    <div
      className={cn(
        "rounded-card border p-5 flex flex-col gap-3 transition-colors",
        active
          ? "border-fg-accent bg-accent-soft"
          : usable
            ? "border-success/30 bg-success/5"
            : "border-border-subtle bg-surface",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-fg">{agent.label}</h3>
          <Text variant="body" tone="muted" className="text-xs mt-0.5">
            {itemCopy.tagline}
          </Text>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {active ? (
            <Pill tone="accent">
              <span className="material-symbols-outlined text-[10px]">
                check
              </span>
              {copy.agents.statusActive}
            </Pill>
          ) : detected ? (
            <Pill tone="success">
              <span className="material-symbols-outlined text-[10px]">
                check_circle
              </span>
              {copy.agents.statusDetected}
            </Pill>
          ) : (
            <Pill tone="neutral">{copy.agents.statusNotInstalled}</Pill>
          )}
          {agent.stub ? <Pill tone="warning">{copy.agents.statusUnsupported}</Pill> : null}
        </div>
      </div>

      <Text variant="body" tone="secondary" className="text-xs leading-relaxed">
        {itemCopy.notes}
      </Text>

      {probeVersion ? (
        <p className="text-[10px] font-mono text-success truncate">
          {probeVersion}
        </p>
      ) : null}

      {probeError ? (
        <div className="text-[11px] text-fg-muted space-y-1.5">
          <p className="leading-snug">{probeError}</p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={agent.installUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[10px] underline hover:text-fg"
            >
              {copy.agents.installGuideLink}
            </a>
            {agent.installCommand ? (
              <code className="text-[10px] font-mono bg-elevated px-1.5 py-0.5 rounded border border-border-subtle">
                {agent.installCommand}
              </code>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-auto pt-2">
        {active ? (
          <Text variant="caption" tone="accent">
            {copy.agents.activeForChatCaption}
          </Text>
        ) : (
          <Button
            variant={usable ? "primary" : "secondary"}
            size="sm"
            onClick={onActivate}
            disabled={!usable || busy}
            className="uppercase tracking-widest text-[10px] font-bold"
          >
            {busy
              ? copy.agents.activatingBtn
              : !detected
                ? copy.agents.installFirstBtn
                : agent.stub
                  ? copy.agents.comingSoonBtn
                  : copy.agents.useThisAgentBtn}
          </Button>
        )}
      </div>
    </div>
  );
}
