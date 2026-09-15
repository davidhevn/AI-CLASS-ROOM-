import { requireTeacherOrAdmin } from "@/lib/auth/require-teacher";

export default async function NewLectureLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireTeacherOrAdmin();
  return children;
}
