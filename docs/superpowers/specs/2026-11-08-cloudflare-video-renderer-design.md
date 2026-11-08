# Cloudflare video renderer design

## Goal

Create a durable video-rendering pipeline that turns a Video Lecture Studio
payload into a downloadable MP4 without exposing a user's FPT credential to the
browser or to Cloudflare.

## Scope

The existing Next.js/Vercel app remains the system of record for users,
notebooks, studio outputs, and encrypted provider credentials. A new Cloudflare
project performs only the CPU-bound render work.

## Architecture

```
Vercel API -> signed render request -> Cloudflare Worker -> Queue -> Container
     ^                                                               |
     +--------------- signed status callback <- R2 MP4 + VTT --------+
```

1. The Vercel handler creates a `studio_outputs` row with `status=generating`.
2. It serializes a validated render manifest: output id, title, slide payload,
   subtitle text, and presigned input/output URLs. It signs the request with
   `VIDEO_RENDERER_SHARED_SECRET` and posts it to the Cloudflare Worker.
3. The Worker validates timestamp, HMAC signature, payload size and schema,
   then writes a small job message to Cloudflare Queue. It returns `202`.
4. The Queue consumer starts an isolated Container. The container downloads
   only the manifest's temporary signed inputs, invokes FFmpeg to compose video
   frames plus narration and captions, and writes MP4 and VTT to R2.
5. The Worker posts an HMAC-signed completion/failure callback to Vercel.
   Vercel alone updates the database. The player consumes its existing
   `assetUrl` property and enables its native media/download controls.

## Security boundaries

- The browser never sees FPT or R2 write credentials.
- Vercel generates narration and copies it to R2 before queuing a render job.
- Worker requests and completion callbacks use a versioned HMAC signature,
  timestamp freshness window, and constant-time comparison.
- Render input and output URLs are short-lived. The worker cannot update Neon
  or read arbitrary application storage.
- R2 objects stay private; downloads are served through the existing app file
  authorization endpoint or a short-lived signed URL.

## Cloudflare resources

- Workers Paid plan
- one Queue plus a dead-letter queue
- one Container image with FFmpeg, fonts, and a minimal HTTP render service
- one private R2 bucket (`ai-classroom-media`), used only for render inputs and
  outputs

The initial container is `standard-3` (2 vCPU, 8 GiB RAM). It processes one
job at a time; concurrency can be increased only after measuring memory and
render duration.

## Failure model

- Vercel dispatch failure leaves the output in error with a retryable message.
- Queue retries transient render failures three times, then moves the job to
  the dead-letter queue.
- Each job is idempotent by studio-output id. A duplicate message observes the
  existing R2 output and exits successfully.
- A callback that is stale, unsigned, or for a different user/output is
  rejected.
- The UI polls the output row and offers a retry action after terminal failure.

## Delivery order

1. Define signed manifest/callback contracts and a renderer client in core.
2. Add Vercel render dispatch and callback endpoints with tests.
3. Add Cloudflare Worker, Queue configuration, Container image, and local
   fixture render tests.
4. Provision R2/Queue/secrets, deploy the worker, then run an end-to-end FPT
   TTS -> MP4 production test.

## Explicit non-goals

- Browser-side video rendering or screen recording.
- Passing per-user FPT keys to Cloudflare.
- Migrating the entire Vercel app/database to Cloudflare.
- AI lip movement generation in the first renderer release; the first asset is
  a high-quality narrated slide video with avatar composition and captions.
