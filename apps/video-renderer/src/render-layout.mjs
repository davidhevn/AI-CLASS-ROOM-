/** Fixed 720p geometry: slide content and captions never share a region. */
export const VIDEO_LAYOUT = Object.freeze({
  width: 1280,
  height: 720,
  card: { x: 82, y: 190, width: 1116, height: 350 },
  cardWithAvatar: { x: 82, y: 190, width: 780, height: 350 },
  avatarCard: { x: 882, y: 190, width: 316, height: 350 },
  avatarImg: { x: 930, y: 215, width: 220, height: 220 },
  content: { x: 122, y: 218, width: 1036, fontSize: 26, maxLines: 8 },
  captions: { top: 560, height: 160, fontSize: 28, maxLines: 3 },
});

const asText = (value, fallback = "") =>
  typeof value === "string" ? value : fallback;

// The conservative width budget also accommodates Vietnamese diacritics and
// long identifiers. Oversized words are split, never omitted or ellipsized.
export function wrapLines(value, maxCharacters) {
  const words = asText(value).normalize("NFC").trim().split(/\s+/u).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const letters = Array.from(word);
    if (letters.length > maxCharacters) {
      if (line) lines.push(line);
      line = "";
      while (letters.length > maxCharacters) {
        lines.push(letters.splice(0, maxCharacters).join(""));
      }
      line = letters.join("");
    } else if (Array.from(line).length + (line ? 1 : 0) + letters.length > maxCharacters) {
      lines.push(line);
      line = word;
    } else {
      line += `${line ? " " : ""}${word}`;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function finiteTime(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function timedPages(lines, maxLines, start, end) {
  const pages = [];
  const total = lines.reduce((sum, line) => sum + line.length, 0) || 1;
  let consumed = 0;
  for (let offset = 0; offset < lines.length; offset += maxLines) {
    const pageLines = lines.slice(offset, offset + maxLines);
    const from = start + ((end - start) * consumed) / total;
    consumed += pageLines.reduce((sum, line) => sum + line.length, 0);
    pages.push({
      lines: pageLines,
      start: from,
      end: offset + maxLines >= lines.length ? end : start + ((end - start) * consumed) / total,
    });
  }
  return pages;
}

export function layoutSlides(segments, maxCharacters = 58) {
  if (!Array.isArray(segments)) return [];
  return segments.flatMap((segment, index) => {
    if (!segment || typeof segment !== "object") return [];
    const start = Math.max(0, finiteTime(segment.startSeconds, 0));
    const end = Math.max(start + 0.1, finiteTime(segment.endSeconds, start + 12));
    const title = wrapLines(asText(segment.title, `Phần ${index + 1}`), maxCharacters);
    const bullets = Array.isArray(segment.slideBullets)
      ? segment.slideBullets.filter((item) => typeof item === "string").flatMap((item) => wrapLines(`• ${item}`, maxCharacters))
      : [];
    return timedPages([...title, "", ...bullets], VIDEO_LAYOUT.content.maxLines, start, end);
  });
}

export function parseSrt(srt) {
  const cues = [];
  const seconds = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
  for (const block of asText(srt).replace(/\r/g, "").trim().split(/\n\s*\n/u)) {
    const lines = block.split("\n");
    const timeIndex = lines.findIndex((line) => line.includes("-->"));
    const match = lines[timeIndex]?.match(/^(\d+):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d+):(\d{2}):(\d{2})[,.](\d{3})\s*$/u);
    if (!match) continue;
    const start = seconds(...match.slice(1, 5));
    const end = seconds(...match.slice(5, 9));
    const text = lines.slice(timeIndex + 1).join(" ").trim();
    if (text && end > start) cues.push({ start, end, text });
  }
  return cues;
}

export function layoutCaptions(srt) {
  return parseSrt(srt).flatMap((cue) => timedPages(wrapLines(cue.text, 66), VIDEO_LAYOUT.captions.maxLines, cue.start, cue.end));
}

// Prevent user text from being interpreted as ASS style/position commands.
// Fullwidth equivalents preserve the visible symbols without override syntax.
function literalAss(text) {
  return text.replaceAll("\\", "＼").replaceAll("{", "｛").replaceAll("}", "｝");
}

function timestamp(seconds) {
  const centiseconds = Math.max(0, Math.round(seconds * 100));
  const hours = Math.floor(centiseconds / 360000);
  const minutes = Math.floor((centiseconds % 360000) / 6000);
  const rest = ((centiseconds % 6000) / 100).toFixed(2).padStart(5, "0");
  return `${hours}:${String(minutes).padStart(2, "0")}:${rest}`;
}

function event(style, page, overrides = "") {
  return `Dialogue: 0,${timestamp(page.start)},${timestamp(page.end)},${style},,0,0,0,,${overrides}${page.lines.map(literalAss).join("\\N")}`;
}

export function buildOverlayAss(payload = {}, options = {}) {
  const hasAvatar = Boolean(options.hasAvatar);
  const maxLineChars = hasAvatar ? 42 : 58;
  const slides = layoutSlides(payload.segments, maxLineChars);
  const captions = layoutCaptions(payload.srtContent);
  const duration = Math.max(1, finiteTime(payload.totalDurationSeconds, 1), ...slides.map((page) => page.end), ...captions.map((page) => page.end));
  const topic = asText(payload.topic, "AI Class Room");
  // Long topics use successive header pages rather than hiding part of a title.
  const headers = timedPages(wrapLines(topic, 47), 2, 0, duration);
  const events = [
    event("Brand", { start: 0, end: duration, lines: ["AI CLASS ROOM"] }),
    ...headers.map((page) => event("Header", page)),
    ...slides.map((page) => event("Slide", page)),
    ...captions.map((page) => event("Caption", page)),
  ];

  if (hasAvatar && payload.teacher) {
    const teacherName = asText(payload.teacher.name);
    const teacherTitle = asText(payload.teacher.title);
    if (teacherName) {
      events.push(
        event(
          "TeacherName",
          { start: 0, end: duration, lines: [teacherName] },
          "{\\pos(1040,460)}",
        ),
      );
    }
    if (teacherTitle) {
      events.push(
        event(
          "TeacherTitle",
          { start: 0, end: duration, lines: [teacherTitle] },
          "{\\pos(1040,488)}",
        ),
      );
    }
  }

  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Brand,DejaVu Sans,22,&H00813BFF,&H00813BFF,&H0020100B,&H0020100B,0,0,0,0,100,100,0,0,1,0,0,7,86,86,42,1
Style: Header,DejaVu Sans,42,&H00FFFFFF,&H00FFFFFF,&H0020100B,&H0020100B,-1,0,0,0,100,100,0,0,1,0,0,7,84,84,82,1
Style: Slide,DejaVu Sans,26,&H00EBE7E5,&H00EBE7E5,&H003E2116,&H003E2116,0,0,0,0,100,100,0,0,1,0,0,7,122,122,218,1
Style: Caption,DejaVu Sans,28,&H00FFFFFF,&H00FFFFFF,&H00271811,&H00271811,0,0,0,0,100,100,0,0,1,1.5,0,2,80,80,34,1
Style: TeacherName,DejaVu Sans,18,&H00FFFFFF,&H00FFFFFF,&H0020100B,&H0020100B,-1,0,0,0,100,100,0,0,1,0,0,2,80,80,34,1
Style: TeacherTitle,DejaVu Sans,13,&H00C0A0FF,&H00C0A0FF,&H0020100B,&H0020100B,0,0,0,0,100,100,0,0,1,0,0,2,80,80,34,1

[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
${events.join("\n")}
`;
}
