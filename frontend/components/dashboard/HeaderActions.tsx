"use client";

import { ThemeToggle } from "@/components/theme-toggle";

export function HeaderActions({ children }: { children?: React.ReactNode }) {
  return (
    <div className="db-header-actions">
      <ThemeToggle className="theme-toggle--header" />
      {children}
    </div>
  );
}
