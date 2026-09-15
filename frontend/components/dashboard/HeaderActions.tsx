"use client";

import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";

export function HeaderActions({ children }: { children?: React.ReactNode }) {
  return (
    <div className="db-header-actions" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
      <NotificationDropdown />
      <ThemeToggle className="theme-toggle--header" />
      {children}
    </div>
  );
}
