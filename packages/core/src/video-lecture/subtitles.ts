import type { LectureSegment, LectureSubtitleCue } from "./types";

/**
 * Định dạng số giây thành chuỗi thời gian WebVTT: 00:01:23.456
 */
export function formatVttTimestamp(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);

  const hh = String(hrs).padStart(2, "0");
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  const mmm = String(ms).padStart(3, "0");

  return `${hh}:${mm}:${ss}.${mmm}`;
}

/**
 * Định dạng số giây thành chuỗi thời gian SRT: 00:01:23,456
 */
export function formatSrtTimestamp(seconds: number): string {
  return formatVttTimestamp(seconds).replace(".", ",");
}

/**
 * Phân rã lời thoại của mỗi segment thành các câu nhỏ và tạo danh sách subtitle cues
 */
export function generateSubtitleCues(segments: LectureSegment[]): LectureSubtitleCue[] {
  const cues: LectureSubtitleCue[] = [];
  let cueIndex = 1;

  for (const seg of segments) {
    const speech = seg.speechText.trim();
    // Tách câu theo dấu chấm, chấm than, hỏi chấm hoặc chấm phẩy
    const rawSentences = speech.split(/(?<=[.!?;\n])\s+/).filter(Boolean);
    const sentences = rawSentences.length > 0 ? rawSentences : [speech];

    const segStart = Math.max(0, seg.startSeconds);
    const segEnd = Math.max(segStart, seg.endSeconds);
    const segDuration = segEnd - segStart;
    if (!Number.isFinite(segDuration) || segDuration <= 0 || !speech) continue;
    const totalChars = sentences.reduce((sum, sentence) => sum + sentence.length, 0);
    let consumedChars = 0;

    for (const sent of sentences) {
      // Allocate the actual segment duration proportionally. A minimum of two
      // seconds per sentence used to exhaust short segments and drop later cues.
      const start = segStart + (segDuration * consumedChars) / totalChars;
      consumedChars += sent.length;
      const end = segStart + (segDuration * consumedChars) / totalChars;

      cues.push({
        id: `cue-${cueIndex++}`,
        start,
        end,
        startFormatted: formatVttTimestamp(start),
        endFormatted: formatVttTimestamp(end),
        text: sent.trim(),
      });
    }
  }

  return cues;
}

/**
 * Sinh nội dung file WebVTT
 */
export function buildVttContent(cues: LectureSubtitleCue[], title: string): string {
  let vtt = `WEBVTT - ${title}\n\n`;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    vtt += `${i + 1}\n`;
    vtt += `${c.startFormatted} --> ${c.endFormatted}\n`;
    vtt += `${c.text}\n\n`;
  }
  return vtt;
}

/**
 * Sinh nội dung file SRT
 */
export function buildSrtContent(cues: LectureSubtitleCue[]): string {
  let srt = "";
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    srt += `${i + 1}\n`;
    srt += `${formatSrtTimestamp(c.start)} --> ${formatSrtTimestamp(c.end)}\n`;
    srt += `${c.text}\n\n`;
  }
  return srt;
}
