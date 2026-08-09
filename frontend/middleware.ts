/**
 * Edge middleware for InsForge session refresh and route protection.
 * Kept as middleware.ts (Edge) for Cloudflare OpenNext compatibility.
 */

import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/register"],
};
