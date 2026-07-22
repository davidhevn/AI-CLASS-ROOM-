import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";
import path from "node:path";

const rootEnv = loadEnvConfig(
  path.resolve(process.cwd(), ".."),
  process.env.NODE_ENV !== "production",
  console,
  true,
).combinedEnv;

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1"],
  env: {
    // Prefer platform env (Vercel); fall back to monorepo root .env.local for local dev.
    NEXT_PUBLIC_INSFORGE_URL:
      process.env.NEXT_PUBLIC_INSFORGE_URL || rootEnv.NEXT_PUBLIC_INSFORGE_URL || "",
    NEXT_PUBLIC_INSFORGE_ANON_KEY:
      process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY ||
      rootEnv.NEXT_PUBLIC_INSFORGE_ANON_KEY ||
      "",
  },
};

export default nextConfig;
