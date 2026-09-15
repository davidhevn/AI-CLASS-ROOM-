import { NextResponse, type NextRequest } from "next/server";
import { createAuthActions, createServerClient } from "@insforge/sdk/ssr";
import { ensureProfile } from "@/lib/auth/ensure-profile";
import { safeNextPath } from "@/lib/auth/safe-next";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("insforge_code");
  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError || !code) {
    const message = oauthError || "oauth_failed";
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(message)}`, request.url)
    );
  }

  const codeVerifier = request.cookies.get("insforge_code_verifier")?.value;
  if (!codeVerifier) {
    return NextResponse.redirect(new URL("/login?error=missing_verifier", request.url));
  }

  const next = safeNextPath(request.cookies.get("auth_next")?.value);
  const response = NextResponse.redirect(new URL(next, request.url));
  const auth = createAuthActions({
    requestCookies: request.cookies,
    responseCookies: response.cookies,
    options: {
      accessToken: { path: "/", sameSite: "lax", secure: true },
      refreshToken: { path: "/", sameSite: "lax", secure: true, httpOnly: true },
    },
  });

  const { data, error } = await auth.exchangeOAuthCode(code, codeVerifier);
  if (error || !data?.user) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(error?.message || "exchange_failed")}`,
        request.url
      )
    );
  }

  response.cookies.delete("insforge_code_verifier");
  response.cookies.delete("auth_next");

  try {
    const client = createServerClient({
      cookies: {
        get(name: string) {
          return response.cookies.get(name)?.value ?? request.cookies.get(name)?.value;
        },
      },
    });
    await ensureProfile(client, data.user);
  } catch (profileError) {
    console.error("OAuth profile ensure failed", profileError);
  }

  return response;
}
