const LOCAL_API_URL = "http://127.0.0.1:8000";
const PRODUCTION_API_URL =
  "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev";

/** Collection routes that FastAPI historically redirected with a trailing slash. */
const SLASHED_COLLECTIONS = new Set([
  "/api/quizzes",
  "/api/questions",
  "/api/lectures",
  "/api/analytics",
  "/api/admin/users",
]);

export function getApiBaseUrl(): string {
  let configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!configured) {
    if (process.env.NODE_ENV !== "production") return LOCAL_API_URL;
    // OpenNext/Cloudflare may omit inlined NEXT_PUBLIC_* at runtime; keep a safe prod default.
    configured = PRODUCTION_API_URL;
  }
  configured = configured.replace(/\/+$/, "");
  // Guard against mixed-content: HTTPS pages must not call http:// API hosts.
  if (configured.startsWith("http://")) {
    const host = configured.slice("http://".length);
    if (
      host.includes("fly.dev") ||
      host.includes("insforge.app") ||
      host.includes("aiclassroom") ||
      process.env.NODE_ENV === "production"
    ) {
      configured = `https://${host}`;
    }
  }
  return configured;
}

/**
 * Build an absolute API URL.
 * Normalizes collection paths so we never trigger FastAPI slash-redirects
 * that can rewrite Location to http:// behind TLS terminators.
 */
export function apiUrl(path: string): string {
  let normalizedPath = path.startsWith("/") ? path : `/${path}`;

  // /api/quizzes?lecture_id=x  →  /api/quizzes/?lecture_id=x
  normalizedPath = normalizedPath.replace(/^(\/api\/[^/?#]+)(\?)/, "$1/$2");

  // /api/quizzes  →  /api/quizzes/
  if (SLASHED_COLLECTIONS.has(normalizedPath)) {
    normalizedPath = `${normalizedPath}/`;
  }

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
