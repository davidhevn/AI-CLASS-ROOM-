/** InsForge browser client — refresh only via same-origin `/api/auth/refresh`. */

import { createBrowserClient } from "@insforge/sdk/ssr";
import {
  ensureBrowserAccessToken,
  readAccessTokenCookie,
  readAccessTokenSubject,
} from "@/lib/auth/browser-token";

export function createClient() {
  const client = createBrowserClient({
    baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL,
    anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY,
    refreshUrl: "/api/auth/refresh",
  });

  return {
    auth: {
      async getUser() {
        const token = await ensureBrowserAccessToken();
        if (!token) {
          return { data: { user: null }, error: null };
        }
        // Avoid SDK getCurrentUser() which can hit InsForge /api/auth/refresh
        // cross-origin (401) when SSR cookies are used.
        const id = readAccessTokenSubject(token);
        return {
          data: {
            user: id ? { id } : null,
          },
          error: null,
        };
      },
      async getSession() {
        const accessToken = await ensureBrowserAccessToken();
        return {
          data: {
            session: accessToken
              ? { access_token: accessToken }
              : null,
          },
          error: null,
        };
      },
    },
    from: client.database.from.bind(client.database),
  };
}

export { readAccessTokenCookie, ensureBrowserAccessToken };
