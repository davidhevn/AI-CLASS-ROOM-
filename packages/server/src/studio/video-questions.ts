import { z } from "zod";

const segmentSchema = z.object({
  title: z.string().max(500),
  startSeconds: z.number().finite().nonnegative(),
  endSeconds: z.number().finite().positive(),
  speechText: z.string().trim().min(1).max(12000),
});

export function getVideoTranscript(content: unknown) {
  const parsed = z
    .object({ segments: z.array(z.unknown()).max(60) })
    .safeParse(content);
  if (!parsed.success) return [];
  const segments = parsed.data.segments.flatMap((value, index) => {
    const segment = segmentSchema.safeParse(value);
    if (
      !segment.success ||
      segment.data.endSeconds <= segment.data.startSeconds
    )
      return [];
    return [{ segment: index + 1, ...segment.data }];
  });
  return JSON.stringify(segments).length <= 48000 ? segments : [];
}

const modelResponse = z.object({
  answer: z.preprocess(
    (value) =>
      typeof value === "number" && Number.isFinite(value)
        ? String(value)
        : value,
    z.string().trim().min(1).max(3000),
  ),
  citations: z
    .array(
      z.union([
        z.string().trim().min(8).max(500),
        z.object({
          segment: z.preprocess(
            (value) =>
              typeof value === "string" && /^\d+$/.test(value)
                ? Number(value)
                : value,
            z.number().int().positive(),
          ),
          quote: z.string().trim().min(8).max(500),
        }),
      ]),
    )
    .max(5),
});

export function validateVideoAnswer(
  text: string,
  segments: ReturnType<typeof getVideoTranscript>,
) {
  const cleaned = text
    .trim()
    .replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi, "")
    .replace(/^(\{[\s\S]*\})\s*"$/, "$1");
  const parsed = JSON.parse(cleaned);
  if (parsed?.answer === null) return { answer: null, citations: [] };
  const { answer, citations } = modelResponse.parse(parsed);
  if (!citations.length) throw new Error("Missing video evidence");
  const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
  return {
    answer,
    citations: citations.map((citation) => {
      const quote = typeof citation === "string" ? citation : citation.quote;
      const matches = segments.filter(
        (candidate) =>
          (typeof citation === "string" ||
            candidate.segment === citation.segment) &&
          normalize(candidate.speechText).includes(normalize(quote)),
      );
      const [source] = matches;
      if (!source || matches.length !== 1) {
        throw new Error("Invalid video evidence");
      }
      return {
        segment: source.segment,
        title: source.title,
        seconds: source.startSeconds,
        quote,
      };
    }),
  };
}
