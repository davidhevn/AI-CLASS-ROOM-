import { generateText } from "ai";
import { generateExtendedBatch } from "./extended-batch";
import { resolveTeacherAvatar } from "./avatars";
import { buildVideoLecturePrompt } from "./prompts";
import {
  buildSrtContent,
  buildVttContent,
  generateSubtitleCues,
} from "./subtitles";
import type { LectureSegment, VideoLecturePayload } from "./types";

export interface GenerateVideoLectureOptions {
  notebookId: string;
  topic: string;
  sourceContent: string;
  length?: "short" | "medium" | "long" | "extended";
  avatarId?: string;
  customAvatarUrl?: string | null;
  voiceSampleUrl?: string | null;
  slideTheme?: "modern" | "academic" | "chalkboard";
  qaLongEnglish?: boolean;
  chatModel: Parameters<typeof generateText>[0]["model"];
  onProgress?: (stage: string, message: string, progressPct: number) => void;
}

export async function generateVideoLecture(
  opts: GenerateVideoLectureOptions,
): Promise<VideoLecturePayload> {
  const length = opts.length ?? "medium";
  const teacher = resolveTeacherAvatar(
    opts.avatarId ?? "avatar-male-hoang",
    opts.customAvatarUrl,
  );
  const slideTheme = opts.slideTheme ?? "modern";

  opts.onProgress?.(
    "research",
    "Đang phân tích cấu trúc tài liệu bài giảng...",
    15,
  );

  const prompt = buildVideoLecturePrompt({
    topic: opts.topic,
    sourceContent: opts.sourceContent,
    length,
    teacherName: teacher.name,
    teacherTitle: teacher.title,
  });

  opts.onProgress?.(
    "script",
    `Đang biên soạn kịch bản video sư phạm cùng ${teacher.name}...`,
    35,
  );

  type ScriptSegment = {
    title: string;
    slideBullets: string[];
    speechText: string;
    visualType?: LectureSegment["visualType"];
    keywords?: string[];
  };
  function parseScript(text: string): ScriptSegment[] {
    const candidate = text.trim().match(/\[[\s\S]*\]/u)?.[0];
    if (!candidate)
      throw new Error(
        "Không thể phân tích kịch bản bài giảng JSON từ AI model.",
      );
    const value = JSON.parse(candidate);
    if (!Array.isArray(value)) throw new Error("Invalid lecture script");
    return value;
  }
  let rawSegments: ScriptSegment[];
  if (opts.qaLongEnglish) {
    const sections = opts.sourceContent.split(/\n\s*\n/u).filter(Boolean);
    const batchSize = Math.ceil(sections.length / 3);
    rawSegments = [];
    for (let batch = 0; batch < 3; batch++) {
      const source = sections
        .slice(batch * batchSize, (batch + 1) * batchSize)
        .join("\n\n");
      if (!source)
        throw new Error("QA lecture needs three distinct source blocks");
      const { text } = await generateText({
        model: opts.chatModel,
        temperature: 0.2,
        maxOutputTokens: 1150,
        prompt: `Write part ${batch + 1} of a university lecture in English on retrieval and checking sources. Write approximately 500 words as continuous spoken prose with worked examples, grounded only in the source material. Use ordinary paragraphs. Do not use JSON, markdown, headings, lists, quotation marks, greetings, or recaps. Source:\n${source}`,
      });
      const prose = text.trim();
      const sentences = prose.split(/(?<=[.!?])\s+/u).filter(Boolean);
      const stride = Math.ceil(sentences.length / 4);
      if (sentences.length < 8 || prose.split(/\s+/u).length < 320) {
        throw new Error(`QA lecture part ${batch + 1} is too short`);
      }
      const part = [];
      for (let index = 0; index < sentences.length; index += stride) {
        const speechText = sentences.slice(index, index + stride).join(" ");
        part.push({
          title:
            [
              "Retrieving evidence",
              "Evaluating retrieval",
              "Testing and reviewing answers",
            ][batch]! + ` · ${part.length + 1}`,
          slideBullets: speechText.split(/(?<=[.!?])\s+/u).slice(0, 2),
          speechText,
        });
      }
      console.info(
        "[video-benchmark]",
        JSON.stringify({
          stage: "qa_script_part",
          part: batch + 1,
          words: prose.split(/\s+/u).length,
          slides: part.length,
          utc: new Date().toISOString(),
        }),
      );
      rawSegments.push(...part);
    }
    if (
      new Set(
        rawSegments.map((segment) => segment.speechText.trim().toLowerCase()),
      ).size !== rawSegments.length
    ) {
      throw new Error("QA lecture contains repeated slide narration");
    }
  } else if (length === "extended") {
    rawSegments = [];
    const phases = [
      "Nền tảng và khái niệm cần thiết",
      "Phân tích các nội dung chính và ví dụ",
      "Ứng dụng, giới hạn và bài tập vận dụng",
    ];
    for (const [phaseIndex, phase] of phases.entries()) {
      for (let batch = 0; batch < 2; batch++) {
        const part = await generateExtendedBatch(
          async (attempt) => {
            const started = performance.now();
            const result = await generateText({
              model: opts.chatModel,
              temperature: attempt === 1 ? 0.2 : 0,
              prompt: [
                prompt.split("HÃY SOẠN")[0],
                `Phần ${phaseIndex + 1}: ${phase}, nhóm ${batch + 1}.`,
                "Chỉ xuất mảng JSON đúng 2 slide với title, slideBullets và speechText.",
                "Mỗi lời đọc khoảng 150–175 từ tiếng Việt, giải thích hoặc đưa ví dụ bám sát nguồn.",
                "Không lặp các slide đã có: " +
                  JSON.stringify(rawSegments.map((slide) => slide.title)),
                attempt > 1
                  ? "Kiểm tra dấu ngoặc và escape chuỗi JSON trước khi trả lời."
                  : "",
              ].join("\n"),
            });
            console.info(
              "[video-extended-provider]",
              JSON.stringify({
                phase: phaseIndex + 1,
                batch: batch + 1,
                attempt,
                elapsedMs: Math.round(performance.now() - started),
                inputTokens: result.usage.inputTokens ?? null,
                outputTokens: result.usage.outputTokens ?? null,
              }),
            );
            return result.text;
          },

          rawSegments.map((slide) => slide.speechText),
          (attempt, reason) => {
            console.info(
              "[video-extended]",
              JSON.stringify({
                phase: phaseIndex + 1,
                batch: batch + 1,
                attempt,
                reason,
              }),
            );
          },
        );
        rawSegments.push(...part);
      }
    }
  } else {
    rawSegments = parseScript(
      (await generateText({ model: opts.chatModel, prompt })).text,
    );
  }
  opts.onProgress?.(
    "timing",
    "Đang tính toán mốc thời gian và thời lượng từng slide...",
    65,
  );

  let currentSec = 0;
  const segments: LectureSegment[] = [];

  for (let i = 0; i < rawSegments.length; i++) {
    const raw = rawSegments[i];
    // Ước tính thời lượng nói: Tiếng Việt đọc trung bình ~3.5 từ / giây (210 từ / phút)
    const wordCount = (raw.speechText || "")
      .split(/\s+/)
      .filter(Boolean).length;
    const duration = Math.max(12, Math.round(wordCount / 3.5));

    const start = currentSec;
    const end = start + duration;
    currentSec = end;

    segments.push({
      id: `seg-${i + 1}`,
      order: i + 1,
      title: raw.title || `Phần ${i + 1}: Nội dung bài học`,
      slideBullets:
        Array.isArray(raw.slideBullets) && raw.slideBullets.length > 0
          ? raw.slideBullets
          : ["Nội dung cốt lõi của bài học"],
      speechText: raw.speechText || "",
      durationSeconds: duration,
      startSeconds: start,
      endSeconds: end,
      visualType: raw.visualType ?? (i === 0 ? "avatar-focus" : "slide-split"),
      keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    });
  }

  opts.onProgress?.(
    "subtitles",
    "Đang sinh phụ đề WebVTT & SubRip (.srt) chuẩn đồng bộ...",
    85,
  );

  const subtitles = generateSubtitleCues(segments);
  const vttContent = buildVttContent(subtitles, opts.topic);
  const srtContent = buildSrtContent(subtitles);

  opts.onProgress?.("ready", "Hoàn tất bài giảng video avatar!", 100);

  return {
    id: crypto.randomUUID(),
    notebookId: opts.notebookId,
    title: `Video bài giảng: ${opts.topic}`,
    topic: opts.topic,
    teacher,
    slideTheme,
    totalDurationSeconds: currentSec,
    segments,
    subtitles,
    vttContent,
    srtContent,
    audioUrl: null, // Sẽ được gắn kết hợp với TTS nếu cấu hình
    videoUrl: null, // Sẽ được Canvas/Video Lip-sync engine render trên client
    voiceSampleUrl: opts.voiceSampleUrl ?? null,
    createdAt: new Date().toISOString(),
  };
}
