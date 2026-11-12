"use client";

import { ThemeToggle } from "@notebooklm/ui/components/ThemeToggle";
import {
  getAuthRole,
  Link,
  useAuth,
  useLocale,
  useRouter,
} from "@notebooklm/ui/contexts";
import { BrandLogo } from "../../components/BrandLogo";

/**
 * Top-bar chrome for the teacher / student portal headers.
 */
export function NotebooksAppChrome() {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const user = auth.user;
  if (!user) return null;

  const role = getAuthRole(user);
  const dashboardHref = role === "student" ? "/student" : "/teacher";
  const roleLabel =
    role === "student"
      ? en
        ? "Student"
        : "Sinh viên"
      : role === "admin"
        ? "Admin"
        : en
          ? "Teacher"
          : "Giáo viên";

  return (
    <header className="relative z-20 border-b border-border-subtle">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 h-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={dashboardHref}
            className="flex items-center gap-2.5 min-w-0"
            aria-label="AI Class Room"
          >
            <span className="sm:hidden">
              <BrandLogo variant="horizontal" size={48} />
            </span>
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="horizontal" size={64} />
            </span>
          </Link>
          <span
            className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
              role === "student"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                : "bg-accent-soft text-fg-accent border-accent/25"
            }`}
          >
            <span className="material-symbols-outlined text-[13px]">
              {role === "student" ? "school" : "co_present"}
            </span>
            {roleLabel}
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="hidden md:inline text-xs text-fg-muted font-mono uppercase tracking-wider truncate max-w-[200px]">
            {user.name || user.email}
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
