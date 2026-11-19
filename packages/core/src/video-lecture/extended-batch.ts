import { z } from "zod";

const batchSchema = z
  .array(
    z.object({
      title: z.string().trim().min(1),
      slideBullets: z.array(z.string().trim().min(1)).min(1),
      speechText: z.string().trim().min(1),
    }),
  )
  .length(2);

const normalize = (speech: string) =>
  speech.normalize("NFC").toLowerCase().replace(/\s+/gu, " ").trim();

export async function generateExtendedBatch(
  generate: (attempt: number) => Promise<string>,
  previousSpeech: readonly string[],
  onRetry: (
    attempt: number,
    reason: "invalid-json" | "invalid-schema" | "duplicate",
  ) => void,
) {
  const previous = new Set(previousSpeech.map(normalize));
  for (let attempt = 1; attempt <= 3; attempt++) {
    const text = await generate(attempt);
    let value: unknown;
    try {
      value = JSON.parse(
        text.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/giu, ""),
      );
    } catch {
      onRetry(attempt, "invalid-json");
      continue;
    }
    const result = batchSchema.safeParse(value);
    if (!result.success) {
      onRetry(attempt, "invalid-schema");
      continue;
    }
    const speech = result.data.map((slide) => normalize(slide.speechText));
    if (
      new Set(speech).size !== speech.length ||
      speech.some((line) => previous.has(line))
    ) {
      onRetry(attempt, "duplicate");
      continue;
    }
    return result.data;
  }
  throw new Error(
    "Không thể tạo phần kịch bản chuyên sâu hợp lệ sau 3 lần thử.",
  );
}
