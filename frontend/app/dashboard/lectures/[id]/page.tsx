import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLecture } from "@/app/actions/lectures";
import LectureDetailClient from "./LectureDetailClient";

export default async function LectureDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=session_expired");

  const lecture = await getLecture(id);
  if (!lecture) redirect("/dashboard/lectures");

  return (
    <LectureDetailClient
      initialLecture={lecture}
      userId={user.id}
    />
  );
}
