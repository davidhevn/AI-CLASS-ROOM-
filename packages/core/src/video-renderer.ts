import { createHmac, timingSafeEqual } from "node:crypto";
import type { VideoLecturePayload } from "./video-lecture";

export const VIDEO_RENDERER_SIGNATURE_VERSION = "v1";
export const VIDEO_RENDERER_MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export type VideoRenderManifest = {
  version: 1;
  recoveryOnly?: boolean;
  outputId: string;
  callbackUrl: string;
  mode?: "standard" | "avatar_lipsync";
  museTalkWorkerUrl?: string;
  museTalkWorkerSecret?: string;
  audioUrl: string;
  avatarAssetId?: string;
  avatarNotebookId?: string;
  avatarSha256?: string;
  avatarVersion?: number;
  outputUploadUrl: string;
  outputAssetUrl: string;
  payload: VideoLecturePayload;
};

export type VideoRenderCallback = {
  version: 1;
  outputId: string;
  status: "ready" | "error";
  claimId?: string;
  avatarAssetId?: string;
  assetUrl?: string;
  error?: string;
  durationSeconds?: number;
};

export function signVideoRendererBody(
  secret: string,
  timestamp: string,
  body: string,
): string {
  return `${VIDEO_RENDERER_SIGNATURE_VERSION}=${createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex")}`;
}

export function verifyVideoRendererBody(
  secret: string,
  timestamp: string | null,
  body: string,
  signature: string | null,
  now = Date.now(),
): boolean {
  if (!timestamp || !signature) return false;
  const timestampMs = Number(timestamp);
  if (
    !Number.isFinite(timestampMs) ||
    Math.abs(now - timestampMs) > VIDEO_RENDERER_MAX_CLOCK_SKEW_MS
  ) {
    return false;
  }
  const expected = signVideoRendererBody(secret, timestamp, body);
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  return (
    actualBytes.length === expectedBytes.length &&
    timingSafeEqual(actualBytes, expectedBytes)
  );
}

export async function dispatchVideoRender(
  rendererUrl: string,
  secret: string,
  manifest: VideoRenderManifest,
): Promise<void> {
  const body = JSON.stringify(manifest);
  const timestamp = String(Date.now());
  const response = await fetch(`${rendererUrl.replace(/\/+$/, "")}/v1/jobs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-AI-Classroom-Timestamp": timestamp,
      "X-AI-Classroom-Signature": signVideoRendererBody(
        secret,
        timestamp,
        body,
      ),
    },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Video renderer rejected job (${response.status}): ${detail || response.statusText}`,
    );
  }
}
