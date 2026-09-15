import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Redirect non-teachers away from teacher-only dashboard pages. */
export async function requireTeacherOrAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profile?.role || "student";
  if (role !== "teacher" && role !== "admin") {
    redirect("/dashboard");
  }

  return { user, role };
}
