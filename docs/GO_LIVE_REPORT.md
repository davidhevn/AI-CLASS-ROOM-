# Go-Live Readiness Report

Date: 2026-07-22  
Target: controlled public pilot  
Decision: **NO-GO**

## Verdict (short)

Core product flows work end-to-end against InsForge + FastAPI when the API has `INSFORGE_*` configured. Production Render still points at the dead Supabase host, so the public stack is **not** ready until Render secrets are updated and redeployed.

## Health matrix (runtime evidence)

| Surface | Check | Result | Evidence |
|---------|-------|--------|----------|
| Vercel `/` `/login` `/register` | HTTP | **200** | Probe 2026-07-22 |
| Vercel frontend redeploy | InsForge env + `next.config` fix | **READY** | `dpl_4vBCpsmYEQb7CdckGCLMv5AfJsa6` then follow-up restore deploy |
| InsForge `public-config` | HTTP | **200** | `di33vg9f.ap-southeast.insforge.app` |
| InsForge tables | metadata | **12 app tables** | `profiles`, `lectures`, `questions`, `quizzes`, … |
| Render `/health` | HTTP | **200** | `ai-class-room-backend.onrender.com` |
| Render `/ready` | HTTP | **404** | Route not on currently deployed build |
| Render `/health/db` | HTTP | **503** | `Name or service not known` (legacy Supabase DNS) |
| Render `/health/llm` | HTTP | **200** | Gemini + Groq configured & tested ok; DeepSeek missing |
| Tunnel FastAPI `/ready` (InsForge) | HTTP | **200** ×3 | Local uvicorn + cloudflared during E2E |

## E2E checklist (2026-07-22)

API under test: temporary Cloudflare tunnel to local FastAPI with InsForge credentials (Render DB path was broken). Frontend: `https://ai-class-room-lac.vercel.app`.

Artifact: `docs/_e2e_online_results.json` — **28 PASS / 0 FAIL**.

| Flow | Result | Notes |
|------|--------|-------|
| Auth register/login (student + teacher) | **PASS** | Teacher promoted via InsForge `profiles.role='teacher'` |
| Lecture create + publish + enroll | **PASS** | Teacher enrolls student by email |
| Questions generate + teacher bank | **PASS** | Gemini/Groq path |
| Student bank access | **PASS** | Expected **403** (bank is teacher-only) |
| Quiz create/start/submit | **PASS** | Score 10/10 after `upsert(on_conflict=…)` adapter fix |
| RAG chat | **PASS*** | **400** “chưa có embeddings” — expected without embed step |
| Video create job | **PASS** | Job queued; Edge TTS later failed 403 in background (non-blocking for queue accept) |
| Watch progress update/get | **PASS** | |
| Frontend routes | **PASS** | `/` `/login` `/register` 200; `/dashboard/progress` 307→login |

\*Chat is gated until teacher runs embed; not an API-key outage.

## API key / secret status (names only)

| Key | Status | How detected | Action for you |
|-----|--------|--------------|----------------|
| `INSFORGE_URL` / `INSFORGE_ANON_KEY` / `INSFORGE_API_KEY` on **Render** | **Missing / not applied** | Render `/health/db` NXDOMAIN; no InsForge | Set all three on Render Dashboard → Manual Deploy |
| `NEXT_PUBLIC_INSFORGE_URL` / `NEXT_PUBLIC_INSFORGE_ANON_KEY` on **Vercel** | **Set** (re-synced) | Vercel env ls + redeploy | Keep; do not commit values |
| `NEXT_PUBLIC_API_URL` | **Render URL restored** | Was temporarily tunnel for E2E; restored to `https://ai-class-room-backend.onrender.com` | After Render InsForge works, redeploy frontend once |
| `GEMINI_API_KEY` | **OK on local E2E API + Render LLM probe** | `/health/llm` gemini ok; question gen 200 | Keep |
| `GROQ_API_KEY` | **OK** | `/health/llm` groq ok | Keep |
| `DEEPSEEK_API_KEY` | **Missing** on probed API | `/health/llm` deepseek=missing | Add new key on Render; **revoke any leaked historical key** |
| `HF_API_TOKEN` | **Present locally**; video job accepts create | Job queued; lip-sync may still fail later | Confirm on Render; watch job status |
| InsForge email / SMTP | Custom SMTP **off**; platform mail previously worked | `require_email_verification` restored **true** | Confirm verification emails for real users |
| GitHub Actions billing | Historical block | Prior CI denials | Raise spending limit / verify Actions |

## Code fixes shipped this verification

- `/ready` and startup video recovery gated on `INSFORGE_*` (not Supabase).
- Removed frontend localhost debug ingest and backend `debug_log` instrumentation.
- `render.yaml` includes `DEEPSEEK_API_KEY` + `HF_SPACE_URL`.
- `next.config.ts` prefers Vercel `process.env` over missing parent `.env.local`.
- InsForge adapter: longer timeout; `upsert(..., on_conflict=)`.
- Quiz submit no longer 500s on student_answers upsert.

## Remaining blockers before GO

1. **Render Dashboard (required):** set `INSFORGE_URL`, `INSFORGE_ANON_KEY`, `INSFORGE_API_KEY`, `ALLOWED_ORIGINS=https://ai-class-room-lac.vercel.app`, `DEBUG=false`, `ENABLE_LTI_DEMO=false`, plus LLM/HF keys; deploy latest `main` so `/ready` exists; confirm `/ready` = 200 three times.
2. **DeepSeek:** revoke leaked key; add fresh `DEEPSEEK_API_KEY` if premium path is needed.
3. **CI:** clear GitHub Actions billing block and get a green backend workflow.
4. **Email verification:** confirm students receive InsForge verification codes with SMTP still disabled.
5. **Embeddings:** run lecture embed before expecting RAG chat citations.
6. Soft metrics still open: Bloom accuracy, SUS, 30-day uptime.

## Decision

**NO-GO** for public pilot traffic on the full Vercel→Render→InsForge path until Render InsForge secrets are live and `/ready` is green on the public API host.

Local/tunnel E2E proves the application logic is ready; infrastructure cutover on Render is the remaining hard gate.
