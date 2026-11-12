import { NotebooksAppChrome } from "@notebooklm/ui/views/notebooks/NotebooksAppChrome";
import { StudentJoinView } from "@notebooklm/ui/views/student/StudentJoinView";
import { redirect } from "next/navigation";
import { getServerUserRole, getSession, type ServerSession } from "@/lib/auth-server";

export default async function StudentJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const [{ code }, session] = await Promise.all([searchParams, getSession()]);
  const cleanCode = (code ?? "").trim().toUpperCase();
  if (!session?.user) {
    const nextUrl = cleanCode
      ? `/student/join?code=${encodeURIComponent(cleanCode)}`
      : "/student/join";
    redirect(`/auth/sign-in?next=${encodeURIComponent(nextUrl)}`);
  }

  if (getServerUserRole(session as ServerSession) !== "student") {
    redirect("/teacher");
  }

  return (
    <>
      <NotebooksAppChrome />
      <StudentJoinView initialCode={cleanCode} />
    </>
  );
}
