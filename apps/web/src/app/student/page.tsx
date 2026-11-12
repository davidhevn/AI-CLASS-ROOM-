import { NotebooksAppChrome } from "@notebooklm/ui/views/notebooks/NotebooksAppChrome";
import { StudentDashboardView } from "@notebooklm/ui/views/student/StudentDashboardView";
import { requireStudentSession } from "@/lib/auth-server";

export default async function StudentDashboardPage() {
  await requireStudentSession();
  return (
    <>
      <NotebooksAppChrome />
      <StudentDashboardView />
    </>
  );
}
