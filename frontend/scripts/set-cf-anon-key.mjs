/**
 * Push NEXT_PUBLIC_INSFORGE_ANON_KEY to Cloudflare Worker as a secret
 * (runtime env for /api/auth/refresh + middleware), reading from local env files.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [".dev.vars", ".env.production", ".env.local"];

function readAnonKey() {
  for (const file of files) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, "utf8");
    const match = text.match(/^\s*NEXT_PUBLIC_INSFORGE_ANON_KEY\s*=\s*(.+)\s*$/m);
    if (!match) continue;
    return match[1].trim().replace(/^['"]|['"]$/g, "");
  }
  return "";
}

const key = readAnonKey();
if (!key) {
  console.error("NEXT_PUBLIC_INSFORGE_ANON_KEY not found in .dev.vars / .env.production / .env.local");
  process.exit(1);
}

const result = spawnSync(
  "npx",
  ["wrangler", "secret", "put", "NEXT_PUBLIC_INSFORGE_ANON_KEY", "--name", "ai-classroom"],
  {
    cwd: root,
    input: key,
    encoding: "utf8",
    shell: true,
  },
);

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
process.exit(result.status ?? 1);
