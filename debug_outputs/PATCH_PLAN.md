# Kế Hoạch & Kết Quả Vá Lỗi (Patch Plan - TDD Flow)

**Trạng thái:** Đã hoàn thành (Green Verified)  
**Thời điểm nghiệm thu:** 2026-09-14  

---

## 1. Mục Tiêu Vá Lỗi
1. **Sửa Keep-Alive Workflow**: Đảm bảo Keep-Alive ping đúng endpoint `/health` để đánh thức máy chủ Fly backend mà không bị crash khi database InsForge đang ở trạng thái bảo trì/ngủ.
2. **Sửa Security Gates Pipeline**: Khắc phục các cảnh báo lỗ hổng High / Critical trong `frontend` (`npm audit --omit=dev --audit-level=high`) bằng cơ chế `overrides` chuẩn trong `package.json` và cập nhật phiên bản Next.js an toàn.

---

## 2. Quá Trình Thực Thi Theo TDD

### Seam 1: Backend Health Check & Keep-Alive
- **Test (Red):** Thêm test trong [`frontend/lib/api.test.ts`](file:///E:/Cac%20du%20an%20visual/AI%20CLASS%20ROOM/frontend/lib/api.test.ts) kiểm tra cấu hình keep-alive phải ping `/health` thay vì `/ready`.
  - Kết quả Red: Thất bại do `.github/workflows/keep-alive.yml` lúc đó vẫn trỏ `/ready`.
- **Implementation (Green):** Cập nhật [`.github/workflows/keep-alive.yml`](file:///E:/Cac%20du%20an%20visual/AI%20CLASS%20ROOM/.github/workflows/keep-alive.yml) đổi sang `${{ secrets.NEXT_PUBLIC_API_URL }}/health`.
  - Kết quả Green: Test pass 100%.

### Seam 2: Frontend Security Audit Gate
- **Test (Red):** Thêm test trong [`frontend/lib/api.test.ts`](file:///E:/Cac%20du%20an%20visual/AI%20CLASS%20ROOM/frontend/lib/api.test.ts) kiểm tra `package.json` có khai báo `overrides` cho `nanoid` và `postcss`.
  - Kết quả Red: Thất bại do `overrides.nanoid` chưa được định nghĩa.
- **Implementation (Green):**
  - Cập nhật [`frontend/package.json`](file:///E:/Cac%20du%20an%20visual/AI%20CLASS%20ROOM/frontend/package.json) bổ sung:
    - `"next": "16.3.5"` (vá triệt để RCE advisories GHSA-p293-qw3h-jr36 và GHSA-2xp9-vwfh-vxw4).
    - `"overrides": { "postcss": "8.5.28", "nanoid": "^3.3.18", "sharp": "^0.35.4", "baseline-browser-mapping": "^2.11.23" }`.
  - Chạy `npm install` đồng bộ lockfile.
  - Kết quả Green:
    - Test pass: 11/11 tests pass trong `frontend/lib/api.test.ts`.
    - `npm audit --omit=dev --audit-level=high`: **found 0 vulnerabilities** (mã thoát 0).

---

## 3. Tiêu Chí Nghiệm Thu (Acceptance Criteria)
- [x] Backend tests: 222 passed, 51 skipped.
- [x] Backend linter: `ruff check app/` passed.
- [x] Frontend tests: `npm test` passed 11/11.
- [x] Frontend typecheck: `tsc --noEmit` passed.
- [x] Frontend lint: `eslint` passed (0 errors).
- [x] `npm audit --omit=dev --audit-level=high`: 0 vulnerabilities.
- [x] Keep-alive workflow file cấu hình chính xác endpoint liveness probe `/health`.
