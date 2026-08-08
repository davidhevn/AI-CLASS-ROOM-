# Evaluation Protocol — NCKH Pilot (small cohort)

**Cohort:** 2–3 giảng viên + 8–15 sinh viên  
**Environment:** https://ai-class-room-lac.vercel.app  
**Stack:** Vercel + InsForge Compute API  

## Goals (thuyết minh)

| Metric | Target | Evidence file |
|--------|--------|---------------|
| Bloom question accuracy | ≥ 85% | `backend/evaluation/bloom_review.csv` |
| Video time / 10 min lecture | < 5 min (or recorded actual) | `backend/evaluation/video_bench.csv` |
| SUS | ≥ 68 | `backend/evaluation/sus_responses.csv` |
| Uptime 30 days | ≥ 95% | `backend/evaluation/uptime_log.csv` |
| Languages | VI + EN | `backend/evaluation/language_checklist.csv` |
| RAG quality | 20 test items | `backend/evaluation/rag_bench.csv` |

## Sessions

1. **GV session (90–120 phút):** tạo bài giảng, upload tài liệu mẫu, sinh câu hỏi, review Bloom sheet, submit 1 video job.
2. **SV session A (60 phút):** enroll, xem bài, làm quiz, hỏi RAG chat.
3. **SV session B (30 phút):** hoàn thành SUS form.

See `SCHEDULE.md` for dates.

## Honest reporting rule

Missing or unverified values must remain `null` / empty. Do not invent scores for the thesis.
After CSVs are filled, run:

```bash
node scripts/summarize_acceptance.mjs
```
