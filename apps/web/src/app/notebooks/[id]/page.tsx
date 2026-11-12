import { redirect } from "next/navigation";
import { getServerUserRole, requireSession } from "@/lib/auth-server";

export default async function NotebookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([requireSession(), params]);
  if (getServerUserRole(session) === "student") {
    redirect(`/student/classes/${id}`);
  }
  redirect(`/teacher/classes/${id}`);
}
