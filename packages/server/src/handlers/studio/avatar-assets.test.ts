import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import type { PlatformAdapter } from "../../adapter";
import {
  avatarUploadHandler,
  readOwnedAvatar,
  validateAvatarImage,
} from "./avatar-assets";

test("avatar upload accepts decoded JPEG and PNG", async () => {
  const image = sharp({
    create: { width: 12, height: 12, channels: 3, background: "white" },
  });
  const png = await image.clone().png().toBuffer();
  const jpeg = await image.clone().jpeg().toBuffer();
  assert.equal(await validateAvatarImage(png, 1024), "image/png");
  assert.equal(await validateAvatarImage(jpeg, 1024), "image/jpeg");
  await assert.rejects(validateAvatarImage(png, png.length - 1));
});

test("avatar upload rejects forged magic bytes and truncated image data", async () => {
  await assert.rejects(
    validateAvatarImage(Buffer.from("89504e470d0a1a0a", "hex"), 1024),
  );
  await assert.rejects(validateAvatarImage(Buffer.from("GIF89a"), 1024));
});

const notebookId = "ac304bd5-ba01-4a2f-9f9f-7c66a0c2cfdd";
const assetId = "68c5ee6b-f6c1-4841-ae01-f29d20f65664";

function adapterFor(role?: string, ownerId = "teacher") {
  const objects = new Map<string, Buffer>();
  const db = {
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          where: () => ({ limit: async () => (role ? [{ role }] : []) }),
        }),
      }),
    }),
  };
  return {
    objects,
    adapter: {
      auth: { api: { getSession: async () => ({ user: { id: ownerId } }) } },
      db,
      storage: {
        name: "r2",
        upload: async ({ key, body }: { key: string; body: Buffer }) => {
          objects.set(key, body);
        },
        read: async (key: string) => {
          const body = objects.get(key);
          if (!body) throw new Error("missing object");
          return { body };
        },
        delete: async (key: string) => {
          objects.delete(key);
        },
      },
    } as unknown as PlatformAdapter,
  };
}

const post = (body: Buffer) =>
  new Request(
    `http://127.0.0.1/api/studio/avatar-assets?notebookId=${notebookId}&consent=confirmed`,
    { method: "POST", body: new Uint8Array(body) },
  );

test("avatar upload refuses student and unowned notebook before writing storage", async () => {
  for (const role of ["student", undefined]) {
    const { adapter, objects } = adapterFor(role);
    assert.equal(
      (await avatarUploadHandler(post(Buffer.from("invalid")), adapter)).status,
      404,
    );
    assert.equal(objects.size, 0);
  }
});

test("avatar upload saves verified content and rejects missing, changed or out-of-scope assets", async () => {
  const { adapter, objects } = adapterFor("teacher");
  const png = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  const uploaded = await avatarUploadHandler(post(png), adapter);
  assert.equal(uploaded.status, 200);
  const asset = (await uploaded.json()) as { assetId: string; sha256: string };
  const stored = await readOwnedAvatar(
    adapter,
    "teacher",
    notebookId,
    asset.assetId,
  );
  assert.equal(stored?.sha256, asset.sha256);
  assert.equal(
    await readOwnedAvatar(adapter, "other", notebookId, asset.assetId),
    null,
  );
  assert.equal(
    await readOwnedAvatar(adapter, "teacher", notebookId, assetId),
    null,
  );
  const key = `studio-avatar-assets/${notebookId}/${asset.assetId}`;
  objects.set(key, Buffer.from("corrupted"));
  assert.equal(
    await readOwnedAvatar(adapter, "teacher", notebookId, asset.assetId),
    null,
  );
  objects.delete(key);
  assert.equal(
    await readOwnedAvatar(adapter, "teacher", notebookId, asset.assetId),
    null,
  );
});

test("avatar upload rejects excessive pixels and byte size without storing an object", async () => {
  const { adapter, objects } = adapterFor("teacher");
  const oversized = await sharp({
    create: { width: 4001, height: 4001, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  assert.equal(
    (await avatarUploadHandler(post(oversized), adapter)).status,
    422,
  );
  assert.equal(
    (
      await avatarUploadHandler(
        post(Buffer.alloc(10 * 1024 * 1024 + 1)),
        adapter,
      )
    ).status,
    413,
  );
  assert.equal(
    (
      await avatarUploadHandler(
        post(Buffer.from("89504e470d0a1a0a", "hex")),
        adapter,
      )
    ).status,
    422,
  );
  assert.equal(objects.size, 0);
});

test("revoked avatar metadata no longer authorizes an uploaded image", async () => {
  const { adapter, objects } = adapterFor("teacher");
  const png = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  const response = await avatarUploadHandler(post(png), adapter);
  assert.equal(response.status, 200);
  const { assetId } = (await response.json()) as { assetId: string };
  const key = `studio-avatar-assets/${notebookId}/${assetId}`;
  const metadata = JSON.parse(objects.get(key + ".json")!.toString("utf8"));
  objects.set(
    key + ".json",
    Buffer.from(JSON.stringify({ ...metadata, consent: "revoked" })),
  );
  assert.equal(
    await readOwnedAvatar(adapter, "teacher", notebookId, assetId),
    null,
  );
  assert.deepEqual(objects.get(key), png);
});
