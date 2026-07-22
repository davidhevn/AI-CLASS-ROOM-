# Go-Live Readiness Report

Date: 2026-07-22  
Target: controlled public pilot  
Decision: **CONDITIONAL GO** (stack is Vercel + InsForge only; DeepSeek still optional)

## Verdict (short)

FastAPI now runs on **InsForge Compute** (Fly under the hood). Public API `/health`, `/ready`, and `/health/db` are green against InsForge. Frontend production points at the Compute URL. Render/Supabase are no longer required for the live path.

## Architecture (live)

```text
Browser → Vercel (Next.js + InsForge Auth)
            ↓ NEXT_PUBLIC_API_URL
       InsForge Compute FastAPI
            ↓ INSFORGE_*
       InsForge DB / Auth / Storage
```

API endpoint: `https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev`  
Frontend: `https://ai-class-room-lac.vercel.app`  
InsForge: `https://di33vg9f.ap-southeast.insforge.app`

## Health matrix (runtime evidence)

| Surface | Check | Result |
|---------|-------|--------|
| Vercel `/` `/login` `/register` | HTTP | **200** |
| InsForge Compute `/health` | HTTP | **200** |
| InsForge Compute `/ready` | HTTP | **200** |
| InsForge Compute `/health/db` | HTTP | **200** connected |
| InsForge Compute `/health/llm` | HTTP | **200** Gemini+Groq ok; DeepSeek missing |
| Render (legacy) | — | Optional fallback only; autoDeploy disabled |

## E2E evidence

Earlier same-day E2E against InsForge-backed FastAPI: `docs/_e2e_online_results.json` — **28 PASS / 0 FAIL** (auth, lecture, questions, quiz, video queue, progress).

## Remaining soft items

1. Add `DEEPSEEK_API_KEY` on Compute if premium LLM path is needed; revoke any leaked historical key.
2. Confirm InsForge email verification codes reach real users.
3. Run lecture **embed** before expecting RAG chat citations.
4. Free Compute tier is `shared-1x` / 512MB / may scale-to-zero (cold start).
5. GitHub Actions billing historically blocked CI.

## Operator notes

- Redeploy API: `npx @insforge/cli compute deploy ./backend --name ai-class-room-api --port 8000 --cpu shared-1x --memory 512 --region sin --env-file ./backend/.env.compute`
- Rotate secrets: `npx @insforge/cli compute update <id> --env-set KEY=value`
- Do **not** manage this Fly app with personal `flyctl` credentials.
