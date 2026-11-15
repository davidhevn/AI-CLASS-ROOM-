# Video Renderer / Bộ render video

**Tiếng Việt** · [English](#english)

Đây là Worker Cloudflare nhận job đã ký từ web app, gửi job vào Queue và gọi
FFmpeg Container để tạo MP4. Container chỉ nhận URL R2 có chữ ký; nó không nhận
khoá FPT hay R2 credential.

## Trạng thái đã xác minh — 2026-11-15

Đã tải và phát MP4 ngắn 101,17 giây từ production. Bản sửa bố cục phụ đề trong commit 9bab4b6 đang chờ dựng và triển khai lại container. Chỉ tiêu video đầu ra 10 phút dưới 5 phút, giọng mẫu và lip-sync cần kiểm chứng riêng.

## Điều kiện trước khi bật production

1. Kích hoạt R2 và tạo private bucket `ai-classroom-media`.
2. Bật Workers Paid để Cloudflare Containers khả dụng.
3. Tạo R2 S3 credentials có quyền đọc/ghi giới hạn cho bucket này.
4. Tạo hai secrets ngẫu nhiên, khác nhau, tối thiểu 32 ký tự:
   - `RENDERER_SHARED_SECRET`: giống `VIDEO_RENDERER_SHARED_SECRET` ở Vercel.
   - `CONTAINER_SHARED_SECRET`: chỉ dùng giữa Worker và Container.
5. Đặt Vercel production variables:

   ```text
   VIDEO_RENDERER_URL=
   VIDEO_RENDERER_SHARED_SECRET=
   R2_ACCOUNT_ID=
   R2_ACCESS_KEY_ID=
   R2_SECRET_ACCESS_KEY=
   R2_BUCKET=ai-classroom-media
   ```

   Lấy URL Worker sau khi deploy và lấy R2 credentials từ Cloudflare Dashboard;
   không thay dữ liệu minh hoạ hoặc secret vào tài liệu này.

6. Deploy Worker, đặt secrets qua prompt tương tác và kiểm thử notebook thật:

   ```bash
   wrangler secret put RENDERER_SHARED_SECRET
   wrangler secret put CONTAINER_SHARED_SECRET
   wrangler deploy
   ```

7. Xác nhận video phát, phụ đề hiển thị, tải MP4 hoạt động và job lỗi chuyển về
   trạng thái error thay vì treo generating.

Không truyền secret bằng command argument, log hay file commit.

## Kiểm tra cục bộ

```bash
bun --filter @notebooklm/video-renderer typecheck
```

Docker Desktop chỉ cần khi build/deploy image FFmpeg từ máy phát triển. Sau khi
image được upload, production chạy Container trên Cloudflare; Vercel và máy
người dùng không cần mở Docker để phát video.

## English

This Cloudflare Worker accepts signed jobs from the web app, sends them through
a Queue, and invokes an FFmpeg Container to create MP4. The Container receives
only presigned R2 URLs, never FPT keys or R2 credentials.

### Verified status — 2026-11-15

A 101.17-second MP4 was downloaded from production and played successfully. The subtitle layout fix in commit 9bab4b6 awaits a new container deployment. The ten-minute timing target, reference voice and lip-sync still require verification.

### Production prerequisites

Activate R2; create the private `ai-classroom-media` bucket; enable Workers
Paid; create least-privilege R2 credentials; configure distinct Worker secrets
and matching Vercel variables; deploy; then complete a real notebook render,
playback, download, and terminal-error test. Use interactive `wrangler secret
put` prompts and never place secrets in source control or command arguments.

Docker Desktop is needed only to build/deploy the FFmpeg image from a developer
machine. After image upload, Cloudflare runs the Container; Vercel and end-user
machines do not need Docker to play video.
