type AuthUser = {
  id: string;
  email?: string | null;
  user_metadata?: { full_name?: string; name?: string } | null;
  profile?: { name?: string } | null;
};

/** Ensure a profiles row exists for the authenticated user. */
export async function ensureProfile(
  // InsForge client typing is too deep for a thin helper; keep runtime-only.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: any,
  user: AuthUser,
  preferredName?: string | null
) {
  const { data: profile } = await client.database
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .single();

  if (profile) return;

  const fullName =
    preferredName?.trim() ||
    user.profile?.name?.trim() ||
    user.user_metadata?.full_name?.trim() ||
    user.user_metadata?.name?.trim() ||
    user.email?.split("@", 1)[0] ||
    "Student";

  await client.database.from("profiles").insert([
    {
      id: user.id,
      email: user.email,
      full_name: fullName,
    },
  ]);
}
