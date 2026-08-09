import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";
import path from "node:path";

const rootEnv = loadEnvConfig(
  path.resolve(process.cwd(), ".."),
  process.env.NODE_ENV !== "production",
  console,
  true,
).combinedEnv;

const DEFAULT_API_URL =
  "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev";
const DEFAULT_INSFORGE_URL = "https://di33vg9f.ap-southeast.insforge.app";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  env: {
    // Prefer platform/.env; never bake empty strings (breaks Cloudflare OpenNext builds).
    NEXT_PUBLIC_INSFORGE_URL:
      process.env.NEXT_PUBLIC_INSFORGE_URL ||
      rootEnv.NEXT_PUBLIC_INSFORGE_URL ||
      DEFAULT_INSFORGE_URL,
    NEXT_PUBLIC_INSFORGE_ANON_KEY:
      process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY ||
      rootEnv.NEXT_PUBLIC_INSFORGE_ANON_KEY ||
      "",
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL || rootEnv.NEXT_PUBLIC_API_URL || DEFAULT_API_URL,
    NEXT_PUBLIC_APP_URL:
      process.env.NEXT_PUBLIC_APP_URL ||
      rootEnv.NEXT_PUBLIC_APP_URL ||
      "https://aiclassroom.io.vn",
  },
};

export default nextConfig;

import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
