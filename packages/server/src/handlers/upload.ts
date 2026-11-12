import { notebooks, sources } from "@notebooklm/core/db/schema";
import { ingestFile } from "@notebooklm/core/ingest";
import {
  isPrivateR2Configured,
  signSourceUpload,
} from "@notebooklm/core/storage/r2";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../adapter";

// Leave room for multipart fields under Vercel's 4.5 MB request limit.
export const MAX_UPLOAD_MIB = process.env.VERCEL ? 4 : 30;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MIB * 1024 * 1024;
export const MAX_DIRECT_UPLOAD_MIB = 30;

export function canUploadDirectly(adapter: PlatformAdapter): boolean {
  return (
    process.env.R2_DIRECT_UPLOAD_ENABLED === "1" &&
    adapter.storage.name === "r2" &&
    isPrivateR2Configured()
  );
}

const DirectUpload = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    notebookId: z.string().uuid(),
    filename: z.string().min(1).max(255),
    mimeType: z.string().max(255),
    size: z
      .number()
      .int()
      .positive()
      .max(MAX_DIRECT_UPLOAD_MIB * 1024 * 1024),
  }),
  z.object({ action: z.literal("finish"), sourceId: z.string().uuid() }),
]);

export async function directUploadHandler(
  req: Request,
  adapter: PlatformAdapter,
) {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  if (!canUploadDirectly(adapter)) {
    return new Response("Direct upload is unavailable", { status: 503 });
  }
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  ) {
    return new Response("Expected application/json", { status: 415 });
  }
  const parsed = DirectUpload.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return new Response("Invalid upload request", { status: 400 });
  const input = parsed.data;
  const userId = session.user.id;

  if (input.action === "start") {
    const [owned] = await adapter.db
      .select({ id: notebooks.id })
      .from(notebooks)
      .where(
        and(eq(notebooks.id, input.notebookId), eq(notebooks.userId, userId)),
      )
      .limit(1);
    if (!owned) return new Response("Notebook not found", { status: 404 });
    const id = crypto.randomUUID();
    const key = `notebooks/${input.notebookId}/${id}`;
    const uploadUrl = await signSourceUpload(key, input.size);
    await adapter.db.insert(sources).values({
      id,
      notebookId: input.notebookId,
      kind: "file",
      title: input.filename,
      mimeType: input.mimeType || null,
      size: input.size,
      storageProvider: "r2",
      storageKey: key,
      status: "uploading",
    });
    return Response.json(
      { sourceId: id, uploadUrl },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  const [result] = await adapter.db
    .select({ source: sources })
    .from(sources)
    .innerJoin(notebooks, eq(notebooks.id, sources.notebookId))
    .where(and(eq(sources.id, input.sourceId), eq(notebooks.userId, userId)))
    .limit(1);
  const row = result?.source;
  if (
    !row ||
    row.storageProvider !== "r2" ||
    !row.storageKey ||
    row.storageKey !== `notebooks/${row.notebookId}/${row.id}`
  ) {
    return new Response("Upload not found", { status: 404 });
  }
  if (row.status !== "uploading") return Response.json(row);

  const object = await adapter.storage.read(row.storageKey).catch(() => null);
  if (!object || object.body.length !== row.size) {
    return new Response("Uploaded file is missing or has an invalid size", {
      status: 409,
    });
  }
  const [claimed] = await adapter.db
    .update(sources)
    .set({ status: "pending", updatedAt: new Date() })
    .where(and(eq(sources.id, row.id), eq(sources.status, "uploading")))
    .returning();
  if (!claimed) return Response.json({ id: row.id, status: "pending" });
  return processUploadedSource(adapter, userId, claimed, object.body);
}

export async function uploadHandler(
  req: Request,
  adapter: PlatformAdapter,
): Promise<Response> {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const form = await req.formData().catch(() => null);
  if (!form) return new Response("Invalid multipart upload", { status: 400 });
  const notebookId = String(form.get("notebookId") ?? "");
  const file = form.get("file");
  if (!notebookId || !(file instanceof File)) {
    return new Response("Missing notebookId or file", { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return new Response(`File exceeds ${MAX_UPLOAD_MIB} MiB`, { status: 413 });
  }

  const [nb] = await adapter.db
    .select()
    .from(notebooks)
    .where(
      and(eq(notebooks.id, notebookId), eq(notebooks.userId, session.user.id)),
    )
    .limit(1);
  if (!nb) return new Response("Notebook not found", { status: 404 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename =
    file.name
      .replace(/[^\p{L}\p{N}._-]/gu, "_")
      .slice(-120)
      .replace(/\.+$/, "") || "upload";
  const key = `notebooks/${notebookId}/${crypto.randomUUID()}-${filename}`;
  await adapter.storage.upload({
    key,
    body: buffer,
    contentType: file.type || "application/octet-stream",
  });

  const [row] = await adapter.db
    .insert(sources)
    .values({
      notebookId,
      kind: "file",
      title: file.name,
      mimeType: file.type || null,
      size: file.size,
      storageProvider: adapter.storage.name,
      storageKey: key,
      status: "pending",
    })
    .returning();

  return processUploadedSource(adapter, session.user.id, row, buffer);
}

async function processUploadedSource(
  adapter: PlatformAdapter,
  userId: string,
  row: typeof sources.$inferSelect,
  buffer: Buffer,
) {
  const ingestPromise = ingestFile({
    userId,
    sourceId: row.id,
    notebookId: row.notebookId,
    buffer,
    mimeType: row.mimeType,
    filename: row.title,
  }).catch((err) => console.error("ingestFile failed", err));

  // On Vercel serverless, returning the response freezes the Lambda container
  // immediately, killing background ingestion mid-flight. Await it in serverless.
  if (process.env.VERCEL) {
    await ingestPromise;
    const [updated] = await adapter.db
      .select()
      .from(sources)
      .where(eq(sources.id, row.id))
      .limit(1);
    return Response.json(updated ?? row);
  }

  return Response.json(row);
}
