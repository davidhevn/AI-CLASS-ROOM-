import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildOverlayAss, VIDEO_LAYOUT } from "./render-layout.mjs";

const port = Number(process.env.PORT || 8080);
const sharedToken = process.env.CONTAINER_SHARED_SECRET;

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
    const overlayFile = join(directory, "overlay.ass");
    await writeFile(audioFile, Buffer.from(await audioResponse.arrayBuffer()));
    await writeFile(overlayFile, buildOverlayAss(manifest.payload));
    const { card, captions } = VIDEO_LAYOUT;
    const filters = [
      `drawbox=x=${card.x}:y=${card.y}:w=${card.width}:h=${card.height}:color=0x16213E@0.90:t=fill`,
      `drawbox=x=0:y=${captions.top}:w=1280:h=${captions.height}:color=0x070B16:t=fill`,
      `ass=${overlayFile}`,
    ];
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
