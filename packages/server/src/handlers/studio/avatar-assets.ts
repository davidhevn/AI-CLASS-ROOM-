import { createHash, randomUUID } from "node:crypto";
import { notebooks, user } from "@notebooklm/core/db/schema";
import { and, eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";

const assetIdSchema = z.string().uuid();
const metadataSchema = z.object({
  assetId: assetIdSchema,
  ownerId: z.string(),
  notebookId: assetIdSchema,
  mimeType: z.enum(["image/jpeg", "image/png"]),
  sha256: z.string().regex(/^[a-f0-9]{64}$/u),
  createdAt: z.string(),
  consent: z.literal("confirmed"),
});
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const prefix = (notebookId: string, assetId: string) =>
  `studio-avatar-assets/${notebookId}/${assetId}`;

export async function canManageAvatar(
  adapter: PlatformAdapter,
  ownerId: string,
  notebookId: string,
) {
  const [result] = await adapter.db
    .select({ role: user.role })
    .from(notebooks)
    .innerJoin(user, eq(notebooks.userId, user.id))
    .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, ownerId)))
    .limit(1);
  return result?.role === "teacher" || result?.role === "admin";
}

export async function validateAvatarImage(bytes: Buffer, maxBytes: number) {
  if (!bytes.length || bytes.length > maxBytes)
    throw new Error("Invalid image size");
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from("89504e470d0a1a0a", "hex"));
  const jpeg = bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
  if (!png && !jpeg) throw new Error("Unsupported image signature");
  const image = sharp(bytes, {
    limitInputPixels: 16_000_000,
    failOn: "warning",
  });
  const metadata = await image.metadata();
  if (
    metadata.format !== (png ? "png" : "jpeg") ||
    (metadata.pages ?? 1) !== 1
  ) {
    throw new Error("Unsupported image format");
  }
  await image.raw().toBuffer();
  return png ? ("image/png" as const) : ("image/jpeg" as const);
}

export async function avatarUploadHandler(
  req: Request,
  adapter: PlatformAdapter,
) {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response(null, { status: 401 });
  const params = new URL(req.url).searchParams;
  const notebook = assetIdSchema.safeParse(params.get("notebookId"));
  if (
    !notebook.success ||
    !(await canManageAvatar(adapter, session.user.id, notebook.data))
  ) {
    return new Response(null, { status: 404 });
  }
  if (adapter.storage.name !== "r2") return new Response(null, { status: 503 });
  if (params.get("consent") !== "confirmed")
    return new Response(null, { status: 422 });
  const configured = Number(
    process.env.VIDEO_AVATAR_UPLOAD_MAX_BYTES || 5 * 1024 * 1024,
  );
  const max =
    Number.isSafeInteger(configured) && configured > 0
      ? Math.min(configured, 10 * 1024 * 1024)
      : 5 * 1024 * 1024;
  const reader = req.body?.getReader();
  if (!reader) return new Response(null, { status: 422 });
  const chunks: Buffer[] = [];
  let size = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > max) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(Buffer.from(chunk.value));
  }
  const bytes = Buffer.concat(chunks);
  let mimeType: "image/png" | "image/jpeg";
  try {
    mimeType = await validateAvatarImage(bytes, max);
  } catch {
    return Response.json(
      { error: "Ảnh JPG/PNG không hợp lệ." },
      { status: 422 },
    );
  }
  const assetId = randomUUID();
  const key = prefix(notebook.data, assetId);
  const metadata = metadataSchema.parse({
    assetId,
    ownerId: session.user.id,
    notebookId: notebook.data,
    mimeType,
    sha256: hash(bytes),
    createdAt: new Date().toISOString(),
    consent: "confirmed",
  });
  await adapter.storage.upload({ key, body: bytes, contentType: mimeType });
  try {
    await adapter.storage.upload({
      key: key + ".json",
      body: Buffer.from(JSON.stringify(metadata)),
      contentType: "application/json",
    });
    if (process.env.VIDEO_AVATAR_ATOMIC_AUTH === "true") {
      await adapter.db.execute(sql`
        INSERT INTO studio_avatar_authorization
          (asset_id, notebook_id, owner_id, asset_version, sha256)
        VALUES (${assetId}, ${notebook.data}, ${session.user.id}, 1, ${metadata.sha256})
      `);
    }
  } catch (error) {
    await adapter.storage.delete(key + ".json").catch(() => {});
    await adapter.storage.delete(key).catch(() => {});
    throw error;
  }
  return Response.json({ assetId, sha256: metadata.sha256, mimeType });
}

export async function readOwnedAvatar(
  adapter: PlatformAdapter,
  ownerId: string,
  notebookId: string,
  assetId: string,
) {
  if (!(await canManageAvatar(adapter, ownerId, notebookId))) return null;
  const key = prefix(notebookId, assetId);
  try {
    const record = await adapter.storage.read(key + ".json");
    const metadata = metadataSchema.parse(
      JSON.parse(record.body.toString("utf8")),
    );
    if (
      metadata.ownerId !== ownerId ||
      metadata.notebookId !== notebookId ||
      metadata.assetId !== assetId
    )
      return null;
    if (process.env.VIDEO_AVATAR_ATOMIC_AUTH === "true") {
      const result = await adapter.db.execute(sql`
        SELECT asset_id FROM studio_avatar_authorization
        WHERE asset_id = ${assetId} AND notebook_id = ${notebookId}
          AND owner_id = ${ownerId} AND sha256 = ${metadata.sha256}
          AND asset_version = 1 AND revoked_at IS NULL
      `);
      if (!z.object({ rows: z.array(z.unknown()) }).parse(result).rows.length)
        return null;
    }
    const image = await adapter.storage.read(key);
    return hash(image.body) === metadata.sha256
      ? { ...metadata, bytes: image.body }
      : null;
  } catch {
    return null;
  }
}

export async function revokeAvatarHandler(
  req: Request,
  adapter: PlatformAdapter,
) {
  if (process.env.VIDEO_AVATAR_ATOMIC_AUTH !== "true") {
    return new Response(null, { status: 503 });
  }
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response(null, { status: 401 });
  const params = new URL(req.url).searchParams;
  const notebookId = assetIdSchema.safeParse(params.get("notebookId"));
  const assetId = assetIdSchema.safeParse(params.get("assetId"));
  if (
    !notebookId.success ||
    !assetId.success ||
    !(await canManageAvatar(adapter, session.user.id, notebookId.data))
  ) {
    return new Response(null, { status: 404 });
  }
  const result = await adapter.db.execute(sql`
    SELECT studio_revoke_avatar_authorization(
      ${assetId.data}::uuid, ${notebookId.data}::uuid, ${session.user.id}
    ) AS revoked
  `);
  return new Response(null, {
    status:
      z
        .object({ rows: z.array(z.object({ revoked: z.boolean() })) })
        .parse(result).rows[0]?.revoked === true
        ? 204
        : 404,
  });
}
