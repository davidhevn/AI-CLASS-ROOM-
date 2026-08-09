#!/usr/bin/env node
/** Pull Cloudflare uptime CSV/summary into backend/evaluation for NCKH reports. */

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const BASE =
  process.env.UPTIME_WORKER_URL ||
  "https://ai-classroom-uptime-probe.nguyendaihoangbs05kaka.workers.dev";

const evalDir = join(ROOT, "backend", "evaluation");
mkdirSync(evalDir, { recursive: true });

async function getText(path) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Accept: "application/json,text/csv,*/*" },
  });
  const text = await res.text();
  if (!res.ok || text.startsWith("<!DOCTYPE")) {
    throw new Error(`Fetch ${path} failed (${res.status}): ${text.slice(0, 120)}`);
  }
  return text;
}

const csv = await getText("/export.csv");
const summary = JSON.parse(await getText("/summary"));

writeFileSync(join(evalDir, "uptime_log.csv"), csv, "utf8");
writeFileSync(
  join(evalDir, "uptime_summary.json"),
  JSON.stringify(summary, null, 2),
  "utf8",
);

console.log(`Synced from ${BASE}`);
console.log(
  `samples=${summary.samples} uptime=${summary.uptime_percent}% span_days=${summary.span_days}`,
);
