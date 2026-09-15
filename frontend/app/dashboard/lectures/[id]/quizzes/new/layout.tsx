import { requireTeacherOrAdmin } from "@/lib/auth/require-teacher";

export default async function NewQuizLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireTeacherOrAdmin();
  return children;
}
