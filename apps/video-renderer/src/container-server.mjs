import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = Number(process.env.PORT || 8080);
const sharedToken = process.env.CONTAINER_SHARED_SECRET;
const font = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
const fontBold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else
        reject(
          new Error(`${command} exited with ${code}: ${stderr.slice(-2_000)}`),
        );
    });
  });
}

function asText(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asSegments(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((segment) => segment && typeof segment === "object");
}

async function render(manifest) {
  const directory = await mkdtemp(join(tmpdir(), "ai-classroom-render-"));
  try {
    const audioResponse = await fetch(manifest.audioUrl);
    if (!audioResponse.ok)
      throw new Error(
        `Could not retrieve narration (${audioResponse.status}).`,
      );
    const audioFile = join(directory, "narration.mp3");
    const videoFile = join(directory, "lecture.mp4");
    const srtFile = join(directory, "subtitles.srt");
    const titleFile = join(directory, "title.txt");
    await writeFile(audioFile, Buffer.from(await audioResponse.arrayBuffer()));
    await writeFile(srtFile, asText(manifest.payload?.srtContent));
    await writeFile(
      titleFile,
      asText(manifest.payload?.topic, "AI Class Room"),
    );

    const filters = [
      `drawtext=fontfile=${fontBold}:textfile=${titleFile}:fontcolor=white:fontsize=50:x=84:y=90`,
      `drawtext=fontfile=${font}:text='AI CLASS ROOM':fontcolor=0xFF3B81:fontsize=22:x=86:y=48`,
    ];
    const segments = asSegments(manifest.payload?.segments);
    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index];
      const cardFile = join(directory, `slide-${index}.txt`);
      const title = asText(segment.title, `Phần ${index + 1}`);
      const bullets = Array.isArray(segment.slideBullets)
        ? segment.slideBullets
            .filter((item) => typeof item === "string")
            .map((item) => `• ${item}`)
            .join("\n")
        : "";
      await writeFile(cardFile, `${title}\n\n${bullets}`);
      const start = Math.max(0, Number(segment.startSeconds) || 0);
      const end = Math.max(
        start + 0.1,
        Number(segment.endSeconds) || start + 12,
      );
      filters.push(
        `drawbox=x=82:y=220:w=1116:h=310:color=0x16213E@0.90:t=fill:enable='between(t,${start},${end})'`,
        `drawtext=fontfile=${font}:textfile=${cardFile}:fontcolor=0xE5E7EB:fontsize=30:line_spacing=18:x=122:y=270:enable='between(t,${start},${end})'`,
      );
    }
    filters.push(
      `subtitles=${srtFile}:force_style='FontName=DejaVu Sans,FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H00111827,BorderStyle=1,Outline=2,Alignment=2,MarginV=46'`,
    );
    const duration = Math.max(
      1,
      Number(manifest.payload?.totalDurationSeconds) || 1,
    );
    await run("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x0B1020:s=1280x720:r=30",
      "-i",
      audioFile,
      "-filter_complex",
      `[0:v]${filters.join(",")}[video]`,
      "-map",
      "[video]",
      "-map",
      "1:a:0",
      "-shortest",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
      videoFile,
    ]);
    const upload = await fetch(manifest.outputUploadUrl, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4" },
      body: await readFile(videoFile),
    });
    if (!upload.ok) throw new Error(`Could not store MP4 (${upload.status}).`);
    return { status: "ready", durationSeconds: duration };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/ping") {
    response.writeHead(200).end("ok");
    return;
  }
  if (request.method !== "POST" || request.url !== "/render") {
    response.writeHead(404).end("Not found");
    return;
  }
  if (
    !sharedToken ||
    request.headers["x-ai-classroom-container-token"] !== sharedToken
  ) {
    response.writeHead(401).end("Unauthorized");
    return;
  }
  try {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const manifest = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const result = await render(manifest);
    response
      .writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify(result));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Render failed", message);
    response
      .writeHead(500, { "Content-Type": "application/json" })
      .end(JSON.stringify({ error: message }));
  }
}).listen(port, "0.0.0.0", () => console.log(`Renderer listening on ${port}`));
