"use client";

import { Text, cn } from "@notebooklm/ui";
import {
  type DesignSystem,
  useTheme,
} from "@notebooklm/ui/components/ThemeProvider";
import { useLocale } from "@notebooklm/ui/contexts";
import { useEffect, useState } from "react";
import { getSettingsCopy, translateSettingsError } from "../../i18n/settings";
import { SettingsSection } from "./SettingsSection";

const THEME_META = [
  { id: "light" as const, icon: "light_mode" },
  { id: "dark" as const, icon: "dark_mode" },
  { id: "system" as const, icon: "computer" },
];

const DESIGN_SYSTEM_SWATCHES: Array<{
  id: DesignSystem;
  swatches: { canvas: string; surface: string; accent: string };
}> = [
  {
    id: "saigon",
    swatches: { canvas: "#071326", surface: "#112646", accent: "#0ea5ff" },
  },
  {
    id: "render",
    swatches: { canvas: "#ffffff", surface: "#f6f0ff", accent: "#8a05ff" },
  },
];

export function AppearanceView() {
  const { theme, setTheme, designSystem, setDesignSystem } = useTheme();
  const { locale, setLocale, isLoading: isLocaleLoading } = useLocale();
  const copy = getSettingsCopy(locale);
  const [mounted, setMounted] = useState(false);
  const [languageMessage, setLanguageMessage] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  useEffect(() => setMounted(true), []);

  async function handleLocaleChange(nextLocale: "vi" | "en") {
    if (nextLocale === locale) return;
    const prevCopy = getSettingsCopy(locale);
    setLanguageMessage(null);
    try {
      await setLocale(nextLocale);
      setLanguageMessage({
        tone: "ok",
        text: getSettingsCopy(nextLocale).language.saved,
      });
    } catch (error) {
      setLanguageMessage({
        tone: "error",
        text: `${prevCopy.language.saveFailed} ${translateSettingsError(error, locale)}`,
      });
    }
  }

  return (
    <SettingsSection
      tagline={copy.pages.appearance.tagline}
      title={copy.pages.appearance.title}
      description={copy.pages.appearance.description}
    >
      {/* Design system picker */}
      <div className="mb-12">
        <div className="flex items-center gap-3 mb-4">
          <Text variant="caption" tone="muted">
            {copy.appearance.designSystemHeading}
          </Text>
          <span className="h-px flex-1 bg-border-subtle" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {DESIGN_SYSTEM_SWATCHES.map((opt) => {
            const active = mounted && designSystem === opt.id;
            const dsCopy = copy.appearance.designSystems[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDesignSystem(opt.id)}
                className={cn(
                  "text-left p-6 border transition-colors rounded-card",
                  active
                    ? "border-fg-accent bg-accent-soft"
                    : "border-border-subtle hover:border-border-strong",
                )}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex gap-1.5">
                    {[
                      opt.swatches.canvas,
                      opt.swatches.surface,
                      opt.swatches.accent,
                    ].map((c, i) => (
                      <span
                        // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length swatch row
                        key={i}
                        className="block h-6 w-6 rounded-full border border-border-subtle"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                  {active ? (
                    <Text variant="caption" tone="success">
                      {copy.appearance.activeBadge}
                    </Text>
                  ) : null}
                </div>
                <p className="text-base font-medium text-fg mb-1">
                  {dsCopy.label}
                </p>
                <Text variant="caption" tone="muted" className="mb-3">
                  {dsCopy.tagline}
                </Text>
                <Text
                  variant="body"
                  tone="secondary"
                  className="text-sm font-light leading-relaxed"
                >
                  {dsCopy.description}
                </Text>
              </button>
            );
          })}
        </div>
      </div>

      {/* Theme tone picker */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <Text variant="caption" tone="muted">
            {copy.appearance.themeHeading}
          </Text>
          <span className="h-px flex-1 bg-border-subtle" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {THEME_META.map((opt) => {
            const active = mounted && theme === opt.id;
            const themeCopy = copy.appearance.themes[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={cn(
                  "text-left p-5 border transition-colors rounded-card",
                  active
                    ? "border-fg-accent bg-accent-soft"
                    : "border-border-subtle hover:border-border-strong",
                )}
              >
                <div className="flex items-center justify-between mb-3">
                  <span
                    className={cn(
                      "material-symbols-outlined text-[24px]",
                      active ? "text-fg" : "text-fg-muted",
                    )}
                  >
                    {opt.icon}
                  </span>
                  {active ? (
                    <Text variant="caption" tone="success">
                      {copy.appearance.activeBadge}
                    </Text>
                  ) : null}
                </div>
                <p className="text-sm font-medium text-fg mb-1">{themeCopy.label}</p>
                <Text
                  variant="body"
                  tone="muted"
                  className="text-xs font-light leading-relaxed"
                >
                  {themeCopy.description}
                </Text>
              </button>
            );
          })}
        </div>
      </div>

      <section className="mt-12 border-t border-border-subtle pt-8">
        <div className="flex items-center gap-3 mb-4">
          <Text variant="caption" tone="muted">
            {copy.language.title}
          </Text>
          <span className="h-px flex-1 bg-border-subtle" />
        </div>
        <p className="max-w-xl text-sm text-fg-muted leading-relaxed mb-4">
          {copy.language.description}
        </p>
        <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
          <legend className="sr-only">{copy.language.title}</legend>
          {([
            { id: "vi", label: copy.language.vietnamese, detail: "Tiếng Việt" },
            { id: "en", label: copy.language.english, detail: "English" },
          ] as const).map((option) => {
            const active = locale === option.id;
            return (
              <label
                key={option.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-card border p-4 text-left transition-colors has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
                  active
                    ? "border-fg-accent bg-accent-soft"
                    : "border-border-subtle hover:border-border-strong",
                )}
              >
                <input
                  type="radio"
                  name="app-locale"
                  value={option.id}
                  checked={active}
                  disabled={isLocaleLoading}
                  onChange={() => handleLocaleChange(option.id)}
                  className="sr-only"
                />
                <span>
                  <span className="block text-sm font-medium text-fg">{option.label}</span>
                  <span className="block mt-0.5 text-xs text-fg-muted">{option.detail}</span>
                </span>
                {active ? <span className="material-symbols-outlined text-fg-accent">check_circle</span> : null}
              </label>
            );
          })}
        </fieldset>
        {languageMessage ? (
          <p
            className={cn(
              "mt-3 text-xs",
              languageMessage.tone === "error" ? "text-danger" : "text-success",
            )}
            aria-live="polite"
          >
            {languageMessage.text}
          </p>
        ) : null}
      </section>
    </SettingsSection>
  );
}
