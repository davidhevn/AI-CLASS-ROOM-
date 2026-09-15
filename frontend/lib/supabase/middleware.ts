/** Refresh InsForge sessions and enforce auth-route boundaries. */

import { updateSession as refreshInsForgeSession } from "@insforge/sdk/ssr/middleware";
import type { CookieStore } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/safe-next";

export async function updateSession(request: NextRequest) {
  const response = NextResponse.next({ request });
  const session = await refreshInsForgeSession({
    requestCookies: {
      get: (name) => request.cookies.get(name),
    },
    responseCookies: response.cookies as unknown as CookieStore,
    baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL,
    anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY,
  });

  const isAuthRoute =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/register");
  const isProtectedRoute =
    request.nextUrl.pathname.startsWith("/dashboard");
  const isAuthenticated = Boolean(session.accessToken) && !session.error;

  if (!isAuthenticated && isProtectedRoute) {
    const url = request.nextUrl.clone();
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }

  if (isAuthenticated && isAuthRoute) {
    const url = request.nextUrl.clone();
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    url.pathname = next;
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
