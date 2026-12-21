import { getStorage } from "@notebooklm/core/storage";
import type { PlatformAdapter } from "@notebooklm/server";
import { db } from "@/db";
import { auth } from "@/lib/auth";

/**
 * The web app's PlatformAdapter. Wired into the Hono app via `createApp` and
 * delegated to from the Next.js catch-all route.
 */
export const webAdapter: PlatformAdapter = {
  db,
  auth,
  storage: getStorage(),
  env: {
    APP_URL:
      process.env.NEXT_PUBLIC_APP_URL ??
      process.env.BETTER_AUTH_URL ??
      "http://localhost:3000",
    DEEPGRAM_API_KEY: process.env.DEEPGRAM_API_KEY,
    KOKORO_BASE_URL: process.env.KOKORO_BASE_URL,
    KOKORO_API_KEY: process.env.KOKORO_API_KEY,
    KOKORO_MODEL: process.env.KOKORO_MODEL,
    // In-process Kokoro is for desktop/local development only. It needs a
    // writable model cache and exceeds the practical cold-start budget of a
    // Vercel function. A hosted deployment must use Kokoro-FastAPI or
    // Deepgram, so the Audio UI can truthfully show what is available.
    KOKORO_DISABLE_LOCAL:
      process.env.KOKORO_DISABLE_LOCAL ??
      (process.env.VERCEL ? "1" : undefined),
    EXA_API_KEY: process.env.EXA_API_KEY,
    TAVILY_API_KEY: process.env.TAVILY_API_KEY,
    SERPAPI_KEY: process.env.SERPAPI_KEY,
    VIDEO_AVATAR_ENABLED: process.env.VIDEO_AVATAR_ENABLED === "true",
    VIDEO_RENDERER_URL: process.env.VIDEO_RENDERER_URL,
    VIDEO_RENDERER_SHARED_SECRET: process.env.VIDEO_RENDERER_SHARED_SECRET,
    FPT_TTS_API_KEY: process.env.FPT_TTS_API_KEY,
    FPT_TTS_BASE_URL: process.env.FPT_TTS_BASE_URL,
  },
};
