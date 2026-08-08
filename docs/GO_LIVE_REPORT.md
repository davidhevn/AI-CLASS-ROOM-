# Go-Live Readiness Report

Date: 2026-08-08  
Target: controlled small-cohort pilot (2–3 teachers + 8–15 students)  
Decision: **GO for small cohort pilot** (not campus-wide public launch)

## Verdict (short)

Production stack is live: Vercel frontend + InsForge Auth/DB/Storage + InsForge Compute FastAPI. Auth/login smoke passed on 2026-08-08. Course data remains API-mediated (PostgREST revoked for lecture/quiz tables). NCKH evaluation package and uptime probing have started; full acceptance numbers still require the T09–T10 cohort and a 30-day uptime window.

## Architecture (live)

```text
Browser → Vercel (Next.js + InsForge Auth)
            ↓ NEXT_PUBLIC_API_URL
       InsForge Compute FastAPI
            ↓ INSFORGE_*
       InsForge DB / Auth / Storage
```

| Surface | URL |
|---------|-----|
| Frontend | https://ai-class-room-lac.vercel.app |
| API | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev |
| InsForge | https://di33vg9f.ap-southeast.insforge.app |
| API docs | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/docs |

## Health matrix (runtime evidence)

| Surface | Check | Result |
|---------|-------|--------|
| Vercel `/` `/login` `/register` | HTTP | **200** |
| InsForge Compute `/health` `/ready` `/health/db` | HTTP | **200** |
| InsForge Compute `/health/llm` | HTTP | Gemini+Groq ok; DeepSeek optional/missing |
| Smoke register/login → dashboard | Playwright | **PASS** (`docs/_smoke_m1_results.json`) |
| Prior E2E | JSON | 28 PASS / 0 FAIL (`docs/_e2e_online_results.json`) |

## Security / auth notes

- `handle_new_user` trigger creates `profiles` as `student` on signup (migration `20260808030905_ensure-profile-on-signup`).
- Teacher promotion is explicit SQL (`scripts/promote_teacher.sql`). Owner `davidhoangem@gmail.com` promoted to `teacher` for pilot ops.
- Dashboard stats use FastAPI analytics (`/api/analytics/overview`, `/api/analytics/me`), not direct PostgREST on course tables.

## Soft items (do not block small pilot)

1. Re-run video jobs in GV sessions (historical jobs failed).
2. Schedule `node scripts/uptime_probe.mjs` every 15 minutes for 30 days.
3. Collect SUS ≥10 responses and expand Bloom reviews with real ICTU teachers.
4. Embed lectures before claiming RAG citations.
5. Add `DEEPSEEK_API_KEY` only if premium LLM comparison is needed.

## Operator notes

- Redeploy API: `npx @insforge/cli compute deploy ./backend --name ai-class-room-api --port 8000 --cpu shared-1x --memory 512 --region sin --env-file ./backend/.env.compute`
- Evaluation summarize: `node scripts/summarize_acceptance.mjs`
- Uptime: [`docs/UPTIME_MONITORING.md`](UPTIME_MONITORING.md)
- Pilot runbook: [`docs/PILOT_RUNBOOK.md`](PILOT_RUNBOOK.md)
