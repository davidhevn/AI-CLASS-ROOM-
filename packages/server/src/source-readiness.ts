import { sourceChunks, sources } from "@notebooklm/core/db/schema";
import { and, eq } from "drizzle-orm";
import type { PlatformAdapter } from "./adapter";

export const SOURCE_NOT_READY_MESSAGE =
  "Hãy thêm ít nhất một tài liệu đã sẵn sàng trước khi tạo học liệu.";

/**
 * A source can be used to ground generated material only after ingestion and
 * embedding have completed. Keep this check at the server boundary so direct
 * API calls cannot create doomed generation jobs.
 */
export async function hasReadySource(
  adapter: PlatformAdapter,
  notebookId: string,
): Promise<boolean> {
  const [source] = await adapter.db
    .select({ id: sources.id })
    .from(sources)
    .innerJoin(sourceChunks, eq(sourceChunks.sourceId, sources.id))
    .where(and(eq(sources.notebookId, notebookId), eq(sources.status, "ready")))
    .limit(1);

  return Boolean(source);
}
