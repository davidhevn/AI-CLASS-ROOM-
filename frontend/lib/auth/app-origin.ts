import { headers } from "next/headers";

/** Resolve the public app origin for OAuth redirectTo (multi-domain safe). */
export async function getAppOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!host) {
    throw new Error("Cannot resolve app origin for OAuth redirect");
  }
  const proto = h.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
