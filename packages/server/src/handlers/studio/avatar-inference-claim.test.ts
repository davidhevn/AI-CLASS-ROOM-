import assert from "node:assert/strict";
import { test } from "node:test";
import { signVideoRendererBody } from "@notebooklm/core/video-renderer";
import type { PlatformAdapter } from "../../adapter";
import { avatarInferenceClaimHandler } from "./avatar-inference-claim";

test("post-claim status is authenticated, read-only and treats unobserved worker as unknown", async () => {
  const previousFlag = process.env.VIDEO_AVATAR_ATOMIC_AUTH;
  const previousSecret = process.env.VIDEO_AVATAR_CLAIM_SECRET;
  const secret = "not-a-real-secret-test-claim-route";
  process.env.VIDEO_AVATAR_ATOMIC_AUTH = "true";
  process.env.VIDEO_AVATAR_CLAIM_SECRET = secret;
  try {
    let reads = 0;
    const claimId = crypto.randomUUID();
    const adapter = {
      db: {
        execute: async (query: { queryChunks: unknown[] }) => {
          reads++;
          assert.ok(JSON.stringify(query.queryChunks).includes("LEFT JOIN"));
          return {
            rows: [
              {
                status: "generating",
                claim_id: claimId,
                started_at: new Date(),
              },
            ],
          };
        },
      },
    } as unknown as PlatformAdapter;
    const payload = JSON.stringify({
      action: "status",
      outputId: crypto.randomUUID(),
      assetId: crypto.randomUUID(),
      version: 1,
      sha256: "a".repeat(64),
    });
    const timestamp = String(Date.now());
    const request = (signed: boolean) =>
      new Request("http://127.0.0.1/claim", {
        method: "POST",
        body: payload,
        headers: signed
          ? {
              "X-AI-Classroom-Timestamp": timestamp,
              "X-AI-Classroom-Signature": signVideoRendererBody(
                secret,
                timestamp,
                payload,
              ),
            }
          : {},
      });
    assert.equal(
      (await avatarInferenceClaimHandler(request(false), adapter)).status,
      401,
    );
    assert.equal(reads, 0);
    const response = await avatarInferenceClaimHandler(request(true), adapter);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.claimId, claimId);
    assert.equal(data.status, "UNKNOWN");
    assert.equal(data.lastHeartbeat, null);
    assert.equal(reads, 1);
  } finally {
    if (previousFlag === undefined) delete process.env.VIDEO_AVATAR_ATOMIC_AUTH;
    else process.env.VIDEO_AVATAR_ATOMIC_AUTH = previousFlag;
    if (previousSecret === undefined)
      delete process.env.VIDEO_AVATAR_CLAIM_SECRET;
    else process.env.VIDEO_AVATAR_CLAIM_SECRET = previousSecret;
  }
});
