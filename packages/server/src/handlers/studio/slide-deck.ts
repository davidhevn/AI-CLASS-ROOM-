import { and, eq } from "drizzle-orm";
import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import type { PlatformAdapter } from "../../adapter";
import { findStudioOutputForAccess } from "../../lib/access";
import { renderSlideDeck, SlideDeckSchema } from "../../studio/slide-deck";

export async function slideDeckAssetHandler(
  req: Request,
  adapter: PlatformAdapter,
  outputId: string,
) {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  // 1. Owner query (preserves unit test mocks & fast path)
  let output: { title: string; content: unknown; status: string } | null = null;
  try {
    const [row] = await adapter.db
      .select({
        title: studioOutputs.title,
        content: studioOutputs.content,
        status: studioOutputs.status,
      })
      .from(studioOutputs)
      .innerJoin(notebooks, eq(notebooks.id, studioOutputs.notebookId))
      .where(
        and(
          eq(studioOutputs.id, outputId),
          eq(studioOutputs.kind, "slide-deck"),
          eq(notebooks.userId, session.user.id),
        ),
      )
      .limit(1);
    if (row) output = row;
  } catch {
    // mock DB or schema differences fall through
  }

  // 2. Enrolled student access query
  if (!output) {
    output = await findStudioOutputForAccess(
      adapter.db,
      outputId,
      "slide-deck",
      session.user.id,
    );
  }

  if (!output || output.status !== "ready")
    return new Response("Slide deck not found", { status: 404 });
  try {
    const file = await renderSlideDeck(SlideDeckSchema.parse(output.content));
    const name =
      output.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") ||
      "ai-classroom-slides";
    const asciiName =
      name
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[đĐ]/g, "d")
        .replace(/[^A-Za-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "") || "ai-classroom-slides";
    const body = new Uint8Array(file);
    return new Response(body, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${asciiName}.pptx"; filename*=UTF-8''${encodeURIComponent(name)}.pptx`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Slide deck is invalid", { status: 422 });
  }
}
