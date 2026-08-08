# Uptime Monitoring (NCKH 30-day gate)

Target (thuyết minh): hệ thống uptime ≥ 95% trong ≥ 30 ngày.

## Endpoints

| Name | URL |
|------|-----|
| Frontend | https://ai-class-room-lac.vercel.app/ |
| API health | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/health |
| API ready | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/ready |

## Option A — Local / cron probe (in-repo)

```bash
node scripts/uptime_probe.mjs
```

- Appends rows to `backend/evaluation/uptime_log.csv`
- Writes `backend/evaluation/uptime_summary.json`

Schedule every 15–30 minutes (Windows Task Scheduler or cron) starting from pilot day 0:

```powershell
# Example: run once, then register a Task Scheduler job pointing at this command
node "E:\Cac du an visual\AI CLASS ROOM\scripts\uptime_probe.mjs"
```

## Option B — UptimeRobot (recommended for thesis screenshots)

1. Create free monitors for the three URLs above (5-min interval).
2. Keep the monitor history for ≥ 30 days before claiming the NFR.
3. Export / screenshot the 30-day availability into `docs/evaluation/appendix_uptime/`.

## Reporting rules

- Do **not** claim 30-day uptime until 30 days of samples exist.
- Cold-start on free Compute may cause occasional slow `/ready`; count only hard failures (5xx / timeout) as downtime if using custom SLA notes.
