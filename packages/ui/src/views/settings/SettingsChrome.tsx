"use client";

import { ThemeToggle } from "@notebooklm/ui/components/ThemeToggle";
import { Link, useAuth, useLocale, useRouter } from "@notebooklm/ui/contexts";
import { BrandLogo } from "../../components/BrandLogo";
import { getSettingsCopy } from "../../i18n/settings";

/**
 * Top-bar chrome shared by every page under `/settings/*`. Mirrors the
 * notebooks dashboard header so navigating between Library and Settings
 * feels like one app.
 */
export function SettingsChrome() {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const user = auth.user;
  if (!user) return null;

  return (
    <header className="relative z-20 border-b border-border-subtle">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-4 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 min-w-0" aria-label="AI Class Room">
            <BrandLogo variant="horizontal" size="sm" />
          </Link>
          <span className="hidden sm:inline-block h-4 w-px bg-border-subtle" />
          <Link
            href={user.role === "student" ? "/student" : "/teacher"}
            className="hidden sm:inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-fg-muted hover:text-fg transition-colors"
          >
            <span className="material-symbols-outlined text-[14px]">
              arrow_back
            </span>
            {copy.chrome.library}
          </Link>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="hidden md:inline text-xs text-fg-muted font-mono uppercase tracking-wider truncate max-w-[200px]">
            {user.email}
          </span>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => auth.signOut().then(() => router.push("/"))}
            className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-fg-muted hover:text-fg transition-colors whitespace-nowrap"
          >
            {copy.chrome.signOut}
          </button>
        </div>
      </div>
    </header>
  );
}
