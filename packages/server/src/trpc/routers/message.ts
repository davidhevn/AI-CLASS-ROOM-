import { messages } from "@notebooklm/core/db/schema";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { assertClassAccess } from "../../lib/access";
import { protectedProcedure, router } from "../context";
import { MessageSchema } from "../schemas";

export const messageRouter = router({
  list: protectedProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .output(z.array(MessageSchema))
    .query(async ({ input, ctx }) => {
      const { accessRole } = await assertClassAccess(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const userFilter =
        accessRole === "teacher"
          ? or(eq(messages.userId, ctx.user.id), isNull(messages.userId))
          : eq(messages.userId, ctx.user.id);
      return ctx.adapter.db
        .select()
        .from(messages)
        .where(and(eq(messages.notebookId, input.notebookId), userFilter))
        .orderBy(desc(messages.createdAt))
        .limit(100);
    }),
});
