const LOCAL_API_URL = "http://127.0.0.1:8000";

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") return LOCAL_API_URL;
  throw new Error("NEXT_PUBLIC_API_URL chưa được cấu hình");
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
