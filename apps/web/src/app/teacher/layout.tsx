import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { userAiConfig } from "@notebooklm/core/db/schema";
import { requireTeacherSession } from "@/lib/auth-server";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireTeacherSession();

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
