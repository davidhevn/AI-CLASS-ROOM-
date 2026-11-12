const WINDOW_MS = 60_000;
const MAX_BUCKETS = 10_000;
const buckets = new Map<string, { count: number; expires: number }>();
let sweepAt = 0;

/** Instance-local limits. A shared edge limit is needed across serverless replicas. */
export function consumeAiQuota(userId: string, kind: "chat" | "generation") {
  const now = Date.now();
  if (now >= sweepAt) {
    for (const [key, bucket] of buckets) {
      if (bucket.expires <= now) buckets.delete(key);
    }
    sweepAt = now + WINDOW_MS;
  }
  const key = `${kind}:${userId}`;
  const existing = buckets.get(key);
  if (!existing || existing.expires <= now) {
    if (buckets.size >= MAX_BUCKETS && !existing) return false;
    buckets.set(key, { count: 1, expires: now + WINDOW_MS });
    return true;
  }
  if (existing.count >= (kind === "chat" ? 20 : 6)) return false;
  existing.count++;
  return true;
}

export function aiQuotaResponse() {
  return Response.json(
    { error: "Too many AI requests. Try again in a minute." },
    {
      status: 429,
      headers: { "Retry-After": "60" },
    },
  );
}
