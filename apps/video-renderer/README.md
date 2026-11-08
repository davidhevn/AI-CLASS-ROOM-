# Video Renderer / Bộ render video

**Tiếng Việt** · [English](#english)

Đây là Worker Cloudflare nhận job đã ký từ web app, gửi job vào Queue và gọi
FFmpeg Container để tạo MP4. Container chỉ nhận URL R2 có chữ ký; nó không nhận
khoá FPT hay R2 credential.

## Trạng thái đã xác minh — 2026-11-08

- Worker `ai-classroom-video-renderer` đã được upload.
- Queue `ai-classroom-video-render` và DLQ
  `ai-classroom-video-render-dlq` đã được tạo.
- R2 chưa được kích hoạt trên tài khoản Cloudflare hiện tại.
- Cloudflare Containers không dùng được cho đến khi tài khoản bật Workers Paid.

Vì vậy MP4 render và tải MP4 chưa được bật production. Không đặt
`VIDEO_RENDERER_URL` vào Vercel trước khi phần còn lại hoàn tất.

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

### Verified status — 2026-11-08

The Worker and the render/DLQ queues exist. R2 is not activated for the current
account, and Containers require Workers Paid. MP4 rendering and download are
therefore not enabled in production; do not set `VIDEO_RENDERER_URL` in Vercel
until the prerequisites below are complete.

### Production prerequisites

Activate R2; create the private `ai-classroom-media` bucket; enable Workers
Paid; create least-privilege R2 credentials; configure distinct Worker secrets
and matching Vercel variables; deploy; then complete a real notebook render,
playback, download, and terminal-error test. Use interactive `wrangler secret
put` prompts and never place secrets in source control or command arguments.

Docker Desktop is needed only to build/deploy the FFmpeg image from a developer
machine. After image upload, Cloudflare runs the Container; Vercel and end-user
machines do not need Docker to play video.
