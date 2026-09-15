"use server";

/**
 * Auth Server Actions
 * Handle sign-up, sign-in, OAuth, and sign-out using InsForge Auth.
 * These run on the server and are called from client components.
 */

import { createAuthActions, createServerClient } from "@insforge/sdk/ssr";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAppOrigin } from "@/lib/auth/app-origin";
import { ensureProfile } from "@/lib/auth/ensure-profile";
import { safeNextPath } from "@/lib/auth/safe-next";

export async function signUp(formData: FormData) {
  const cookieStore = await cookies();
  const auth = createAuthActions({
    cookies: cookieStore,
    options: {
      accessToken: { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" },
      refreshToken: { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", httpOnly: true },
    },
  });

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const fullName = formData.get("full_name") as string;

  const { data, error } = await auth.signUp({
    email,
    password,
    name: fullName,
  });

  if (error) {
    return { error: error.message };
  }

  if (data?.user) {
    const client = createServerClient({ cookies: cookieStore });
    await ensureProfile(client, data.user, fullName);
  }

  revalidatePath("/", "layout");
  if (data?.requireEmailVerification) {
    redirect("/login?registered=1");
  }
  redirect("/dashboard");
}

export async function signIn(formData: FormData) {
  const cookieStore = await cookies();
  const auth = createAuthActions({
    cookies: cookieStore,
    // Cloudflare Workers require Secure cookies on HTTPS.
    options: {
      accessToken: { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" },
      refreshToken: { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", httpOnly: true },
    },
  });

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const { data, error } = await auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  if (data?.user) {
    const client = createServerClient({ cookies: cookieStore });
    await ensureProfile(client, data.user);
  }

  revalidatePath("/", "layout");
  redirect(safeNextPath(formData.get("next") as string | null));
}

export async function signInWithGoogle(formData: FormData) {
  const cookieStore = await cookies();
  const auth = createAuthActions({ cookies: cookieStore });
  const origin = await getAppOrigin();
  const redirectTo = new URL("/api/auth/callback", origin).toString();
  const next = safeNextPath(formData.get("next") as string | null);

  const { data, error } = await auth.signInWithOAuth("google", {
    redirectTo,
    additionalParams: { prompt: "select_account" },
    skipBrowserRedirect: true,
  });

  if (error || !data?.url || !data?.codeVerifier) {
    redirect(`/login?error=${encodeURIComponent(error?.message || "oauth_init_failed")}`);
  }

  cookieStore.set("insforge_code_verifier", data.codeVerifier, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  cookieStore.set("auth_next", next, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  redirect(data.url);
}

export async function signOut() {
  const auth = createAuthActions({ cookies: await cookies() });
  await auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
