/** InsForge server client for Server Components, actions, and route handlers. */

import { createServerClient } from "@insforge/sdk/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  const client = createServerClient({ cookies: cookieStore });

  return {
    auth: {
      async getUser() {
        const { data, error } = await client.auth.getCurrentUser();
        return { data: { user: data?.user ?? null }, error };
      },
      async getSession() {
        const accessToken = cookieStore.get("insforge_access_token")?.value;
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
