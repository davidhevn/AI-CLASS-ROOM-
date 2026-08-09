/**
 * AI Class Room — Cloudflare uptime probe
 * Cron every 15 minutes → probe production → store in KV → expose summary/CSV.
 */

const TARGETS = [
  ["frontend", "FRONTEND_URL"],
  ["api_health", "API_HEALTH_URL"],
  ["api_ready", "API_READY_URL"],
];

const INDEX_KEY = "samples:index";
const SUMMARY_KEY = "summary:latest";
const MAX_SAMPLES = 12000; // ~40 days * 96 samples/day * 3 targets ≈ buffer

async function probe(url) {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { "User-Agent": "ai-classroom-cf-uptime/1.0" },
      redirect: "follow",
    });
    return {
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      ms: Date.now() - started,
      error: "",
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      ms: Date.now() - started,
      error: String(err).slice(0, 160),
    };
  }
}

async function loadIndex(env) {
  const raw = await env.UPTIME_KV.get(INDEX_KEY, "json");
  return Array.isArray(raw) ? raw : [];
}

function summarize(samples, targetPercent) {
  if (!samples.length) {
    return {
      samples: 0,
      ok_samples: 0,
      uptime_percent: null,
      target_percent: targetPercent,
      achieved: false,
      window_note: "No samples yet",
      by_target: {},
    };
  }
  const ok = samples.filter((s) => s.ok).length;
  const uptime = Math.round((ok / samples.length) * 10000) / 100;
  const byTarget = {};
  for (const s of samples) {
    if (!byTarget[s.target]) byTarget[s.target] = { samples: 0, ok: 0 };
    byTarget[s.target].samples += 1;
    if (s.ok) byTarget[s.target].ok += 1;
  }
  for (const key of Object.keys(byTarget)) {
    const row = byTarget[key];
    row.uptime_percent = Math.round((row.ok / row.samples) * 10000) / 100;
  }
  const first = samples[0]?.timestamp_utc;
  const last = samples[samples.length - 1]?.timestamp_utc;
  const spanMs =
    first && last ? Date.parse(last) - Date.parse(first) : 0;
  const spanDays = spanMs > 0 ? spanMs / (1000 * 60 * 60 * 24) : 0;
  return {
    samples: samples.length,
    ok_samples: ok,
    uptime_percent: uptime,
    target_percent: targetPercent,
    achieved: uptime >= targetPercent && spanDays >= 30,
    first_sample_utc: first,
    last_sample_utc: last,
    span_days: Math.round(spanDays * 100) / 100,
    by_target: byTarget,
    window_note:
      "achieved requires >= target% AND sample span >= 30 days",
    stored_on: "cloudflare_kv",
  };
}

async function runProbe(env) {
  const now = new Date().toISOString();
  const batch = [];
  for (const [name, envKey] of TARGETS) {
    const url = env[envKey];
    if (!url) continue;
    const result = await probe(url);
    batch.push({
      timestamp_utc: now,
      target: name,
      url,
      ok: result.ok,
      status: result.status,
      latency_ms: result.ms,
      error: result.error,
    });
  }

  let index = await loadIndex(env);
  index = index.concat(batch);
  if (index.length > MAX_SAMPLES) {
    index = index.slice(index.length - MAX_SAMPLES);
  }

  const targetPercent = Number(env.TARGET_UPTIME_PERCENT || 95);
  const summary = summarize(index, targetPercent);
  summary.generated_at = now;

  await env.UPTIME_KV.put(INDEX_KEY, JSON.stringify(index));
  await env.UPTIME_KV.put(SUMMARY_KEY, JSON.stringify(summary));
  // Daily shard for easier export / retention
  const day = now.slice(0, 10);
  await env.UPTIME_KV.put(`day:${day}`, JSON.stringify(batch), {
    metadata: { count: batch.length },
  });

  return { batch, summary };
}

function toCsv(samples) {
  const header =
    "timestamp_utc,target,url,ok,status,latency_ms,error\n";
  const rows = samples
    .map((s) =>
      [
        s.timestamp_utc,
        s.target,
        s.url,
        s.ok ? 1 : 0,
        s.status,
        s.latency_ms,
        (s.error || "").replaceAll(",", ";"),
      ].join(","),
    )
    .join("\n");
  return header + rows + (rows ? "\n" : "");
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    },
  });
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(runProbe(env));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "access-control-allow-headers": "*",
        },
      });
    }

    if (url.pathname === "/run" && request.method === "POST") {
      const result = await runProbe(env);
      return jsonResponse({ ok: true, ...result });
    }

    if (url.pathname === "/summary" || url.pathname === "/") {
      const summary =
        (await env.UPTIME_KV.get(SUMMARY_KEY, "json")) ||
        summarize([], Number(env.TARGET_UPTIME_PERCENT || 95));
      return jsonResponse(summary);
    }

    if (url.pathname === "/samples") {
      const samples = await loadIndex(env);
      const limit = Math.min(
        Number(url.searchParams.get("limit") || 100),
        1000,
      );
      return jsonResponse({
        count: samples.length,
        samples: samples.slice(-limit),
      });
    }

    if (url.pathname === "/export.csv") {
      const samples = await loadIndex(env);
      return new Response(toCsv(samples), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition":
            'attachment; filename="uptime_log_cloudflare.csv"',
          "access-control-allow-origin": "*",
        },
      });
    }

    if (url.pathname === "/ping") {
      return jsonResponse({ status: "ok", service: "ai-classroom-uptime-probe" });
    }

    return jsonResponse(
      {
        error: "not_found",
        routes: ["/", "/summary", "/samples", "/export.csv", "POST /run", "/ping"],
      },
      404,
    );
  },
};
