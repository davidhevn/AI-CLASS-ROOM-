import { redirect } from "next/navigation";
import { getDashboardPathForRole, getServerUserRole, requireSession } from "@/lib/auth-server";

export default async function NotebooksPage() {
  const session = await requireSession();
  redirect(getDashboardPathForRole(getServerUserRole(session)));
}
