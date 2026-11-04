import { createApp } from "@notebooklm/server";
import { webAdapter } from "@/lib/platform-adapter";

export const runtime = "nodejs";
export const maxDuration = 300;

const app = createApp(webAdapter);

const handler = async (req: Request) => {
  try {
    return await app.fetch(req);
  } catch (err) {
    console.error("[API Catch-all Error]:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
