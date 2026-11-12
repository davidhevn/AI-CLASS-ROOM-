import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { userAiConfig } from "@notebooklm/core/db/schema";
import { getServerUserRole, requireSession } from "@/lib/auth-server";

/**
 * Legacy `/notebooks/*` layout: students are redirected to `/student`,
 * while teachers must pass onboarding before accessing courses.
 */
export default async function NotebooksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  if (getServerUserRole(session) === "student") {
    redirect("/student");
  }

  const [cfg] = await db
    .select()
    .from(userAiConfig)
    .where(eq(userAiConfig.userId, session.user.id))
    .limit(1);

  const prefs = (cfg?.preferences as { chat?: string[] } | null) ?? {};
  const codingAgentRuntimes = new Set(["claude-agent-sdk", "codex-cli"]);
  const hasCodingAgentChat =
    Array.isArray(prefs.chat) &&
    prefs.chat.length > 0 &&
    codingAgentRuntimes.has(prefs.chat[0]!);
  const chatConfigured =
    (!!cfg?.chatProvider && !!cfg?.chatModel) || hasCodingAgentChat;

  const onboarded =
    cfg?.onboardedAt &&
    chatConfigured &&
    cfg.embeddingProvider &&
    cfg.embeddingModel &&
    cfg.embeddingDim;

  if (!onboarded) {
    redirect("/onboarding");
  }

  return <>{children}</>;
}
