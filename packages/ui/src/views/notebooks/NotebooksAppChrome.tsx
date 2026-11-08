"use client";

import { ThemeToggle } from "@notebooklm/ui/components/ThemeToggle";
import { Link, useAuth, useLocale, useRouter } from "@notebooklm/ui/contexts";
import { BrandLogo } from "../../components/BrandLogo";

/**
 * Top-bar chrome for the /notebooks page.
 *
 * Composed externally by the host layout (web's notebooks page renders
 * this above NotebooksView; the desktop app renders the AppDock at the
 * bottom instead and skips this entirely). Keeps NotebooksView itself
 * focused on the notebooks list — chrome is the layout's job.
 */
export function NotebooksAppChrome() {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const user = auth.user;
  if (!user) return null;

  return (
    <header className="relative z-20 border-b border-border-subtle">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 h-24 flex items-center justify-between gap-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 min-w-0"
          aria-label="AI Class Room"
        >
          <span className="sm:hidden">
            <BrandLogo variant="horizontal" size={48} />
          </span>
          <span className="hidden sm:inline-flex">
            <BrandLogo variant="horizontal" size={72} />
          </span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="hidden md:inline text-xs text-fg-muted font-mono uppercase tracking-wider truncate max-w-[200px]">
            {user.email}
          </span>
          <Link
            href="/settings"
            title={en ? "Settings" : "Cài đặt"}
            aria-label={en ? "Settings" : "Cài đặt"}
            className="text-fg-muted hover:text-fg transition-colors flex items-center"
          >
            <span className="material-symbols-outlined text-[20px]">
              settings
            </span>
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => auth.signOut().then(() => router.push("/"))}
            className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-fg-muted hover:text-fg transition-colors whitespace-nowrap"
          >
            {en ? "Sign out" : "Đăng xuất"}
          </button>
        </div>
      </div>
    </header>
  );
}
