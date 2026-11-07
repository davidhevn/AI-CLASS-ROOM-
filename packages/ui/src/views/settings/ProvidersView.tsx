"use client";

import type { AppRouter } from "@notebooklm/server";
import { Link } from "@notebooklm/ui/contexts";
import { trpc } from "@notebooklm/ui/trpc/client";
import type { inferRouterOutputs } from "@trpc/server";
import { useState } from "react";
import { settingsCopy, translateSettingsError } from "../../i18n/settings";
import { SettingsSection } from "./SettingsSection";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type ProviderCatalog = RouterOutputs["provider"]["catalog"][number];
type CredentialRow = RouterOutputs["provider"]["list"][number];

export function ProvidersView() {
  const catalogQ = trpc.provider.catalog.useQuery();
  const listQ = trpc.provider.list.useQuery();
  const aiConfigQ = trpc.aiConfig.get.useQuery();
  const [editing, setEditing] = useState<string | null>(null);
  const utils = trpc.useUtils();

  const catalog = catalogQ.data ?? [];
  const credentials = listQ.data ?? [];
  const credentialByProvider = new Map(credentials.map((c) => [c.provider, c]));
  const isOnboarded = !!aiConfigQ.data?.isOnboarded;

  return (
    <SettingsSection
      tagline={`${settingsCopy.pages.providers.tagline} · ${catalog.length} khả dụng`}
      title={settingsCopy.pages.providers.title}
      description={settingsCopy.pages.providers.description}
    >
      {!aiConfigQ.isLoading && !isOnboarded ? (
        <div className="mb-6 border border-warning/40 bg-warning/5 rounded-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div className="space-y-1">
            <p className="font-medium text-warning">
              Hoàn tất thiết lập AI để sử dụng lớp học của bạn
            </p>
            <p className="text-xs text-fg-secondary">
              {credentials.length > 0
                ? "Bạn đã lưu khóa API. Tiếp theo, hãy chọn mô hình trò chuyện và embedding trong mục Mô hình."
                : "Hãy thêm khóa API bên dưới, sau đó chọn mô hình đang sử dụng trong mục Mô hình; hoặc dùng Trình hướng dẫn thiết lập."}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 border border-border-strong hover:border-fg rounded-button text-[10px] font-bold uppercase tracking-widest text-fg-secondary hover:text-fg transition-colors"
            >
              Hướng dẫn thiết lập
            </Link>
            <Link
              href="/settings/models"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 border border-warning/60 bg-warning/15 hover:bg-warning hover:text-canvas rounded-button text-[10px] font-bold uppercase tracking-widest text-warning transition-colors"
            >
              Chọn mô hình →
            </Link>
          </div>
        </div>
      ) : null}
      {catalogQ.isLoading || listQ.isLoading ? (
        <Loading />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {catalog.map((p) => {
            const saved = credentialByProvider.get(p.id);
            const isOpen = editing === p.id;
            return (
              <ProviderCard
                key={p.id}
                provider={p}
                saved={saved}
                isOpen={isOpen}
                onToggle={() => setEditing(isOpen ? null : p.id)}
                onClose={() => setEditing(null)}
                onChange={() => {
                  utils.provider.list.invalidate();
                  utils.aiConfig.get.invalidate();
                }}
              />
            );
          })}
        </div>
      )}
    </SettingsSection>
  );
}

/* ------------------------------------------------------------------ */

function Loading() {
  return (
    <div className="py-20 text-center text-[10px] font-bold uppercase tracking-widest text-fg-muted">
      {settingsCopy.common.loading}
    </div>
  );
}

