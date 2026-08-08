# Pilot evaluation schedule (T09–T10/2026)

Update dates when cohort is confirmed. Default window: September–October 2026.

| Date | Session | Who | Location | Deliverable |
|------|---------|-----|----------|-------------|
| TBD (week 1 T09) | Kickoff + accounts | Chủ nhiệm + 2–3 GV | Online / ICTU lab | Teacher roles promoted; materials shared |
| TBD (week 2 T09) | GV hands-on | 2–3 GV | Lab | Bloom reviews started; 1+ video job each |
| TBD (week 1 T10) | SV session A | 8–15 SV | Lab | Quiz + RAG logs |
| TBD (week 1–2 T10) | SV session B + SUS | same SV + GV | Lab / Form | `sus_responses.csv` filled |
| TBD (week 3 T10) | Close measurement | Chủ nhiệm | Desk | `summarize_acceptance.mjs` + appendix freeze |

## Account checklist

- [ ] 2–3 teacher emails promoted (`scripts/promote_teacher.sql`)
- [ ] Student self-register always creates `student` role
- [ ] Sample lectures published and students enrolled
- [ ] Uptime probe scheduled (`node scripts/uptime_probe.mjs` every 15 min)
