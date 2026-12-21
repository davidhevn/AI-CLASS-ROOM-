import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildOverlayAss, VIDEO_LAYOUT } from "./render-layout.mjs";

const port = Number(process.env.PORT || 8080);
const sharedToken = process.env.CONTAINER_SHARED_SECRET;
const stagingDir = join(tmpdir(), "ai-classroom-staging");

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    console.log(JSON.stringify({ event: "ffmpeg_spawned", pid: child.pid, command }));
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

async function isStagedValid(filePath) {
  try {
    const s = await stat(filePath);
    if (!s.isFile() || s.size < 1024) return false;
    const buf = await readFile(filePath);
    if (buf.length < 12) return false;
    // Offset 4..8 must be ASCII "ftyp"
    return buf.subarray(4, 8).toString("latin1") === "ftyp";
  } catch {
    return false;
  }
}

async function getAvatarImage(avatarUrl, targetPath) {
  if (!avatarUrl || typeof avatarUrl !== "string") return false;
  try {
    if (avatarUrl.startsWith("data:image/")) {
      const commaIndex = avatarUrl.indexOf(",");
      if (commaIndex === -1) return false;
      const buf = Buffer.from(avatarUrl.slice(commaIndex + 1), "base64");
      if (buf.length > 100) {
        await writeFile(targetPath, buf);
        return true;
      }
    } else if (avatarUrl.startsWith("http://") || avatarUrl.startsWith("https://")) {
      const res = await fetch(avatarUrl, { signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 100) {
          await writeFile(targetPath, buf);
          return true;
        }
      }
    }
  } catch (err) {
    console.warn("Could not retrieve avatar image:", err?.message);
  }
  return false;
}

