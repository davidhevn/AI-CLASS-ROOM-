# AI Class Room video renderer

This Worker accepts authenticated render jobs from the Vercel application,
places them on Cloudflare Queues, and invokes a short-lived FFmpeg Container.
The Container receives only R2 presigned URLs; it never receives an FPT API key
or R2 credentials.

## One-time Cloudflare setup

1. Sign in on the deploy machine: `wrangler login`.
2. Ensure the account is enabled for Cloudflare Workers Paid and Containers.
3. Create the private resources (names must match `wrangler.jsonc`):

   ```sh
   wrangler queues create ai-classroom-video-render
   wrangler queues create ai-classroom-video-render-dlq
   wrangler r2 bucket create ai-classroom-media
   ```

4. Set Worker secrets from this directory. Generate two distinct random values
   of at least 32 characters. `RENDERER_SHARED_SECRET` must exactly match the
   Vercel `VIDEO_RENDERER_SHARED_SECRET`.

   ```sh
   wrangler secret put RENDERER_SHARED_SECRET
   wrangler secret put CONTAINER_SHARED_SECRET
   wrangler deploy
   ```

5. In Vercel, configure production environment variables:

   ```text
   VIDEO_RENDERER_URL=https://ai-classroom-video-renderer.<your-subdomain>.workers.dev
   VIDEO_RENDERER_SHARED_SECRET=<same RENDERER_SHARED_SECRET>
   R2_ACCOUNT_ID=<account id>
   R2_ACCESS_KEY_ID=<R2 API token access key>
   R2_SECRET_ACCESS_KEY=<R2 API token secret>
   R2_BUCKET=ai-classroom-media
   FPT_TTS_API_KEY=<only if no user-level FPT provider is configured>
   ```

`R2_PUBLIC_BASE_URL` is intentionally not required: output objects stay
private. Learners request `/api/studio/video-assets/:id`; after ownership is
checked, the app issues a five-minute signed R2 redirect. Appending
`?download=1` adds a signed attachment disposition for MP4 download.

## Local verification

Run `bun --filter @notebooklm/video-renderer typecheck`. Building the Container
locally requires Docker Desktop or a Docker-compatible daemon; `wrangler deploy
--dry-run` will also invoke Docker because it validates and builds the FFmpeg
image.
