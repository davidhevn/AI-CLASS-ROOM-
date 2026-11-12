import type { TtsProvider } from "./types";

export function createFptTtsProvider(config: {
  apiKey: string;
  baseUrl: string;
}): TtsProvider {
  const endpoint = `${config.baseUrl.replace(/\/+$/, "")}/audio/speech`;
  return {
    name: "fpt",
    async speak({ text }) {
      if (!text.trim() || text.length > 5_000) {
        throw new Error("FPT TTS requires 1–5,000 characters per segment.");
      }
      const response = await fetch(endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "FPT.TTS-pro",
          input: text,
          voice: "std_banmai",
          response_format: "mp3",
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`FPT TTS failed (${response.status}).`);
      if (
        response.headers.get("content-type")?.split(";")[0] !== "audio/mpeg"
      ) {
        throw new Error("FPT TTS did not return MP3 audio.");
      }
      const audio = Buffer.from(await response.arrayBuffer());
      if (!audio.length) throw new Error("FPT TTS returned empty audio.");
      return { audio, contentType: "audio/mpeg" };
    },
  };
}
