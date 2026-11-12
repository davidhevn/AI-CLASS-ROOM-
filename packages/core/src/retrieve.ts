import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { loadRuntimesForTask, runAgent } from "./agent";
import { getSystemEmbedHandle } from "./ai/factory";
import type { SupportedEmbedDim } from "./ai/providers";
import { sourceChunks, sources } from "./db/schema";
import { embeddingTableForDim, embedQueryFor } from "./ingest/embed";
import { coreDb } from "./runtime";

export type RetrievedChunk = {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  content: string;
  similarity: number;
};

/**
 * Pull the actual postgres reason out of a drizzle / postgres-driver
 * error. Drizzle wraps every DB error with a "Failed query: <SQL>
 * params: [...]" template at the top, then nests the original error
 * (including postgres-style fields like `code`, `severity`, `detail`,
 * `hint`) on `.cause`. Postgres.js / pglite expose those fields
 * directly. This helper:
 *   1. Walks the cause chain (cycle-safe).
 *   2. Picks the first frame that ISN'T the drizzle wrapper.
 *   3. Combines `code`, `message`, `detail`, `hint` into one string
 *      so callers / users see something actionable rather than
 *      "Failed query: ..." with the actual reason hidden underneath.
 */
function extractPgErrorReason(err: unknown): string {
  // biome-ignore lint/suspicious/noExplicitAny: walking unknown error chain
  let cur: any = err;
  const seen = new Set<unknown>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const message: string =
      typeof cur === "string" ? cur : (cur.message ?? String(cur));
    const isDrizzleWrapper =
      typeof message === "string" && message.startsWith("Failed query:");
    if (!isDrizzleWrapper) {
      const parts: string[] = [];
      if (cur.code) parts.push(`[${cur.code}]`);
      parts.push(message);
      if (cur.detail) parts.push(`-- ${cur.detail}`);
      if (cur.hint) parts.push(`(hint: ${cur.hint})`);
      return parts.join(" ").trim();
    }
    cur = (cur as { cause?: unknown }).cause;
  }
  // Whole chain was wrappers — return the topmost one stripped of its
  // SQL/params garbage so the user at least sees "the query failed"
  // rather than 768 floats.
  const top =
    err && typeof err === "object" && "message" in err
      ? String((err as { message: unknown }).message)
      : String(err);
  const stripped = top.split(" params: ")[0]?.replace(/^Failed query:\s*/, "");
  return stripped || top;
}

/* ---------- Query Expansion ---------- */
/* Routes through `runAgent({ kind: "rerank" }, ...)` with empty
 * candidates — see `packages/core/src/agent/runtimes/ai-sdk/index.ts`
 * `runExpand` for the LLM call. The harness's silent error fallback
 * matches the pre-harness `try/catch -> [query]` behaviour. */

async function expandQuery(
  userId: string,
  query: string,
  useSystemAi?: boolean,
): Promise<string[]> {
  const runtimes = useSystemAi
    ? [{ id: "ai-sdk" as const }]
    : await loadRuntimesForTask(userId, "rerank");
  for await (const ev of runAgent(
    { kind: "rerank", userId, query, candidates: [], topK: 0, useSystemAi },
    runtimes,
    { userId, useSystemAi },
  )) {
    if (ev.type === "done") {
      const obj = ev.finalObject as { queries?: string[] } | undefined;
      return obj?.queries ?? [query];
    }
  }
  return [query];
}

/* ---------- LLM Reranking ---------- */
/* Same `kind: "rerank"` task with non-empty candidates; the runtime
 * adapter switches to score mode (`runScore`) and yields a sorted
 * topK slice. The pre-harness short-circuit "if chunks.length <= topK
 * skip the LLM" lives in the adapter now too. */

