#!/usr/bin/env node
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const require = createRequire(join(ROOT, "frontend", "package.json"));
const { chromium } = require("playwright");
const API =
  "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev";
const FE = "https://ai-class-room-lac.vercel.app";

async function get(url) {
  const started = Date.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(45000) });
    const body = (await res.text()).slice(0, 160);
    return { status: res.status, ms: Date.now() - started, body };
  } catch (err) {
    return { status: 0, ms: Date.now() - started, error: String(err) };
  }
}

const results = [];
for (const path of ["/health", "/ready", "/health/db", "/health/llm"]) {
  const r = await get(API + path);
  results.push({ name: `api${path}`, ok: r.status === 200, ...r });
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const email = `smoke.nckh.${Date.now()}@example.com`;
const password = "SmokePass123!";

await page.goto(`${FE}/register`, { waitUntil: "networkidle", timeout: 60000 });
const fullName = page.locator('input[name="full_name"], #full_name');
if (await fullName.count()) await fullName.first().fill("Smoke Student");
await page.locator('input[name="email"], #email').first().fill(email);
await page.locator('input[name="password"], #password').first().fill(password);
await Promise.all([
  page.waitForURL(/dashboard|login|register/, { timeout: 25000 }).catch(() => null),
  page.locator('button[type="submit"]').first().click(),
]);

if (!page.url().includes("/dashboard")) {
  await page.goto(`${FE}/login`, { waitUntil: "networkidle", timeout: 60000 });
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await Promise.all([
    page.waitForURL(/dashboard/, { timeout: 25000 }).catch(() => null),
    page.locator('button[type="submit"]').first().click(),
  ]);
  await page.waitForTimeout(3000);
}

const after = page.url();
results.push({
  name: "fe_register_or_login_dashboard",
  ok: after.includes("/dashboard"),
  after,
  email,
});
await browser.close();

const out = {
  when: new Date().toISOString(),
  results,
  ok: results.every((r) => r.ok),
};
mkdirSync(join(ROOT, "docs"), { recursive: true });
writeFileSync(
  join(ROOT, "docs", "_smoke_m1_results.json"),
  JSON.stringify(out, null, 2),
  "utf8",
);
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
