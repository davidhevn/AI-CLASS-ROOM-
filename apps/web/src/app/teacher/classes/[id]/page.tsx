import { NotebookView } from "@notebooklm/ui/views/notebook/NotebookView";
import { requireTeacherSession } from "@/lib/auth-server";

export default async function TeacherClassPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [, { id }] = await Promise.all([requireTeacherSession(), params]);
  return <NotebookView id={id} />;
}
