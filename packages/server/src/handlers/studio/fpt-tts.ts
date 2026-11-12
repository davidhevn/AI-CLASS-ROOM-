import { loadUserCredential } from "@notebooklm/core/ai/factory";
import type { TtsProvidersConfig } from "@notebooklm/core/tts";
import type { PlatformAdapter } from "../../adapter";

export async function resolveFptTtsConfig(
  env: PlatformAdapter["env"],
  userId: string | undefined,
): Promise<TtsProvidersConfig["fpt"]> {
  if (userId) {
    const credential = await loadUserCredential(
      userId,
      "openai_compatible",
    ).catch(() => undefined);
    const baseUrl = credential?.baseUrl?.replace(/\/+$/, "");
    if (
      credential?.apiKey &&
      (baseUrl === "https://token-api.fpt.ai/v1" ||
        baseUrl === "https://mkp-api.fptcloud.com/v1")
    ) {
      return { apiKey: credential.apiKey, baseUrl };
    }
  }
  if (env.FPT_TTS_API_KEY) {
    return {
      apiKey: env.FPT_TTS_API_KEY,
      baseUrl: env.FPT_TTS_BASE_URL ?? "https://mkp-api.fptcloud.com/v1",
    };
  }
}
