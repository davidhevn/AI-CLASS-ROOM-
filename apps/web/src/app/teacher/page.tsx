import { NotebooksAppChrome } from "@notebooklm/ui/views/notebooks/NotebooksAppChrome";
import { TeacherDashboardView } from "@notebooklm/ui/views/teacher/TeacherDashboardView";
import { requireTeacherSession } from "@/lib/auth-server";

export default async function TeacherDashboardPage() {
  await requireTeacherSession();
  return (
    <>
      <NotebooksAppChrome />
      <TeacherDashboardView />
    </>
  );
}
