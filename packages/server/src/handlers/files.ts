import {
  classEnrollments,
  notebooks,
  sources,
  studioOutputs,
} from "@notebooklm/core/db/schema";
import { getStorage, type StorageProviderName } from "@notebooklm/core/storage";
import { getR2PresignedDownloadUrl } from "@notebooklm/core/storage/r2";
import { and, eq } from "drizzle-orm";
import type { PlatformAdapter } from "../adapter";
import { getUserRole } from "../lib/access";

/**
 * Serve a file from the platform's storage provider. The web's local-FS
 * setup, the desktop's in-memory stub, and any cloud provider (Supabase,
 * R2) all flow through the same `adapter.storage.read()` method so the
 * handler stays platform-agnostic.
 */
export async function filesHandler(
  req: Request,
  adapter: PlatformAdapter,
): Promise<Response> {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  // Path is `/api/files/<key parts joined with />`. Each segment is URL-encoded
  // by the StorageProvider.getSignedUrl implementation; decode each part.
  let key: string;
  try {
    key = decodeURIComponent(url.pathname.slice("/api/files/".length));
  } catch {
    return new Response("Invalid key", { status: 400 });
  }
  const audio = /^audio\/[0-9a-f-]{36}\.(mp3|wav)$/i.exec(key);
  let provider: string | null | undefined;
  let title: string | undefined;
  const isStudent = getUserRole(session.user) === "student";
  if (audio) {
    const [owned] = await adapter.db
      .select({ content: studioOutputs.content })
      .from(studioOutputs)
      .innerJoin(notebooks, eq(notebooks.id, studioOutputs.notebookId))
      .where(
        and(
          eq(studioOutputs.assetUrl, `/api/files/${encodeURIComponent(key)}`),
          eq(studioOutputs.kind, "audio-overview"),
          eq(notebooks.userId, session.user.id),
        ),
      )
      .limit(1);
    let audioRow = owned;
    if (!audioRow && isStudent) {
      const [enrolled] = await adapter.db
        .select({ content: studioOutputs.content })
        .from(studioOutputs)
        .innerJoin(
          classEnrollments,
          and(
            eq(classEnrollments.notebookId, studioOutputs.notebookId),
            eq(classEnrollments.studentId, session.user.id),
            eq(classEnrollments.status, "active"),
          ),
        )
        .where(
          and(
            eq(studioOutputs.assetUrl, `/api/files/${encodeURIComponent(key)}`),
            eq(studioOutputs.kind, "audio-overview"),
            eq(studioOutputs.isPublished, true),
          ),
        )
        .limit(1);
      audioRow = enrolled;
    }
    if (!audioRow) return new Response("Not found", { status: 404 });
    const content = audioRow.content as { storageProvider?: string } | null;
    provider =
      content?.storageProvider ??
      (adapter.storage.name === "r2" ? "local" : undefined);
  } else {
    const [owned] = await adapter.db
      .select({ provider: sources.storageProvider, title: sources.title })
      .from(sources)
      .innerJoin(notebooks, eq(notebooks.id, sources.notebookId))
      .where(
        and(eq(sources.storageKey, key), eq(notebooks.userId, session.user.id)),
      )
      .limit(1);
    let sourceRow = owned;
    if (!sourceRow && isStudent) {
      const [enrolled] = await adapter.db
        .select({ provider: sources.storageProvider, title: sources.title })
        .from(sources)
        .innerJoin(
          classEnrollments,
          and(
            eq(classEnrollments.notebookId, sources.notebookId),
            eq(classEnrollments.studentId, session.user.id),
            eq(classEnrollments.status, "active"),
          ),
        )
        .where(
          and(eq(sources.storageKey, key), eq(sources.isPublished, true)),
        )
        .limit(1);
      sourceRow = enrolled;
    }
    if (!sourceRow) return new Response("Not found", { status: 404 });
    provider = sourceRow.provider;
    title = sourceRow.title;
  }
  try {
    const storage =
      !provider || provider === adapter.storage.name
        ? adapter.storage
        : getStorage(provider as StorageProviderName);
    if (storage.name === "r2") {
      const location = audio
        ? await storage.getSignedUrl(key, 300)
        : await getR2PresignedDownloadUrl(key, title ?? "document");
      return new Response(null, {
        status: 302,
        headers: { Location: location, "Cache-Control": "private, no-store" },
      });
    }
    const { body } = await storage.read(key);
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": audio
          ? audio[1] === "wav"
            ? "audio/wav"
            : "audio/mpeg"
          : "application/octet-stream",
        ...(!audio && { "Content-Disposition": "attachment" }),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
