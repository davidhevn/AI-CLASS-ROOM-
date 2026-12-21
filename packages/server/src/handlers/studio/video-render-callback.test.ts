import assert from "node:assert/strict";
import { test } from "node:test";
import { signVideoRendererBody } from "@notebooklm/core/video-renderer";
import type { PlatformAdapter } from "../../adapter";
import { videoRenderCallbackHandler } from "./video-render-callback";

const secret = "local-test-only-renderer-secret";
const outputId = "813b22dd-04db-422b-af6e-a2638f035194";
const avatarAssetId = "68c5ee6b-f6c1-4841-ae01-f29d20f65664";
const other = "512f4c82-a6a8-4475-9893-dbe3ca9a5cb0";

function invoke(
  asset: string,
  signature: "valid" | "missing" | "other-job",
  atomic?: { expected: string; sent?: string },
) {
  const adapter = {
    env: { VIDEO_RENDERER_SHARED_SECRET: secret },
    db: {
      execute: async () => ({
        rows: atomic ? [{ claim_id: atomic.expected, state: "SUCCEEDED" }] : [],
      }),
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [
              {
                id: outputId,
                kind: "video-lecture",
                status: "ready",
                content: {
                  render: {
                    avatarAssetId,
                    ...(atomic
                      ? {
                          atomicAvatar: true,
                          avatarVersion: 1,
                          avatarSha256: "a".repeat(64),
                        }
                      : {}),
                  },
                },
              },
            ],
          }),
        }),
      }),
    },
  } as unknown as PlatformAdapter;
  const body = JSON.stringify({
    version: 1,
    outputId,
    status: "ready",
    avatarAssetId: asset,
    ...(atomic?.sent ? { claimId: atomic.sent } : {}),
  });
  const timestamp = String(Date.now());
  const headers = new Headers({ "X-AI-Classroom-Timestamp": timestamp });
  if (signature !== "missing")
    headers.set(
      "X-AI-Classroom-Signature",
      signVideoRendererBody(
        secret,
        timestamp,
        signature === "valid" ? body : body.replace(outputId, other),
      ),
    );
  return videoRenderCallbackHandler(
    new Request("http://127.0.0.1/callback", { method: "POST", body, headers }),
    adapter,
  );
}

test("signed callback cannot substitute another avatar on a completed job", async () => {
  assert.equal((await invoke(other, "valid")).status, 409);
  assert.equal((await invoke(avatarAssetId, "valid")).status, 200);
});

test("callback rejects missing signature and a signature for another output", async () => {
  assert.equal((await invoke(avatarAssetId, "missing")).status, 401);
  assert.equal((await invoke(avatarAssetId, "other-job")).status, 401);
});

test("atomic callback rejects missing and wrong claims and accepts replay with the committed claim", async () => {
  assert.equal(
    (await invoke(avatarAssetId, "valid", { expected: other })).status,
    409,
  );
  assert.equal(
    (await invoke(avatarAssetId, "valid", { expected: other, sent: outputId }))
      .status,
    409,
  );
  assert.equal(
    (await invoke(avatarAssetId, "valid", { expected: other, sent: other }))
      .status,
    200,
  );
});
