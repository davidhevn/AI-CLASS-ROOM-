import { spawn } from "node:child_process";

const sampleRate = 24_000;
const bytesPerSample = 2;
const maxBytes = sampleRate * bytesPerSample * 900;

export function decodeLectureSegment(
  mp3: Buffer,
  ffmpegPath: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (!mp3.length || mp3.length > 16 * 1024 * 1024) {
      reject(new Error("Invalid narration segment size"));
      return;
    }
    const decoder = spawn(
      ffmpegPath,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-xerror",
        "-f",
        "mp3",
        "-i",
        "pipe:0",
        "-vn",
        "-ac",
        "1",
        "-ar",
        String(sampleRate),
        "-f",
        "s16le",
        "pipe:1",
      ],
      { timeout: 30_000, stdio: ["pipe", "pipe", "ignore"] },
    );
    const chunks: Buffer[] = [];
    let length = 0;
    decoder.stdout.on("data", (chunk: Buffer) => {
      length += chunk.length;
      if (length > maxBytes) decoder.kill();
      else chunks.push(chunk);
    });
    decoder.stdin.on("error", reject);
    decoder.on("error", reject);
    decoder.on("close", (code) => {
      if (
        code !== 0 ||
        !length ||
        length > maxBytes ||
        length % bytesPerSample
      ) {
        reject(new Error("FPT narration could not be decoded"));
        return;
      }
      resolve(Buffer.concat(chunks, length));
    });
    decoder.stdin.end(mp3);
  });
}

export function assembleLecturePcm(parts: readonly Buffer[]) {
  let size = 0;
  const timeline = parts.map((part) => {
    if (
      !part.length ||
      part.length % bytesPerSample ||
      size + part.length > maxBytes
    ) {
      throw new Error("Invalid PCM narration or longer than 15 minutes");
    }
    const startSeconds = size / bytesPerSample / sampleRate;
    size += part.length;
    const endSeconds = size / bytesPerSample / sampleRate;
    return {
      startSeconds,
      endSeconds,
      durationSeconds: endSeconds - startSeconds,
    };
  });
  if (!size) throw new Error("Empty lecture narration");
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(size + 36, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * bytesPerSample, 28);
  header.writeUInt16LE(bytesPerSample, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(size, 40);
  return {
    wav: Buffer.concat([header, ...parts], header.length + size),
    timeline,
    durationSeconds: size / bytesPerSample / sampleRate,
  };
}

export function assertExtendedDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 600 || seconds > 900) {
    throw new Error(
      `Lời đọc dài ${Math.round(seconds)} giây. Chế độ Chuyên sâu yêu cầu 600–900 giây.`,
    );
  }
}

export async function adjustExtendedNarration(
  slides: readonly string[],
  initialParts: readonly Buffer[],
  revise: (
    speech: string,
    targetSeconds: number,
    index: number,
  ) => Promise<string>,
  synthesize: (speech: string) => Promise<Buffer>,
) {
  if (slides.length !== initialParts.length || !slides.length) {
    throw new Error("Narration segment count mismatch");
  }
  const speech = [...slides];
  const parts = [...initialParts];
  const seconds = (part: Buffer) => part.length / bytesPerSample / sampleRate;
  const totalSeconds = () =>
    parts.reduce((sum, part) => sum + seconds(part), 0);
  const normalize = (line: string) =>
    line.normalize("NFC").toLowerCase().replace(/\s+/gu, " ").trim();
  for (let round = 0; round < 2; round++) {
    const total = totalSeconds();
    if (total >= 600 && total <= 900) return { speech, parts };
    const expanding = total < 600;
    const selected = parts
      .map((part, index) => ({ index, seconds: seconds(part) }))
      .sort((a, b) =>
        expanding ? a.seconds - b.seconds : b.seconds - a.seconds,
      )
      .slice(0, Math.ceil(parts.length / 2));
    const delta = ((expanding ? 660 : 840) - total) / selected.length;
    for (const { index, seconds: current } of selected) {
      const revised = (
        await revise(speech[index]!, Math.max(5, current + delta), index)
      ).trim();
      if (
        !revised ||
        speech.some((line) => normalize(line) === normalize(revised))
      )
        continue;
      const audio = await synthesize(revised);
      if (
        (expanding && seconds(audio) > current) ||
        (!expanding && seconds(audio) < current)
      ) {
        speech[index] = revised;
        parts[index] = audio;
      }
    }
  }
  assertExtendedDuration(totalSeconds());
  return { speech, parts };
}
