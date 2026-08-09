/** InsForge server client for Server Components, actions, and route handlers. */

import { createServerClient, refreshAuth } from "@insforge/sdk/ssr";
import { cookies } from "next/headers";
import { isAccessTokenExpiring } from "@/lib/auth/access-token";

async function readFreshAccessToken(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
): Promise<string | null> {
  const accessToken = cookieStore.get("insforge_access_token")?.value ?? null;
  if (accessToken && !isAccessTokenExpiring(accessToken)) {
    return accessToken;
  }

  const refreshToken = cookieStore.get("insforge_refresh_token")?.value;
  if (!refreshToken) {
    return accessToken && !isAccessTokenExpiring(accessToken, 0) ? accessToken : null;
  }

  const result = await refreshAuth({
    cookies: cookieStore,
    refreshToken,
    baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL,
    anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY,
  });

  if (result.error || !result.accessToken) {
    return null;
  }

  // refreshAuth already writes Set-Cookie headers when possible; also mirror
  // onto the Next cookie store used by this request.
  try {
    cookieStore.set("insforge_access_token", result.accessToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    if (result.refreshToken) {
      cookieStore.set("insforge_refresh_token", result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });
    }
  } catch {
    // Cookie mutation can be restricted in some RSC contexts; middleware
    // still refreshes on the next navigation.
  }

  return result.accessToken;
}

export async function createClient() {
  const cookieStore = await cookies();
  const client = createServerClient({
    cookies: cookieStore,
    baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL,
    anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY,
  });

  return {
    auth: {
      async getUser() {
        const { data, error } = await client.auth.getCurrentUser();
        return { data: { user: data?.user ?? null }, error };
      },
      async getSession() {
        const accessToken = await readFreshAccessToken(cookieStore);
        return {
          data: {
            session: accessToken ? { access_token: accessToken } : null,
          },
          error: null,
        };
      },
    },
    from: client.database.from.bind(client.database),
  };
}
