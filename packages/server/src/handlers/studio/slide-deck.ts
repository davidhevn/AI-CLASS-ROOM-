import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import { and, eq } from "drizzle-orm";
import type { PlatformAdapter } from "../../adapter";
import { renderSlideDeck, SlideDeckSchema } from "../../studio/slide-deck";

export async function slideDeckAssetHandler(
  req: Request,
  adapter: PlatformAdapter,
  outputId: string,
) {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  const [output] = await adapter.db
    .select({
      title: studioOutputs.title,
      content: studioOutputs.content,
      status: studioOutputs.status,
    })
    .from(studioOutputs)
    .innerJoin(notebooks, eq(studioOutputs.notebookId, notebooks.id))
    .where(
      and(
        eq(studioOutputs.id, outputId),
        eq(studioOutputs.kind, "slide-deck"),
        eq(notebooks.userId, session.user.id),
      ),
    )
    .limit(1);
  if (!output || output.status !== "ready")
    return new Response("Slide deck not found", { status: 404 });
  try {
    const file = await renderSlideDeck(SlideDeckSchema.parse(output.content));
    const name =
      output.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") ||
      "ai-classroom-slides";
    const body = new Uint8Array(file);
    return new Response(body, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${name}.pptx"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Slide deck is invalid", { status: 422 });
  }
}
