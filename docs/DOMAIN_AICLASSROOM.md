# Domain + Cloudflare Workers deploy — aiclassroom.io.vn

## Current status

| Item | Status |
|------|--------|
| Frontend on Cloudflare Workers | **Live** |
| Apex | https://aiclassroom.io.vn |
| WWW | https://www.aiclassroom.io.vn |
| Workers.dev | https://ai-classroom.nguyendaihoangbs05kaka.workers.dev |
| Backend API | InsForge Compute (Fly) |

## Architecture

```text
Browser → aiclassroom.io.vn / www (Cloudflare Worker / OpenNext)
            → InsForge Auth + profiles
            → InsForge Compute FastAPI (API)
```

## Routing (Wrangler)

Configured in `frontend/wrangler.jsonc`:

- `aiclassroom.io.vn` → Workers **Custom Domain**
- `www.aiclassroom.io.vn/*` → Workers **Route** (zone `aiclassroom.io.vn`)

`www` vẫn dùng Route vì hostname còn DNS record quản lý ngoài (API code 100117 nếu gắn Custom Domain). Route vẫn phục vụ app bình thường.

## Redeploy frontend

```bash
cd frontend
npm run deploy
```

## Backend CORS / Auth

Origins/redirects for the new domain live in:

- `insforge.toml` → `npx @insforge/cli config apply --file insforge.toml -y`
- `backend/.env.compute` → `npx @insforge/cli compute deploy ./backend --name ai-class-room-api ...`
