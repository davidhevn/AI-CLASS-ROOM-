# Cloudflare uptime probe (AI Class Room)

Tự động probe production mỗi 15 phút, lưu data trên **Cloudflare KV**, xem/export qua HTTP.

## Live

**https://ai-classroom-uptime-probe.nguyendaihoangbs05kaka.workers.dev**

Cron: `*/15 * * * *` (UTC) — đã bật.

| Method | Path | Mô tả |
|--------|------|--------|
| GET | `/` hoặc `/summary` | Tóm tắt uptime JSON (lưu trên KV) |
| GET | `/samples?limit=100` | Mẫu gần nhất |
| GET | `/export.csv` | CSV phụ lục NCKH |
| POST | `/run` | Chạy probe ngay (manual) |
| GET | `/ping` | Health worker |

## Deploy lại

```bash
cd cloudflare/uptime-probe
npx wrangler deploy
```

## Đồng bộ về repo (khi viết báo cáo)

```bash
node scripts/sync_uptime_from_cloudflare.mjs
node scripts/summarize_acceptance.mjs
```
