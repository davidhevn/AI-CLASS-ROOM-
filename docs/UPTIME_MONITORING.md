# Uptime Monitoring (NCKH 30-day gate)

Target (thuyết minh): hệ thống uptime ≥ 95% trong ≥ 30 ngày.

## Recommended — Cloudflare Worker (đã deploy, tự chạy)

Worker tự probe **mỗi 15 phút** và lưu data trên **Cloudflare KV**.

| | |
|--|--|
| Worker | https://ai-classroom-uptime-probe.nguyendaihoangbs05kaka.workers.dev |
| Summary | https://ai-classroom-uptime-probe.nguyendaihoangbs05kaka.workers.dev/summary |
| Export CSV | https://ai-classroom-uptime-probe.nguyendaihoangbs05kaka.workers.dev/export.csv |
| Manual run | `POST /run` |
| Source | [`cloudflare/uptime-probe/`](../cloudflare/uptime-probe/) |

Đồng bộ về repo khi viết báo cáo:

```bash
node scripts/sync_uptime_from_cloudflare.mjs
node scripts/summarize_acceptance.mjs
```

## Targets được probe

| Name | URL |
|------|-----|
| Frontend | https://aiclassroom.io.vn/ |
| API health | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/health |
| API ready | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/ready |

## Fallback — Local probe (không bắt buộc nếu đã dùng Cloudflare)

```bash
node scripts/uptime_probe.mjs
```

## Option — UptimeRobot (screenshot phụ lục)

1. Create free monitors for the three URLs above (5-min interval).
2. Keep history ≥ 30 days; screenshot into `docs/evaluation/appendix_uptime/`.

## Reporting rules

- Do **not** claim 30-day uptime until sample span ≥ 30 days (`span_days` in `/summary`).
- Cold-start on free Compute may cause occasional slow `/ready`; Worker still counts HTTP failures/timeouts.
