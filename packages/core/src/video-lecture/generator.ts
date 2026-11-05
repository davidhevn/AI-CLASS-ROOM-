import { generateText } from "ai";
import { resolveTeacherAvatar } from "./avatars";
import { buildVideoLecturePrompt } from "./prompts";
import { buildSrtContent, buildVttContent, generateSubtitleCues } from "./subtitles";
import type { LectureSegment, VideoLecturePayload } from "./types";

export interface GenerateVideoLectureOptions {
  notebookId: string;
  topic: string;
  sourceContent: string;
  length?: "short" | "medium" | "long";
  avatarId?: string;
  customAvatarUrl?: string | null;
  voiceSampleUrl?: string | null;
  slideTheme?: "modern" | "academic" | "chalkboard";
  chatModel: Parameters<typeof generateText>[0]["model"];
  onProgress?: (stage: string, message: string, progressPct: number) => void;
}

export async function generateVideoLecture(opts: GenerateVideoLectureOptions): Promise<VideoLecturePayload> {
  const length = opts.length ?? "medium";
  const teacher = resolveTeacherAvatar(opts.avatarId ?? "avatar-male-hoang", opts.customAvatarUrl);
  const slideTheme = opts.slideTheme ?? "modern";

  opts.onProgress?.("research", "Đang phân tích cấu trúc tài liệu bài giảng...", 15);

  const prompt = buildVideoLecturePrompt({
    topic: opts.topic,
    sourceContent: opts.sourceContent,
    length,
    teacherName: teacher.name,
    teacherTitle: teacher.title,
  });

  opts.onProgress?.("script", `Đang biên soạn kịch bản video sư phạm cùng ${teacher.name}...`, 35);

  const { text: responseText } = await generateText({
    model: opts.chatModel,
    prompt,
  });

  const cleaned = responseText
    .replace(/^```(?:json)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();

  let rawSegments: Array<{
    order?: number;
    title: string;
    slideBullets: string[];
    speechText: string;
    visualType?: "avatar-focus" | "slide-split" | "concept-highlight";
    keywords?: string[];
  }> = [];

  try {
    rawSegments = JSON.parse(cleaned);
  } catch {
    // Fallback nếu JSON bị bao quanh bởi text
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      rawSegments = JSON.parse(match[0]);
    } else {
      throw new Error("Không thể phân tích kịch bản bài giảng JSON từ AI model.");
    }
  }

  opts.onProgress?.("timing", "Đang tính toán mốc thời gian và thời lượng từng slide...", 65);

  let currentSec = 0;
  const segments: LectureSegment[] = [];

  for (let i = 0; i < rawSegments.length; i++) {
    const raw = rawSegments[i];
    // Ước tính thời lượng nói: Tiếng Việt đọc trung bình ~3.5 từ / giây (210 từ / phút)
    const wordCount = (raw.speechText || "").split(/\s+/).filter(Boolean).length;
    const duration = Math.max(12, Math.round(wordCount / 3.5));

    const start = currentSec;
    const end = start + duration;
    currentSec = end;

    segments.push({
      id: `seg-${i + 1}`,
      order: i + 1,
      title: raw.title || `Phần ${i + 1}: Nội dung bài học`,
      slideBullets: Array.isArray(raw.slideBullets) && raw.slideBullets.length > 0 ? raw.slideBullets : ["Nội dung cốt lõi của bài học"],
      speechText: raw.speechText || "",
      durationSeconds: duration,
      startSeconds: start,
      endSeconds: end,
      visualType: raw.visualType ?? (i === 0 ? "avatar-focus" : "slide-split"),
      keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    });
  }

  opts.onProgress?.("subtitles", "Đang sinh phụ đề WebVTT & SubRip (.srt) chuẩn đồng bộ...", 85);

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
