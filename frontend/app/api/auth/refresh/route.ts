import { createRefreshAuthRouter } from "@insforge/sdk/ssr";

// Explicit env so Cloudflare Worker runtime (wrangler vars/secrets) is used.
export const { POST } = createRefreshAuthRouter({
  baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL,
  anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY,
});
