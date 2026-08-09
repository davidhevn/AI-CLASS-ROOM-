/** Browser-only helpers: refresh via same-origin route (never InsForge cross-origin). */

import { isAccessTokenExpiring } from "@/lib/auth/access-token";

export function readAccessTokenCookie(): string | null {
  if (typeof document === "undefined") return null;
  const raw = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith("insforge_access_token="))
    ?.split("=")
    .slice(1)
    .join("=");
  return raw ? decodeURIComponent(raw) : null;
}

export function readAccessTokenSubject(token: string | null): string | null {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "=",
    );
    const json = JSON.parse(atob(padded)) as { sub?: string };
    return typeof json.sub === "string" ? json.sub : null;
  } catch {
    return null;
  }
}

/**
 * Ensure a usable access token using only `/api/auth/refresh` on this origin.
 * Avoids InsForge `/api/auth/refresh` which 401s without InsForge-domain cookies.
 */
export async function ensureBrowserAccessToken(): Promise<string | null> {
  const current = readAccessTokenCookie();
  if (current && !isAccessTokenExpiring(current, 90)) {
    return current;
  }

  try {
    const res = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const body = (await res.json().catch(() => null)) as {
        accessToken?: string;
      } | null;
      if (body?.accessToken) return body.accessToken;
    }
  } catch {
    /* ignore network errors; fall back to cookie */
  }

  const after = readAccessTokenCookie();
  if (after && !isAccessTokenExpiring(after, 0)) return after;
  return null;
}
