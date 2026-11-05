import { describe, expect, it } from "bun:test";
import { TEACHER_AVATAR_PRESETS, resolveTeacherAvatar } from "./avatars";
import {
  buildSrtContent,
  buildVttContent,
  formatSrtTimestamp,
  formatVttTimestamp,
  generateSubtitleCues,
} from "./subtitles";
import type { LectureSegment, LectureSubtitleCue } from "./types";

describe("Video Lecture Subtitles & Avatars", () => {
  it("formats VTT and SRT timestamps correctly", () => {
    // 75.5 seconds = 00:01:15.500
    expect(formatVttTimestamp(75.5)).toBe("00:01:15.500");
    expect(formatSrtTimestamp(75.5)).toBe("00:01:15,500");

    // 3661.123 seconds = 01:01:01.123
    expect(formatVttTimestamp(3661.123)).toBe("01:01:01.123");
    expect(formatSrtTimestamp(3661.123)).toBe("01:01:01,123");
  });

  it("generates subtitle cues from segments", () => {
    const segments: LectureSegment[] = [
      {
        order: 1,
        title: "Giới thiệu",
        slideBullets: ["Tổng quan"],
        speechText: "Chào mừng các bạn đến với AI Class Room. Hôm nay chúng ta sẽ tìm hiểu về mô hình ngôn ngữ lớn.",
        durationSeconds: 10,
        startSeconds: 0,
        endSeconds: 10,
        visualType: "avatar-focus",
      },
    ];

    const cues = generateSubtitleCues(segments);
    expect(cues.length).toBeGreaterThan(0);
    expect(cues[0].start).toBe(0);
    expect(cues[0].text.length).toBeGreaterThan(0);

    const vtt = buildVttContent(cues, "Test Lecture");
    expect(vtt).toContain("WEBVTT - Test Lecture");
    expect(vtt).toContain("-->");

    const srt = buildSrtContent(cues);
    expect(srt).toContain("1\n");
    expect(srt).toContain("-->");
  });

  it("resolves preset and custom teacher avatars", () => {
    const preset = resolveTeacherAvatar("avatar-male-hoang");
    expect(preset.name).toBe("Thầy Đại Hoàng");
    expect(preset.avatarUrl).toContain("unsplash.com");

    const custom = resolveTeacherAvatar("avatar-custom", "data:image/png;base64,sampleImageData");
    expect(custom.id).toBe("avatar-custom");
    expect(custom.avatarUrl).toBe("data:image/png;base64,sampleImageData");
    expect(custom.name).toBe("Giáo viên (Tùy chỉnh)");
  });
});
