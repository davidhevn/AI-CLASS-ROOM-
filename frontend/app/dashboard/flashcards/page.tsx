import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import FlashcardDeck from "@/components/flashcard/FlashcardDeck";

export const metadata = { title: "Flashcard | AI Class Room" };

export default async function FlashcardsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "student") {
    redirect("/dashboard");
  }

  return (
    <div className="db-main">
      <div className="db-topbar">
        <div>
          <p className="db-topbar-title">Flashcard Ôn tập</p>
          <p className="db-topbar-subtitle">
            Ôn lại các câu hỏi bạn đã trả lời sai để lấp đầy lỗ hổng kiến thức
          </p>
        </div>
      </div>
      <div className="db-content">
        <Suspense fallback={<div className="flash-container"><div className="animate-pulse"><div className="h-64 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700"></div></div></div>}>
          <FlashcardDeck />
        </Suspense>
      </div>
    </div>
  );
}

