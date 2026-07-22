/** InsForge browser client with SSR session refresh support. */

import { createBrowserClient } from "@insforge/sdk/ssr";

export function createClient() {
  const client = createBrowserClient();

  return {
    auth: {
      async getUser() {
        const { data, error } = await client.auth.getCurrentUser();
        return { data: { user: data?.user ?? null }, error };
      },
      async getSession() {
        const accessToken = document.cookie
          .split("; ")
          .find((entry) => entry.startsWith("insforge_access_token="))
          ?.split("=")
          .slice(1)
          .join("=");
        return {
          data: {
            session: accessToken
              ? { access_token: decodeURIComponent(accessToken) }
              : null,
          },
          error: null,
        };
      },
    },
    from: client.database.from.bind(client.database),
  };
}
