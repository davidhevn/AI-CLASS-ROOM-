# Public Pilot Runbook

## Release gates

A release is `GO` only when all conditions are true:

- The leaked DeepSeek key has been revoked and replaced in local, Render, and GitHub secrets.
- All pending InsForge migrations have been applied after a verified backup.
- Backend `/health`, `/ready`, and `/openapi.json` return successfully.
- Backend lint/tests, frontend lint/typecheck/build, dependency audit, secret scan, and Chromium E2E pass.
- Teacher and student smoke accounts complete the core flow without authorization leakage.
- No open critical/high security issue exists.

## Pre-deploy

1. Run `npx @insforge/cli backups create --name pre-pilot --wait`.
2. Verify the backup with `npx @insforge/cli backups latest`.
3. Apply pending schema changes with `npx @insforge/cli db migrations up --all`.
4. Promote verified teacher accounts explicitly:

   ```sql
   update public.profiles set role = 'teacher' where id = '<verified-user-id>';
   ```

5. Set Render environment variables from `backend/.env.example`, including the
   server-only `INSFORGE_API_KEY`, with `DEBUG=false` and `ENABLE_LTI_DEMO=false`.
6. Set Vercel and GitHub secrets, including `NEXT_PUBLIC_INSFORGE_URL`,
   `NEXT_PUBLIC_INSFORGE_ANON_KEY`, and `NEXT_PUBLIC_API_URL`.

## Deployment order

1. Deploy backend.
2. Confirm `/health` is alive and `/ready` is ready.
3. Run API smoke tests with teacher and student accounts.
4. Deploy frontend.
5. Run Playwright against the production candidate.
6. Open access only to the initial pilot cohort.

## Monitoring and rollback thresholds

Rollback or disable the affected feature when any condition occurs:

- Authentication or cross-user data exposure.
- Answer keys visible before quiz completion.
- Error rate above 5% for 10 minutes.
- Readiness fails for 5 minutes.
- AI quota/cost exceeds the configured daily limit.
- Video jobs fail above 30% in a 30-minute window.

Rollback procedure:

1. Disable new registrations and AI/video actions.
2. Roll Vercel and Render back to the last known-good deployment.
3. Do not reverse security/RLS policies to restore functionality.
4. Restore data only from the pre-migration backup after confirming data loss or corruption.
5. Record timeline, affected users, scope, and remediation.

## Smoke checklist

- Student self-registration always creates the `student` role.
- Unenrolled students receive 403 for private lectures, quizzes, chat, and progress.
- Teacher can upload a supported document (≤50MB); pipeline reaches `done` (or retry via reprocess); generate and review questions.
- Student never receives `correct_answer` or `explanation` before submission.
- Quiz rejects foreign question IDs, wrong session/quiz pairs, duplicate submissions, and late submissions.
- RAG citations refer to the selected lecture.
- Video output includes watermark and requested subtitles; failed jobs can retry at most three times.
- Signed document/video URLs expire and private buckets cannot be listed anonymously.

## Pilot operations

- Start with at most 5 teachers and 20 students.
- Use non-sensitive course material during the first week.
- Review errors, latency, AI quota, and failed jobs daily.
- Measure uptime continuously; do not claim a 30-day uptime result until 30 days have elapsed.
