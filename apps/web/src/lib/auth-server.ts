import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export type ServerSession = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>;
export type ServerUser = ServerSession["user"];

/**
 * Get the current session from request cookies.
 * Returns null if not authenticated.
 */
export async function getSession() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  return session;
}

export type ServerRole = "teacher" | "student" | "admin";

export function getServerUserRole(session: ServerSession): ServerRole {
  const raw = (session.user as { role?: string }).role;
  if (raw === "student" || raw === "admin" || raw === "teacher") return raw;
  return "teacher";
}

export function getDashboardPathForRole(role: ServerRole): string {
  return role === "student" ? "/student" : "/teacher";
}

/**
 * Require authentication. Redirects to sign-in if no session.
 * Returns the validated session (never null).
 */
export async function requireSession(): Promise<ServerSession> {
  const session = await getSession();
  if (!session?.user) {
    redirect("/auth/sign-in");
  }
  return session as ServerSession;
}

/** Require teacher/admin role; students are redirected to `/student`. */
export async function requireTeacherSession(): Promise<ServerSession> {
  const session = await requireSession();
  if (getServerUserRole(session) === "student") {
    redirect("/student");
  }
  return session;
}

/** Require student role; teachers are redirected to `/teacher`. */
export async function requireStudentSession(): Promise<ServerSession> {
  const session = await requireSession();
  if (getServerUserRole(session) !== "student") {
    redirect("/teacher");
  }
  return session;
}

/**
 * For auth pages: redirect to the role dashboard if already authenticated.
 */
export async function redirectIfAuthenticated() {
  const session = await getSession();
  if (session?.user) {
    redirect(
      getDashboardPathForRole(getServerUserRole(session as ServerSession)),
    );
  }
}
