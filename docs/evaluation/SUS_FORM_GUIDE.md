# SUS form guide (Google Form or paper)

Source questions: [`docs/SUS_Survey.md`](../SUS_Survey.md)

## Google Form setup

1. Create a form titled **AI Class Room — SUS Pilot**.
2. Add fields: role (Giảng viên / Sinh viên), optional name, then Q1–Q10 (scale 1–5).
3. Share only with the pilot cohort (8–15 SV + 2–3 GV).
4. Export CSV and map columns into `backend/evaluation/sus_responses.csv`:

```text
respondent_id,role,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10
```

## Scoring

Odd items (1,3,5,7,9): contribute `answer - 1`  
Even items (2,4,6,8,10): contribute `5 - answer`  
SUS = sum(contributions) × 2.5  (0–100)

Target: average ≥ 68. If lower, report the real average and discuss UX gaps.
