"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { inferRouterOutputs } from "@trpc/server";
import { useEffect, useState } from "react";
import type { AppRouter } from "@notebooklm/server";
import { trpc } from "@notebooklm/ui/trpc/client";
import { SettingsSection } from "./SettingsSection";
import { useLocale } from "@notebooklm/ui/contexts";
import { getSettingsCopy, translateSettingsError } from "../../i18n/settings";

/**
 * Settings → Web Search.
 *
 * Renders one row per provider. Each row carries:
 *   - drag handle (⠿) for reordering the fallback chain
 *   - enable/disable toggle (independent of credential state)
 *   - configured-state badge (saved key, env fallback, or unset)
 *   - inline editor with the dynamic field set the descriptor declared
 *   - Test + Save buttons, with latency + sample title on success
 *
 * Adding a new provider in `packages/core/src/search/` is zero UI
 * change — the component iterates the descriptor's `fields` array and
 * renders the right input per `key` + `type`.
 */

type RouterOutputs = inferRouterOutputs<AppRouter>;
type ListResponse = RouterOutputs["searchConfig"]["list"];
type ProviderRow = ListResponse["providers"][number];

export function WebSearchView() {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const listQ = trpc.searchConfig.list.useQuery();
  const utils = trpc.useUtils();

  const [order, setOrder] = useState<string[]>([]);
  // Sync local DnD state when the server payload arrives or refetches.
  useEffect(() => {
    if (listQ.data?.order) setOrder(listQ.data.order);
  }, [listQ.data?.order]);

  const setOrderMut = trpc.searchConfig.setOrder.useMutation({
    onSuccess: () => utils.searchConfig.list.invalidate(),
  });
  const setEnabledMut = trpc.searchConfig.setEnabled.useMutation({
    onSuccess: () => utils.searchConfig.list.invalidate(),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = order.indexOf(active.id as string);
    const newIndex = order.indexOf(over.id as string);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(order, oldIndex, newIndex);
    setOrder(next); // optimistic
    setOrderMut.mutate({
      order: next as ("exa" | "tavily" | "searxng")[],
    });
  };

  const providers = listQ.data?.providers ?? [];
  // Render in the user's saved order; unknown ids fall to the end.
  const sorted = [...providers].sort((a, b) => {
    const ai = order.indexOf(a.id);
    const bi = order.indexOf(b.id);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  });

  const enabledAndConfigured = sorted.filter(
    (p) =>
      p.enabled &&
      ((p.configured?.hasKey ?? false) ||
        p.envFallback.apiKey ||
        !!p.configured?.baseUrl ||
        p.envFallback.baseUrl),
  );

  return (
    <SettingsSection
      tagline={copy.pages.search.tagline}
      title={copy.pages.search.title}
      description={copy.pages.search.description}
    >
      {listQ.isLoading ? (
        <Loading />
      ) : (
        <>
          {enabledAndConfigured.length === 0 ? (
            <ZeroProvidersBanner />
          ) : null}

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={order} strategy={verticalListSortingStrategy}>
              <div className="flex flex-col gap-3">
                {sorted.map((p) => (
                  <SortableProviderRow
                    key={p.id}
                    row={p}
                    onToggleEnabled={(next) =>
                      setEnabledMut.mutate({ provider: p.id, enabled: next })
                    }
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </>
      )}
    </SettingsSection>
  );
}

/* ------------------------------------------------------------------ */
/*  Single sortable row + inline editor                                 */
/* ------------------------------------------------------------------ */

function SortableProviderRow({
  row,
  onToggleEnabled,
}: {
  row: ProviderRow;
  onToggleEnabled: (next: boolean) => void;
}) {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: row.id });

  const [open, setOpen] = useState(false);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  const localizedDescription =
    copy.search.providerDescriptions[row.id] ?? row.descriptor.description;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="border border-border-subtle bg-surface rounded-card"
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={copy.search.dragAriaLabel(row.descriptor.label)}
          className="cursor-grab active:cursor-grabbing text-fg-muted hover:text-fg-secondary"
        >
          <span className="material-symbols-outlined text-[18px]">
            drag_indicator
          </span>
        </button>

        <Toggle
          checked={row.enabled}
          onChange={onToggleEnabled}
          ariaLabel={copy.search.toggleAriaLabel(row.descriptor.label)}
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-sm font-medium text-fg">
              {row.descriptor.label}
            </span>
            <ConfiguredBadge row={row} />
          </div>
          <p className="text-xs text-fg-muted truncate">
            {localizedDescription}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="text-[10px] font-bold uppercase tracking-widest text-fg-secondary hover:text-fg px-3 py-1.5 border border-border-subtle hover:border-border-strong rounded-button transition-colors"
        >
          {open ? copy.common.close : row.configured ? copy.common.edit : copy.common.configure}
        </button>
      </div>

      {open ? <ProviderEditor row={row} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function ConfiguredBadge({ row }: { row: ProviderRow }) {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  if (row.configured?.hasKey || row.configured?.baseUrl) {
    return (
      <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-success">
        <span className="material-symbols-outlined text-[11px]">
          check_circle
        </span>
        {copy.search.badgeSaved}
      </span>
    );
  }
  if (row.envFallback.apiKey || row.envFallback.baseUrl) {
    return (
      <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-info">
        <span className="material-symbols-outlined text-[11px]">terminal</span>
        {copy.search.badgeEnv}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-fg-muted">
      <span className="material-symbols-outlined text-[11px]">close</span>
      {copy.search.badgeNotConfigured}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Inline editor — credentials form + Test + Save                      */
/* ------------------------------------------------------------------ */

function ProviderEditor({
  row,
  onClose,
}: {
  row: ProviderRow;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const utils = trpc.useUtils();
  const [draft, setDraft] = useState<{ apiKey: string; baseUrl: string }>({
    apiKey: "",
    baseUrl: row.configured?.baseUrl ?? "",
  });
  const [testResult, setTestResult] = useState<
    | { ok: true; latencyMs: number; sample: { url: string; title: string } }
    | { ok: false; error: string }
    | null
  >(null);

  const upsertMut = trpc.searchConfig.upsertCredential.useMutation({
    onSuccess: () => {
      utils.searchConfig.list.invalidate();
      onClose();
    },
  });
  const deleteMut = trpc.searchConfig.deleteCredential.useMutation({
    onSuccess: () => {
      utils.searchConfig.list.invalidate();
      onClose();
    },
  });
  const testMut = trpc.searchConfig.testConnection.useMutation({
    onSuccess: (data) => setTestResult(data),
  });

  return (
    <div className="border-t border-border-subtle bg-accent-soft px-4 py-4 space-y-3">
      {row.descriptor.fields.map((f) => {
        const localizedLabel = copy.search.fieldLabels[f.key] ?? f.label;
        const localizedHint =
          copy.search.fieldHints[`${row.id}_${f.key}`] ?? f.hint;
        return (
          <label key={f.key} className="block">
            <div className="text-[10px] font-bold uppercase tracking-widest text-fg-secondary mb-1">
              {localizedLabel}
              {f.required ? <span className="text-danger ml-1">*</span> : null}
            </div>
            <input
              type={f.type ?? "text"}
              placeholder={
                f.key === "apiKey" && row.configured?.hasKey
                  ? row.configured.maskedKey
                  : f.placeholder
              }
              value={f.key === "apiKey" ? draft.apiKey : draft.baseUrl}
              onChange={(e) =>
                setDraft((d) => ({ ...d, [f.key]: e.target.value }))
              }
              className="w-full bg-surface border border-border-subtle rounded-input px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:border-fg-accent focus:outline-none"
            />
            {localizedHint ? (
              <p className="text-[11px] text-fg-muted mt-1">{localizedHint}</p>
            ) : null}
          </label>
        );
      })}

      {testResult ? (
        <div
          className={`text-xs p-3 border rounded-card ${
            testResult.ok
              ? "border-success/40 bg-success/10 text-success"
              : "border-danger/40 bg-danger/10 text-danger"
          }`}
        >
          {testResult.ok ? (
            <>
              <div className="font-medium mb-1">
                {copy.search.sampleResultPrefix(testResult.latencyMs)}
              </div>
              <div className="font-mono text-[11px] truncate">
                {testResult.sample.title}
              </div>
            </>
          ) : (
            <>
              <div className="font-medium mb-1">{copy.search.testFailedTitle}</div>
              <div className="font-mono text-[11px]">
                {translateSettingsError(testResult.error, locale)}
              </div>
            </>
          )}
        </div>
      ) : null}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() =>
            testMut.mutate({
              provider: row.id,
              apiKey: draft.apiKey || undefined,
              baseUrl: draft.baseUrl || undefined,
            })
          }
          disabled={testMut.isPending}
          className="text-[10px] font-bold uppercase tracking-widest px-3 py-2 border border-border-subtle hover:border-border-strong text-fg-secondary hover:text-fg rounded-button transition-colors disabled:opacity-50"
        >
          {testMut.isPending ? copy.search.testingBtn : copy.search.testConnectionBtn}
        </button>
        <button
          type="button"
          onClick={() =>
            upsertMut.mutate({
              provider: row.id,
              apiKey: draft.apiKey || undefined,
              baseUrl: draft.baseUrl || undefined,
            })
          }
          disabled={upsertMut.isPending}
          className="text-[10px] font-bold uppercase tracking-widest px-3 py-2 bg-fg text-fg-inverted hover:bg-fg-secondary rounded-button transition-colors disabled:opacity-50"
        >
          {upsertMut.isPending ? copy.search.savingBtn : copy.common.save}
        </button>
        {row.configured ? (
          <button
            type="button"
            onClick={() => {
              if (confirm(copy.search.confirmDelete(row.descriptor.label))) {
                deleteMut.mutate({ provider: row.id });
              }
            }}
            disabled={deleteMut.isPending}
            className="text-[10px] font-bold uppercase tracking-widest px-3 py-2 text-danger hover:underline ml-auto disabled:opacity-50"
          >
            {copy.common.delete}
          </button>
        ) : null}
      </div>

      <p className="text-[11px] text-fg-muted">
        {copy.search.needHelpPrefix}{" "}
        <a
          href={row.descriptor.homepage}
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-fg"
        >
          {row.descriptor.homepage}
        </a>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Bits and pieces                                                     */
/* ------------------------------------------------------------------ */

function Toggle({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`shrink-0 relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
        checked ? "bg-success" : "bg-border-strong"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function ZeroProvidersBanner() {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  return (
    <div className="mb-6 p-4 border border-warning/40 bg-warning/10 text-warning rounded-card">
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-[20px] mt-0.5">
          warning
        </span>
        <div className="text-sm">
          <div className="font-medium mb-1">
            {copy.search.zeroProvidersTitle}
          </div>
          <p className="text-xs leading-relaxed">
            {copy.search.zeroProvidersDescription}
          </p>
        </div>
      </div>
    </div>
  );
}

function Loading() {
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  return (
    <div className="py-20 text-center text-[10px] font-bold uppercase tracking-widest text-fg-muted">
      {copy.common.loading}
    </div>
  );
}
