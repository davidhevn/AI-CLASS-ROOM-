import { StudentClassView } from "@notebooklm/ui/views/student/StudentClassView";
import { requireStudentSession } from "@/lib/auth-server";

export default async function StudentClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; exam?: string }>;
}) {
  const [, { id }, { tab, exam }] = await Promise.all([
    requireStudentSession(),
    params,
    searchParams,
  ]);
  return <StudentClassView id={id} initialTab={tab} initialExamId={exam} />;
}