async function generateLipSyncVideo({
  workerUrl,
  workerSecret,
  jobId,
  avatarFile,
  audioFile,
  outputVideoFile,
  directory,
}) {
  if (!workerUrl) return false;
  try {
    const wavFile = join(directory, "lipsync_audio.wav");
    await run("ffmpeg", ["-y", "-i", audioFile, "-ar", "16000", "-ac", "1", wavFile], directory);
    const imgBuf = await readFile(avatarFile);
    const wavBuf = await readFile(wavFile);
    const body = Buffer.concat([imgBuf, wavBuf]);

    console.log(JSON.stringify({
      event: "musetalk_dispatch",
      jobId,
      url: workerUrl,
      imgBytes: imgBuf.length,
      wavBytes: wavBuf.length,
    }));

    const renderUrl = new URL("/v1/render", workerUrl).toString();
    const res = await fetch(renderUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${workerSecret || "0123456789abcdef0123456789abcdef"}`,
        "Content-Type": "application/octet-stream",
        "X-AI-Classroom-Image-Size": String(imgBuf.length),
        "X-AI-Classroom-Job": jobId,
        "Content-Length": String(body.length),
      },
      body,
      signal: AbortSignal.timeout(60_000),
    });

    if (res.status === 202) {
      console.log(JSON.stringify({
        event: "musetalk_job_accepted",
        jobId,
        pollUrl: `${workerUrl}/v1/jobs/${jobId}`,
      }));

      const pollStart = Date.now();
      const pollTimeoutMs = 40 * 60 * 1000;
      while (Date.now() - pollStart < pollTimeoutMs) {
        await new Promise((r) => setTimeout(r, 4000));
        try {
          const statusRes = await fetch(new URL(`/v1/jobs/${jobId}`, workerUrl).toString(), {
            headers: {
              "Authorization": `Bearer ${workerSecret || "0123456789abcdef0123456789abcdef"}`,
            },
            signal: AbortSignal.timeout(10_000),
          });
          if (!statusRes.ok) continue;
          const statusData = await statusRes.json();
          console.log(JSON.stringify({
            event: "musetalk_job_poll",
            jobId,
            status: statusData.status,
            elapsedSec: Math.round((Date.now() - pollStart) / 1000),
          }));

          if (statusData.status === "ready") {
            const resultRes = await fetch(new URL(`/v1/jobs/${jobId}/result`, workerUrl).toString(), {
              headers: {
                "Authorization": `Bearer ${workerSecret || "0123456789abcdef0123456789abcdef"}`,
              },
              signal: AbortSignal.timeout(60_000),
            });
            if (resultRes.ok) {
              const data = Buffer.from(await resultRes.arrayBuffer());
              if (data.length > 1000 && data.subarray(4, 8).toString("latin1") === "ftyp") {
                await writeFile(outputVideoFile, data);
                console.log(JSON.stringify({
                  event: "musetalk_render_success",
                  jobId,
                  bytes: data.length,
                }));
                return true;
              }
            }
            return false;
          } else if (statusData.status === "failed") {
            console.warn("MuseTalk job failed:", statusData.error);
            return false;
          }
        } catch (pollErr) {
          console.warn("MuseTalk poll error:", pollErr?.message);
        }
      }
      console.warn("MuseTalk job timed out after 40 minutes");
      return false;
    }

    if (!res.ok) {
      console.warn("MuseTalk worker returned status:", res.status);
      return false;
    }

    const data = Buffer.from(await res.arrayBuffer());
    if (data.length > 1000 && data.subarray(4, 8).toString("latin1") === "ftyp") {
      await writeFile(outputVideoFile, data);
      console.log(JSON.stringify({
        event: "musetalk_render_success",
        jobId,
        bytes: data.length,
      }));
      return true;
    }
    console.warn("MuseTalk returned invalid MP4 payload, length:", data.length);
  } catch (err) {
    console.warn("MuseTalk lip-sync generation skipped/failed:", err?.message);
  }
  return false;
}

async function render(manifest) {
  await mkdir(stagingDir, { recursive: true });
  const stagedFile = join(stagingDir, `${manifest.outputId}.mp4`);
  const duration = Math.max(
    1,
    Number(manifest.payload?.totalDurationSeconds) || 1,
  );

  const alreadyStaged = await isStagedValid(stagedFile);
  if (alreadyStaged) {
    console.log(JSON.stringify({
      event: "artifact_reused_from_staging",
      outputId: manifest.outputId,
    }));
  } else {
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
      const avatarFile = join(directory, "avatar.png");

      const avatarUrl = manifest.payload?.teacher?.avatarUrl;
      const hasAvatar = await getAvatarImage(avatarUrl, avatarFile);

      await writeFile(audioFile, Buffer.from(await audioResponse.arrayBuffer()));
      await writeFile(overlayFile, buildOverlayAss(manifest.payload, { hasAvatar }));

      const museTalkUrl =
        manifest.museTalkWorkerUrl ||
        process.env.MUSETALK_WORKER_URL ||
        "https://competent-number-determines-pop.trycloudflare.com";
      const museTalkSecret =
        manifest.museTalkWorkerSecret ||
        process.env.MUSETALK_WORKER_SECRET ||
        "0123456789abcdef0123456789abcdef";

      let hasLipSync = false;
      const lipsyncVideoFile = join(directory, "avatar_lipsync.mp4");

      if (hasAvatar && museTalkUrl) {
        hasLipSync = await generateLipSyncVideo({
          workerUrl: museTalkUrl,
          workerSecret: museTalkSecret,
          jobId: manifest.outputId,
          avatarFile,
          audioFile,
          outputVideoFile: lipsyncVideoFile,
          directory,
        });
      }

      const { card, cardWithAvatar, avatarCard, avatarImg, captions } = VIDEO_LAYOUT;
      const activeCard = hasAvatar ? cardWithAvatar : card;

      const filters = [
        `drawbox=x=${activeCard.x}:y=${activeCard.y}:w=${activeCard.width}:h=${activeCard.height}:color=0x16213E@0.90:t=fill`,
        ...(hasAvatar
          ? [
              `drawbox=x=${avatarCard.x}:y=${avatarCard.y}:w=${avatarCard.width}:h=${avatarCard.height}:color=0x16213E@0.90:t=fill`,
            ]
          : []),
        `drawbox=x=0:y=${captions.top}:w=1280:h=${captions.height}:color=0x070B16:t=fill`,
      ];

      const ffmpegArgs = [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "color=c=0x0B1020:s=1280x720:r=30" +
          (new URL(manifest.audioUrl).pathname.endsWith(".wav")
            ? `:d=${duration}`
            : ""),
        "-i",
        audioFile,
      ];

      let filterGraph = "";
      if (hasLipSync) {
        ffmpegArgs.push("-stream_loop", "-1", "-i", lipsyncVideoFile);
        filterGraph = `[2:v]scale=${avatarImg.width}:${avatarImg.height}:force_original_aspect_ratio=increase,crop=${avatarImg.width}:${avatarImg.height}[avatar];` +
          `[0:v]${filters.join(",")}[bg];` +
          `[bg][avatar]overlay=x=${avatarImg.x}:y=${avatarImg.y}:shortest=1,ass=overlay.ass[video]`;
      } else if (hasAvatar) {
        ffmpegArgs.push("-loop", "1", "-i", avatarFile);
        filterGraph = `[2:v]scale=${avatarImg.width}:${avatarImg.height}:force_original_aspect_ratio=increase,crop=${avatarImg.width}:${avatarImg.height}[avatar];` +
          `[0:v]${filters.join(",")}[bg];` +
          `[bg][avatar]overlay=x=${avatarImg.x}:y=${avatarImg.y}:shortest=1,ass=overlay.ass[video]`;
      } else {
        filterGraph = `[0:v]${filters.join(",")},ass=overlay.ass[video]`;
      }

      ffmpegArgs.push(
        "-filter_complex",
        filterGraph,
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
      );

      await run("ffmpeg", ffmpegArgs, directory);

      const renderedBytes = await readFile(videoFile);
      if (renderedBytes.length < 12 || renderedBytes.subarray(4, 8).toString("latin1") !== "ftyp") {
        throw new Error("Rendered file is not a valid MP4");
      }
      await writeFile(stagedFile, renderedBytes);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  // Upload to R2 from durable staging location
  const upload = await fetch(manifest.outputUploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "video/mp4" },
    body: await readFile(stagedFile),
  });
  if (!upload.ok) throw new Error(`Could not store MP4 (${upload.status}).`);

  // Clean up staged file after successful upload
  await rm(stagedFile, { force: true }).catch(() => {});
  return { status: "ready", durationSeconds: duration };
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
