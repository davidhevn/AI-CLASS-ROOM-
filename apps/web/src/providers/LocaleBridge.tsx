"use client";

import {
  LocaleProvider,
  browserLocale,
  isLocale,
  type Locale,
  useAuth,
} from "@notebooklm/ui/contexts";
import { trpc } from "@notebooklm/ui/trpc/client";
import { type ReactNode, useEffect, useState } from "react";

function savedLocale(preferences: unknown): Locale | null {
  const raw = preferences as { locale?: unknown } | null;
  const candidate = raw?.locale;
  return isLocale(candidate) ? candidate : null;
}

const LOCALE_STORAGE_KEY = "ai-class-room-locale";

function localLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : browserLocale();
  } catch {
    return browserLocale();
  }
}

function persistLocalLocale(nextLocale: Locale) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function LocaleBridge({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const configQ = trpc.aiConfig.get.useQuery(undefined, {
    enabled: auth.status === "authenticated",
  });
  const update = trpc.aiConfig.update.useMutation();
  const [locale, setCurrentLocale] = useState<Locale>("vi");

  useEffect(() => {
    setCurrentLocale(localLocale());
    function handleStorage(event: StorageEvent) {
      if (event.key === LOCALE_STORAGE_KEY && isLocale(event.newValue)) {
        setCurrentLocale(event.newValue);
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    if (auth.status === "unauthenticated") {
      setCurrentLocale(localLocale());
      return;
    }
    if (auth.status === "authenticated" && configQ.data) {
      const resolved = savedLocale(configQ.data.preferences) ?? localLocale();
      setCurrentLocale(resolved);
      persistLocalLocale(resolved);
    }
  }, [auth.status, configQ.data]);

  useEffect(() => {
    document.documentElement.lang = locale;
    const skipLink = document.querySelector<HTMLAnchorElement>('a[href="#main-content"]');
    if (skipLink) {
      skipLink.textContent = locale === "en" ? "Skip to main content" : "Chuyển đến nội dung chính";
    }
  }, [locale]);

  async function setLocale(nextLocale: Locale) {
    if (nextLocale === locale) return;
    const previousLocale = locale;
    setCurrentLocale(nextLocale);
    persistLocalLocale(nextLocale);
    if (auth.status !== "authenticated") return;
    try {
      await update.mutateAsync({ locale: nextLocale });
      await configQ.refetch();
    } catch (error) {
      setCurrentLocale(previousLocale);
      persistLocalLocale(previousLocale);
      throw error;
    }
  }

  return (
    <LocaleProvider
      value={{
        locale,
        setLocale,
        isLoading: auth.status === "authenticated" && configQ.isPending,
      }}
    >
      {children}
    </LocaleProvider>
  );
}
