"use client";

import { type Auth, AuthProvider } from "@notebooklm/ui/contexts";
import { type ReactNode, useMemo } from "react";
import { authClient, signIn, signOut, signUp, useSession } from "@/lib/auth-client";

export function AuthBridge({ children }: { children: ReactNode }) {
  const session = useSession();

  const auth: Auth = useMemo(
    () => ({
      user: session.data?.user
        ? {
            id: session.data.user.id,
            name: session.data.user.name,
            email: session.data.user.email,
            image: session.data.user.image,
            emailVerified: session.data.user.emailVerified,
            role: (() => {
              const r = (session.data.user as { role?: string }).role;
              return r === "student" || r === "admin" || r === "teacher"
                ? r
                : "teacher";
            })(),
            mustChangePassword: Boolean(
              (session.data.user as { mustChangePassword?: boolean })
                .mustChangePassword,
            ),
          }
        : null,
      status: session.isPending
        ? "loading"
        : session.data?.user
          ? "authenticated"
          : "unauthenticated",
      async signIn(input) {
        const r = await signIn.email({
          email: input.email,
          password: input.password,
        });
        return { error: r.error?.message };
      },
      async signUp(input) {
        const r = await signUp.email({
          email: input.email,
          password: input.password,
          name: input.name,
        });
        return { error: r.error?.message };
      },
      async signOut() {
        await signOut();
      },
      async updateProfile(input) {
        try {
          await authClient.updateUser({ name: input.name });
          return {};
        } catch (err) {
          return { error: err instanceof Error ? err.message : "Update failed" };
        }
      },
      async changePassword(input) {
        try {
          const r = await authClient.changePassword({
            currentPassword: input.currentPassword,
            newPassword: input.newPassword,
            revokeOtherSessions: false,
          });
          return { error: r.error?.message };
        } catch (err) {
          return {
            error:
              err instanceof Error ? err.message : "Password change failed",
          };
        }
      },
    }),
    [session.data, session.isPending],
  );

  return <AuthProvider auth={auth}>{children}</AuthProvider>;
}