function ProviderCard({
  provider,
  saved,
  isOpen,
  onToggle,
  onClose,
  onChange,
}: {
  provider: ProviderCatalog;
  saved: CredentialRow | undefined;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onChange: () => void;
}) {
  const status = saved?.validationStatus;
  const statusBadge = (() => {
    if (!saved) return null;
    if (status === "ok")
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-success">
          <span className="material-symbols-outlined text-[12px]">
            check_circle
          </span>
          Đã kết nối
        </span>
      );
    if (status === "invalid")
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-danger">
          <span className="material-symbols-outlined text-[12px]">error</span>
          Không hợp lệ
        </span>
      );
    return (
      <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
        Đã lưu · chưa kiểm tra
      </span>
    );
  })();

  return (
    <div
      className={`border bg-surface rounded-card transition-colors ${
        isOpen
          ? "border-fg col-span-full"
          : "border-border-subtle hover:border-border-strong"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-4 flex items-center gap-3 text-left"
      >
        <ProviderLogo src={provider.logo} alt={provider.label} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium text-fg truncate">{provider.label}</h3>
            {provider.selfHostedOnly ? (
              <span className="text-[9px] uppercase tracking-widest font-bold px-1.5 py-0.5 border border-warning/40 text-warning flex-shrink-0">
                Tự lưu trữ
              </span>
            ) : null}
          </div>
          <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-fg-muted">
            {provider.authType === "none" ? (
              <span className="inline-flex items-center gap-1 text-success">
                <span className="material-symbols-outlined text-[12px]">
                  check_circle
                </span>
                Tích hợp sẵn · không cần thiết lập
              </span>
            ) : saved ? (
              statusBadge
            ) : (
              <span className="inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[12px]">
                  add
                </span>
                Thêm thông tin xác thực
              </span>
            )}
          </div>
        </div>
      </button>
      {isOpen && provider.authType === "none" ? (
        <BuiltInInfo provider={provider} onClose={onClose} />
      ) : isOpen ? (
        <CredentialForm
          provider={provider}
          saved={saved}
          onClose={onClose}
          onChange={onChange}
        />
      ) : null}
    </div>
  );
}

/**
 * Card body shown when a `authType: "none"` provider is opened. There's
 * nothing to configure -- it just describes what the provider does and
 * why no key is needed.
 */
function BuiltInInfo({
  provider,
  onClose,
}: {
  provider: ProviderCatalog;
  onClose: () => void;
}) {
  const embedModelCount = provider.models.filter((m) =>
    m.capabilities.includes("embed"),
  ).length;
  return (
    <div className="p-5 border-t border-border-subtle space-y-3 bg-accent-soft text-sm text-fg-secondary">
      <p>
        Chạy mô hình sentence-transformers ONNX ngay trong ứng dụng — không cần
        API key, GPU, Docker hay cài Ollama. Mô hình chỉ tải một lần khi dùng
        đầu tiên và sau đó được lưu cục bộ để dùng ngoại tuyến.
      </p>
      <p className="text-xs text-fg-muted">
        Chọn một trong {embedModelCount} mô hình tích hợp ở mục Mô hình để bắt
        đầu dùng {provider.label}. Mô hình mặc định hoạt động tốt trên CPU của
        hầu hết máy tính xách tay.
      </p>
      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center justify-center w-11 h-11 border border-transparent text-fg-muted hover:text-fg transition-colors"
          aria-label={settingsCopy.common.close}
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CredentialForm({
  provider,
  saved,
  onClose,
  onChange,
}: {
  provider: ProviderCatalog;
  saved: CredentialRow | undefined;
  onClose: () => void;
  onChange: () => void;
}) {
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(
    saved?.baseUrl ?? provider.defaultBaseUrl ?? "",
  );
  const [organization, setOrganization] = useState(saved?.organization ?? "");
  const [testResult, setTestResult] = useState<
    { kind: "ok"; latencyMs: number } | { kind: "error"; error: string } | null
  >(null);

  const upsert = trpc.provider.upsert.useMutation();
  const remove = trpc.provider.delete.useMutation();
  const test = trpc.provider.test.useMutation();

  const showApiKeyInput = provider.authType !== "base_url_only";
  const showBaseUrlInput =
    provider.baseUrlRequired || provider.authType !== "api_key";
  const showOrg = provider.id === "openai";

  const testKind: "chat" | "embed" = provider.models.some((m) =>
    m.capabilities.includes("chat"),
  )
    ? "chat"
    : "embed";
  const testModel = provider.models.find((m) =>
    m.capabilities.includes(testKind),
  );
  const testDim = testModel?.embedDim;

  async function handleSave() {
    setTestResult(null);
    await upsert.mutateAsync({
      provider: provider.id,
      label: "default",
      apiKey: apiKey.trim() || undefined,
      baseUrl: baseUrl.trim() || undefined,
      organization: organization.trim() || undefined,
    });
    setApiKey("");
    onChange();
  }

  async function handleTest() {
    setTestResult(null);
    if (!testModel) {
      setTestResult({
        kind: "error",
        error: "Nhà cung cấp này chưa có mô hình nào được đăng ký.",
      });
      return;
    }
    try {
      const result = await test.mutateAsync({
        credentialId: saved?.id,
        provider: !saved ? provider.id : undefined,
        apiKey: !saved ? apiKey.trim() || undefined : undefined,
        baseUrl: !saved ? baseUrl.trim() || undefined : undefined,
        kind: testKind,
        model: testModel.id,
        dim: testDim,
      });
      if (result.ok) {
        setTestResult({ kind: "ok", latencyMs: result.latencyMs });
      } else {
        setTestResult({ kind: "error", error: result.error });
      }
      onChange();
    } catch (err) {
      setTestResult({
        kind: "error",
        error: translateSettingsError(err),
      });
    }
  }

  async function handleDelete() {
    if (!saved) return;
    if (!confirm(`Xoá thông tin xác thực của ${provider.label}?`)) return;
    await remove.mutateAsync({ id: saved.id });
    onChange();
    onClose();
  }

  return (
    <div className="p-5 border-t border-border-subtle space-y-4 bg-accent-soft">
      {showApiKeyInput ? (
        <Field
          label="API Key"
          docsUrl={provider.apiKeyDocsUrl ?? undefined}
          docsLabel="Lấy khóa API"
        >
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder={
              saved?.hasKey
                ? "•••••••••••••••• — nhập khóa mới để thay thế"
                : "Dán khóa API của bạn"
            }
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="w-full h-11 bg-surface border border-border-subtle rounded-input px-4 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:border-fg-accent transition-colors"
          />
        </Field>
      ) : null}

      {showBaseUrlInput ? (
        <Field
          label={`Base URL${provider.baseUrlRequired ? " — bắt buộc" : " — không bắt buộc"}`}
        >
          <input
            type="url"
            placeholder={
              provider.baseUrlPlaceholder ??
              provider.defaultBaseUrl ??
              "https://..."
            }
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="w-full h-11 bg-surface border border-border-subtle rounded-input px-4 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:border-fg-accent transition-colors"
          />
        </Field>
      ) : null}

      {showOrg ? (
        <Field label="Tổ chức — không bắt buộc">
          <input
            type="text"
            placeholder="org-..."
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            className="w-full h-11 bg-surface border border-border-subtle rounded-input px-4 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:border-fg-accent transition-colors"
          />
        </Field>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSave}
          disabled={upsert.isPending}
          className="flex items-center justify-center gap-2 h-11 px-5 border border-success/70 bg-success/10 text-success text-[10px] font-bold uppercase tracking-widest hover:bg-success hover:text-success-fg transition-colors disabled:opacity-60 rounded-button"
        >
          <span className="material-symbols-outlined text-[14px]">save</span>
          {upsert.isPending ? settingsCopy.common.saving : settingsCopy.common.save}
        </button>
        <button
          type="button"
          onClick={handleTest}
          disabled={test.isPending || (!saved && !apiKey.trim())}
          className="flex items-center justify-center gap-2 h-11 px-5 border border-border-strong hover:border-fg text-fg-secondary text-[10px] font-bold uppercase tracking-widest transition-colors disabled:opacity-50 rounded-button"
        >
          <span className="material-symbols-outlined text-[14px]">bolt</span>
          {test.isPending ? "Đang kiểm tra" : "Kiểm tra kết nối"}
        </button>
        {saved ? (
          <button
            type="button"
            onClick={handleDelete}
            disabled={remove.isPending}
            className="flex items-center justify-center gap-2 h-11 px-5 border border-danger/40 hover:border-danger text-danger text-[10px] font-bold uppercase tracking-widest transition-colors disabled:opacity-60 ml-auto rounded-button"
          >
            <span className="material-symbols-outlined text-[14px]">
              delete
            </span>
            Xoá
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="flex items-center justify-center w-11 h-11 border border-transparent text-fg-muted hover:text-fg transition-colors"
          aria-label={settingsCopy.common.close}
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      {testResult ? (
        <div
          className={`px-4 py-3 border text-[11px] font-mono ${
            testResult.kind === "ok"
              ? "border-success/40 bg-success/5 text-success"
              : "border-danger/40 bg-danger/5 text-danger"
          }`}
        >
          {testResult.kind === "ok"
            ? `✓ Kết nối thành công · ${testResult.latencyMs}ms`
            : `✗ ${translateSettingsError(testResult.error)}`}
        </div>
      ) : upsert.isError ? (
        <div className="px-4 py-3 border border-danger/40 bg-danger/5 text-danger text-[11px] font-mono">
          ✗ {translateSettingsError(upsert.error)}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Provider logo tile — pinned to a white background regardless of pack /
 * tone. Many provider SVGs use `fill="currentColor"` (openai, ollama,
 * groq), which means they inherit the surrounding text color and vanish
 * on dark surfaces. Forcing a white tile + black text keeps every logo
 * legible without per-logo special-casing.
 */
function ProviderLogo({ src, alt }: { src: string; alt: string }) {
  return (
    <div
      className="w-10 h-10 flex items-center justify-center flex-shrink-0 p-1.5 rounded border border-border-subtle"
      style={{ background: "#ffffff", color: "#0d0d0d" }}
    >
      {/* biome-ignore lint/performance/noImgElement: SVG logo, next/image overhead unwarranted */}
      <img src={src} alt={alt} className="w-full h-full" />
    </div>
  );
}

function Field({
  label,
  docsUrl,
  docsLabel,
  children,
}: {
  label: string;
  docsUrl?: string;
  docsLabel?: string;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: input is passed via children, biome can't see through it
    <label className="block">
      <span className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
          {label}
        </span>
        {docsUrl ? (
          <a
            href={docsUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-[10px] font-bold uppercase tracking-widest text-fg-accent hover:underline inline-flex items-center gap-1"
          >
            {docsLabel ?? "Tài liệu"}
            <span className="material-symbols-outlined text-[12px]">
              open_in_new
            </span>
          </a>
        ) : null}
      </span>
      {children}
    </label>
  );
}
