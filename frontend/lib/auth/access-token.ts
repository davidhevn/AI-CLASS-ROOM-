/** Shared helpers for reading / refreshing InsForge access tokens. */

function decodeJwtExp(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const json = JSON.parse(atob(padded)) as { exp?: number };
    return typeof json.exp === "number" ? json.exp : null;
  } catch {
    return null;
  }
}

/** True when token is missing, malformed, expired, or within leewaySeconds of expiry. */
export function isAccessTokenExpiring(token: string | null | undefined, leewaySeconds = 60): boolean {
  if (!token) return true;
  const exp = decodeJwtExp(token);
  if (exp === null) return true;
  return exp * 1000 <= Date.now() + leewaySeconds * 1000;
}
