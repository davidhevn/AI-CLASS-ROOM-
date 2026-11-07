"use client";

import { createContext, type ReactNode, useContext } from "react";

export const SUPPORTED_LOCALES = ["vi", "en"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

type LocaleContextValue = {
  locale: Locale;
  isLoading: boolean;
  setLocale(locale: Locale): Promise<void>;
};

const DEFAULT_LOCALE_CONTEXT: LocaleContextValue = {
  locale: "vi",
  isLoading: false,
  async setLocale() {},
};

const LocaleContext = createContext<LocaleContextValue>(DEFAULT_LOCALE_CONTEXT);

export function LocaleProvider({
  value,
  children,
}: {
  value: LocaleContextValue;
  children: ReactNode;
}) {
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && SUPPORTED_LOCALES.includes(value as Locale);
}

export function browserLocale(): Locale {
  if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("en")) {
    return "en";
  }
  return "vi";
}

export function formatLocaleTag(locale: Locale): "vi-VN" | "en-US" {
  return locale === "en" ? "en-US" : "vi-VN";
}
