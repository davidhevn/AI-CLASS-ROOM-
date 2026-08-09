const LOCAL_API_URL = "http://127.0.0.1:8000";
const PRODUCTION_API_URL =
  "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev";

export function getApiBaseUrl(): string {
  let configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!configured) {
    if (process.env.NODE_ENV !== "production") return LOCAL_API_URL;
    // OpenNext/Cloudflare may omit inlined NEXT_PUBLIC_* at runtime; keep a safe prod default.
    configured = PRODUCTION_API_URL;
  }
  configured = configured.replace(/\/+$/, "");
  // Guard against mixed-content: HTTPS pages must not call http:// API hosts.
  if (
    configured.startsWith("http://") &&
    (configured.includes("fly.dev") ||
      configured.includes("insforge.app") ||
      configured.includes("aiclassroom"))
  ) {
    configured = `https://${configured.slice("http://".length)}`;
  }
  return configured;
}

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

export async function apiErrorMessage(
  response: Response,
  fallback = "Yêu cầu không thành công",
): Promise<string> {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const payload = await response.json().catch(() => null);
    return payload?.detail || payload?.message || `${fallback} (${response.status})`;
  }
  return `${fallback} (${response.status})`;
}