async function rerankChunks(
  userId: string,
  query: string,
  chunks: {
    chunkId: string;
    sourceId: string;
    sourceTitle: string;
    content: string;
    similarity: number;
  }[],
  topK: number,
  useSystemAi?: boolean,
): Promise<typeof chunks> {
  if (chunks.length <= topK) return chunks;

  const runtimes = useSystemAi
    ? [{ id: "ai-sdk" as const }]
    : await loadRuntimesForTask(userId, "rerank");
  for await (const ev of runAgent(
    { kind: "rerank", userId, query, candidates: chunks, topK, useSystemAi },
    runtimes,
    { userId, useSystemAi },
  )) {
    if (ev.type === "done") {
      const obj = ev.finalObject as { sorted?: typeof chunks } | undefined;
      return obj?.sorted ?? chunks.slice(0, topK);
    }
  }
  return chunks.slice(0, topK);
}

/* ---------- Hybrid Retrieval ---------- */

export async function retrieveForQuery(params: {
  userId: string;
  notebookId: string;
  query: string;
  topK?: number;
  sourceIds?: string[];
  useSystemAi?: boolean;
}): Promise<RetrievedChunk[]> {
  const topK = params.topK ?? 12;
  const db = coreDb();

  // Step 1: Expand query (using either system AI for students or user's chat model).
  const expandedQueries = await expandQuery(
    params.userId,
    params.query,
    params.useSystemAi,
  );

  const baseWhere =
    params.sourceIds && params.sourceIds.length > 0
      ? and(
          eq(sourceChunks.notebookId, params.notebookId),
          inArray(sourceChunks.sourceId, params.sourceIds),
        )
      : eq(sourceChunks.notebookId, params.notebookId);

  // Step 2: Embed the primary query.
  // For students (`useSystemAi`), use system embed handle only when compatible;
  // otherwise fall back gracefully to keyword/chunk retrieval without failing.
  let embedded: {
    vector: number[];
    model: string;
    dim: SupportedEmbedDim;
  } | null = null;

  if (params.useSystemAi) {
    const sysEmbed = getSystemEmbedHandle();
    if (sysEmbed) {
      try {
        const [vector] = await sysEmbed.embed([expandedQueries[0]]);
        if (vector?.length) {
          embedded = {
            vector,
            model: sysEmbed.model,
            dim: sysEmbed.dim as SupportedEmbedDim,
          };
        }
      } catch (err) {
        console.warn("[retrieve] system embed fallback to keyword search", err);
      }
    }
  } else {
    embedded = await embedQueryFor(params.userId, expandedQueries[0]);
  }

  let newResults: {
    chunkId: string;
    sourceId: string;
    content: string;
    metadata: unknown;
    similarity: number;
    sourceTitle: string | null;
  }[] = [];
  let legacyResults: typeof newResults = [];

  if (embedded) {
    const queryVecJson = JSON.stringify(embedded.vector);
    const embTable = embeddingTableForDim(embedded.dim);
    const distance = sql<number>`${embTable.embedding} <=> ${queryVecJson}::vector`;

    const runVectorQuery = () =>
      db
        .select({
          chunkId: sourceChunks.id,
          sourceId: sourceChunks.sourceId,
          content: sourceChunks.content,
          metadata: sourceChunks.metadata,
          similarity: sql<number>`1 - (${distance})`,
          sourceTitle: sources.title,
        })
        .from(embTable)
        .innerJoin(sourceChunks, eq(sourceChunks.id, embTable.chunkId))
        .leftJoin(sources, eq(sources.id, sourceChunks.sourceId))
        .where(and(baseWhere, eq(embTable.model, embedded.model)))
        .orderBy(distance)
        .limit(topK * 2);

    try {
      newResults = await runVectorQuery();
    } catch (err) {
      const reason = extractPgErrorReason(err);
      console.error(
        `[retrieve] vector query failed (dim=${embedded.dim}, model=${embedded.model}, sources=${params.sourceIds?.length ?? "all"}): ${reason}`,
      );
      if (!params.useSystemAi) {
        throw new Error(`Retrieval failed: ${reason}`, { cause: err });
      }
    }

    // Step 3b: Legacy fallback (dual-write window) for 768-dim chunks.
    if (embedded.dim === 768) {
      const legacyDistance = sql<number>`${sourceChunks.embedding} <=> ${queryVecJson}::vector`;
      legacyResults = await db
        .select({
          chunkId: sourceChunks.id,
          sourceId: sourceChunks.sourceId,
          content: sourceChunks.content,
          metadata: sourceChunks.metadata,
          similarity: sql<number>`1 - (${legacyDistance})`,
          sourceTitle: sources.title,
        })
        .from(sourceChunks)
        .leftJoin(sources, eq(sources.id, sourceChunks.sourceId))
        .where(
          and(
            baseWhere,
            isNotNull(sourceChunks.embedding),
            isNull(sourceChunks.embeddingDim),
          ),
        )
        .orderBy(legacyDistance)
        .limit(topK * 2);
    }
  }

  // Step 4: Keyword boost -- additional results matching keywords (expanded + raw).
  const keywords = [...expandedQueries, params.query]
    .join(" ")
    .toLowerCase()
    .split(/[\s,.;:!?()[\]{}"']+/)
    .filter((w) => w.length >= 2);
  const uniqueKeywords = [...new Set(keywords)].slice(0, 8);
  let keywordResults: typeof newResults = [];
  if (uniqueKeywords.length > 0) {
    const keywordPattern = uniqueKeywords
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|");
    try {
      keywordResults = await db
        .select({
          chunkId: sourceChunks.id,
          sourceId: sourceChunks.sourceId,
          content: sourceChunks.content,
          metadata: sourceChunks.metadata,
          similarity: sql<number>`0.5`,
          sourceTitle: sources.title,
        })
        .from(sourceChunks)
        .leftJoin(sources, eq(sources.id, sourceChunks.sourceId))
        .where(
          and(baseWhere, sql`${sourceChunks.content} ~* ${keywordPattern}`),
        )
        .limit(topK * 2);
    } catch {
      // keyword search failed, that's ok
    }
  }

  // If system-AI student chat had neither vector hits nor keyword hits, fetch leading chunks
  // from selected sources so the AI tutor can still answer overview/summary questions.
  if (
    params.useSystemAi &&
    newResults.length === 0 &&
    legacyResults.length === 0 &&
    keywordResults.length === 0
  ) {
    keywordResults = await db
      .select({
        chunkId: sourceChunks.id,
        sourceId: sourceChunks.sourceId,
        content: sourceChunks.content,
        metadata: sourceChunks.metadata,
        similarity: sql<number>`0.35`,
        sourceTitle: sources.title,
      })
      .from(sourceChunks)
      .leftJoin(sources, eq(sources.id, sourceChunks.sourceId))
      .where(baseWhere)
      .limit(topK);
  }

  // Step 5: Merge and deduplicate (vector wins over keyword on collision).
  const seen = new Set<string>();
  const merged: (typeof newResults)[number][] = [];
  for (const r of [...newResults, ...legacyResults, ...keywordResults]) {
    if (!seen.has(r.chunkId)) {
      seen.add(r.chunkId);
      merged.push(r);
    }
  }

  // Step 6: Filter by minimum similarity threshold, but keep a floor of top
  // candidates so cross-lingual queries (e.g. Vietnamese questions on English
  // sources) don't starve the LLM down to 1-2 chunks.
  const MIN_SIMILARITY = 0.3;
  const thresholded = merged.filter((r) => r.similarity >= MIN_SIMILARITY);
  const minFloor = Math.min(4, merged.length);
  const filtered =
    thresholded.length >= minFloor
      ? thresholded
      : merged.slice(0, Math.min(topK, merged.length));

  const candidates = filtered.slice(0, topK * 2).map((r) => ({
    chunkId: r.chunkId,
    sourceId: r.sourceId,
    sourceTitle: r.sourceTitle ?? "Source",
    content: r.content,
    similarity: r.similarity,
  }));

  // Step 7: LLM reranking.
  const reranked = await rerankChunks(
    params.userId,
    params.query,
    candidates,
    topK,
    params.useSystemAi,
  );

  return reranked.map((r) => ({
    chunkId: r.chunkId,
    sourceId: r.sourceId,
    sourceTitle: r.sourceTitle,
    content: r.content,
    similarity: r.similarity,
  }));
}
