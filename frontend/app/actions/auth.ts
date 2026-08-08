"use server";

/**
 * Auth Server Actions
 * Handle sign-up, sign-in, and sign-out using InsForge Auth.
 * These run on the server and are called from client components.
 */

import { createAuthActions, createServerClient } from "@insforge/sdk/ssr";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function signUp(formData: FormData) {
  const cookieStore = await cookies();
  const auth = createAuthActions({ cookies: cookieStore });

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

  // Ensure a profile exists even if the DB trigger is unavailable.
  // New self-serve accounts are always students.
  if (data?.user) {
    const client = createServerClient({ cookies: cookieStore });
    const { data: profile } = await client.database
      .from("profiles")
      .select("id")
      .eq("id", data.user.id)
      .single();
    if (!profile) {
      await client.database.from("profiles").insert([
        {
          id: data.user.id,
          email: data.user.email,
          full_name: fullName?.trim() || data.user.email?.split("@", 1)[0] || "Student",
        },
      ]);
    }
  }

  revalidatePath("/", "layout");
  if (data?.requireEmailVerification) {
    redirect("/login?registered=1");
  }
  redirect("/dashboard");
}

export async function signIn(formData: FormData) {
  const cookieStore = await cookies();
  const auth = createAuthActions({ cookies: cookieStore });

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
    const { data: profile } = await client.database
      .from("profiles")
      .select("id")
      .eq("id", data.user.id)
      .single();
    if (!profile) {
      await client.database.from("profiles").insert([
        {
          id: data.user.id,
          email: data.user.email,
          full_name: data.user.email?.split("@", 1)[0] ?? "Student",
        },
      ]);
    }
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signOut() {
  const auth = createAuthActions({ cookies: await cookies() });
  await auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
