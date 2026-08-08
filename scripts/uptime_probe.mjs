#!/usr/bin/env node
/** Append production uptime probe samples for the NCKH 30-day gate. */

import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const LOG = join(ROOT, "backend", "evaluation", "uptime_log.csv");
const SUMMARY = join(ROOT, "backend", "evaluation", "uptime_summary.json");

const TARGETS = [
  ["frontend", "https://ai-class-room-lac.vercel.app/"],
  [
    "api_health",
    "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/health",
  ],
  [
    "api_ready",
    "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/ready",
  ],
];

async function probe(url) {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { "User-Agent": "ai-classroom-uptime/1.0" },
      signal: AbortSignal.timeout(45000),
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
      error: String(err).slice(0, 120),
    };
  }
}

function ensureLog() {
  mkdirSync(dirname(LOG), { recursive: true });
  if (!existsSync(LOG)) {
    writeFileSync(
      LOG,
      "timestamp_utc,target,url,ok,status,latency_ms,error\n",
      "utf8",
    );
  }
}

function summarize() {
  if (!existsSync(LOG)) {
    return {
      samples: 0,
      uptime_percent: null,
      target_percent: 95,
      achieved: false,
      window_note: "No samples yet",
    };
  }
  const lines = readFileSync(LOG, "utf8").trim().split(/\r?\n/).slice(1).filter(Boolean);
  if (!lines.length) {
    return {
      samples: 0,
      uptime_percent: null,
      target_percent: 95,
      achieved: false,
      window_note: "Empty log",
    };
  }
  const okCount = lines.filter((line) => line.split(",")[3] === "1").length;
  const uptime = Math.round((okCount / lines.length) * 10000) / 100;
  return {
    samples: lines.length,
    ok_samples: okCount,
    uptime_percent: uptime,
    target_percent: 95,
    achieved: uptime >= 95 && lines.length >= 96,
    first_sample_utc: lines[0].split(",")[0],
    last_sample_utc: lines[lines.length - 1].split(",")[0],
    window_note:
      "achieved requires >=95% and enough samples; 30-day claim needs ~30d of probes",
  };
}

ensureLog();
const now = new Date().toISOString();
const stream = createWriteStream(LOG, { flags: "a" });
for (const [name, url] of TARGETS) {
  const result = await probe(url);
  const err = (result.error || "").replaceAll(",", ";");
  stream.write(
    `${now},${name},${url},${result.ok ? 1 : 0},${result.status},${result.ms},${err}\n`,
  );
  console.log(`${name}: ok=${result.ok} status=${result.status} ${result.ms}ms ${result.error}`);
}
stream.end();
await new Promise((resolve) => stream.on("close", resolve));
const summary = summarize();
writeFileSync(SUMMARY, JSON.stringify(summary, null, 2), "utf8");
console.log(JSON.stringify(summary));
