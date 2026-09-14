# Chẩn Đoán Chi Tiết Lỗi GitHub Actions & Git Log (Safe-Debug)

**Thời điểm:** 2026-09-14  
**Người thực hiện:** Kely (Assistant) cho DavidHE  

---

## 1. Phân Tích Git Log Gần Nhất
Các commit gần nhất trên nhánh `main`:
- `db747a0ea`: *fix: stop Mixed Content on quiz APIs by disabling slash redirects.*
- `36971eb2d`: *fix: unblock question bank list by dropping InsForge lecture embeds.*
- `d025a04ae`: *fix: sanitize PDF text for InsForge JSON and stabilize embedding batches.*
- `486f03a28`: *docs: rewrite README for Cloudflare production and current stack.*
- `fd14acc7e`: *Ship Cloudflare frontend cutover, async document pipeline, and NotebookLM-lite chat.*

Hiện tại các pipeline CI/CD chính:
- `Deploy Backend` (chạy pytest, ruff): **SUCCESS** (222 passed test)
- `Deploy Frontend` (lint, build, playwright smoke tests): **SUCCESS** (toàn bộ pass)

---

## 2. Chi Tiết Các GitHub Actions Đang Thất Bại

Qua việc kiểm tra logs từ GitHub Actions bằng `gh run list` và `gh run view`, có **2 workflow** đang gặp lỗi:

### A. Workflow `Keep Alive` (`.github/workflows/keep-alive.yml`)
- **Tần suất chạy:** Cron mỗi 10 phút (`*/10 * * * *`).
- **Trạng thái:** Thất bại liên tục ở tất cả các lần chạy gần nhất (Run `34791148272`, `34785033628`, `34778834519`,...).
- **Bước bị lỗi:** `Ping Backend (Fly)`
  ```bash
  curl --fail --silent --show-error --retry 3 --retry-delay 10 \
    "${{ secrets.NEXT_PUBLIC_API_URL }}/ready"
  ```
- **Mã lỗi:** `curl: (22) The requested URL returned error: 503`
- **Nguyên nhân gốc rễ (Root Cause):**
  1. Khi gửi request kiểm tra trực tiếp tới Fly backend:
     `GET https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/ready`
     Phản hồi nhận được là:
     `{"status":"not_ready","database":"disconnected"}` (HTTP 503).
  2. Trong mã nguồn [`backend/app/routers/health.py`](file:///E:/Cac%20du%20an%20visual/AI%20CLASS%20ROOM/backend/app/routers/health.py#L52-L80), route `/ready` thực hiện truy vấn cơ sở dữ liệu InsForge:
     `supabase.table("profiles").select("id").limit(1).execute()`
  3. Khi kiểm tra trực tiếp InsForge instance:
     `GET https://di33vg9f.ap-southeast.insforge.app/api/auth/public-config`
     Kết quả trả về `503 Service Temporarily Unavailable: No backend services available for app: di33vg9f`.
  4. Trong khi đó, endpoint `/health` của backend vẫn phản hồi `200 OK` (`{"status":"healthy","service":"AI Class Room API"}`).
  5. Mục đích chính của `keep-alive.yml` là đánh thức máy chủ Fly (chống Fly VM idle/scale-to-zero), việc ping `/ready` đòi hỏi database availability dẫn đến Keep-Alive báo fail toàn bộ workflow mỗi 10 phút.

---

### B. Workflow `Security Gates` (`.github/workflows/security.yml`)
- **Tần suất chạy:** Mỗi lần push/PR vào `main`.
- **Trạng thái:** Thất bại liên tục (Run `31302942332`, `31302738500`, `31294312011`,...).
- **Bước bị lỗi:** `Audit frontend dependencies`
  ```bash
  npm audit --omit=dev --audit-level=high
  ```
- **Mã lỗi:** Exit code 1 do phát hiện các lỗ hổng bảo mật:
  1. `nanoid <3.3.18`: High severity (vòng lặp vô hạn khi custom generator size = 0 - GHSA-2v37-7h3g-55p8).
  2. `next 16.0.0 - 16.3.2`: Critical severity (lỗ hổng unauthenticated RCE - GHSA-p293-qw3h-jr36, GHSA-2xp9-vwfh-vxw4).
  3. `sharp <0.35.4`: High severity (lỗ hổng libheif).
- **Nguyên nhân gốc rễ (Root Cause):**
  - Trong [`frontend/package.json`](file:///E:/Cac%20du%20an%20visual/AI%20CLASS%20ROOM/frontend/package.json), chỉ mới override `postcss: 8.5.21`, chưa khai báo overrides cho `nanoid` hoặc cập nhật các package đã có bản vá để vượt qua mức `--audit-level=high`.
