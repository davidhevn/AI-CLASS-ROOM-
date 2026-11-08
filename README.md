# AI Class Room / Lớp học AI

[![Production](https://img.shields.io/badge/production-online-16a34a)](https://ai-classroom-dusky.vercel.app)
[![License](https://img.shields.io/badge/license-MIT-2563eb)](LICENSE)

**Tiếng Việt** · [English](#english)

AI Class Room là nền tảng học tập và giảng dạy hỗ trợ bởi AI. Giảng viên và
người học tạo notebook từ tài liệu, đặt câu hỏi có trích dẫn, tạo học liệu và
quản lý cấu hình mô hình AI theo từng tài khoản.

**Production:** <https://ai-classroom-dusky.vercel.app>
**Repository:** <https://github.com/davidhevn/notebooklm-web>

## Chức năng hiện có

- Tạo notebook và nạp nguồn từ tệp, URL hoặc văn bản.
- Trò chuyện dựa trên nguồn và liên kết trích dẫn về nội dung đã nạp.
- Sinh học liệu Studio: tổng quan âm thanh, sơ đồ tư duy, flashcard, quiz,
  ngân hàng câu hỏi, tài liệu học tập, FAQ, timeline và ghi chú.
- Xuất ngân hàng câu hỏi theo Moodle XML.
- Tạo kịch bản video bài giảng, phụ đề và bản xem trước tương tác; trình phát
  hỗ trợ toàn màn hình. MP4 tải về chỉ khả dụng sau khi hạ tầng render nền được
  cấu hình đầy đủ.
- Giao diện Việt/Anh; kiến trúc locale cho phép bổ sung ngôn ngữ tiếp theo.
- Người dùng tự cấu hình nhà cung cấp AI trong Settings; thông tin xác thực được
  mã hoá trước khi lưu trữ.

## Trạng thái video MP4

Mã nguồn cho pipeline FPT TTS → Cloudflare Queue → FFmpeg Container → R2 đã có
trong `apps/video-renderer/`. Worker và hai Queue đã được tạo trên Cloudflare.
Tính năng render MP4 **chưa được bật production** vì tài khoản hiện chưa kích
hoạt R2 và Workers Paid/Containers. Khi hai điều kiện này hoàn tất, cần cấu hình
secrets rồi chạy một bài kiểm tra end-to-end trước khi công bố tải MP4 cho người
dùng. Xem [tài liệu renderer](apps/video-renderer/README.md).

## Chạy cục bộ

### Yêu cầu

- [Bun](https://bun.sh)
- PostgreSQL có extension `pgvector` cho web app
- Một nhà cung cấp AI được cấu hình trong Settings hoặc biến môi trường fallback

```bash
git clone https://github.com/davidhevn/notebooklm-web.git
cd notebooklm-web
bun install
Copy-Item apps/web/.env.example apps/web/.env
# Điền DATABASE_URL, BETTER_AUTH_SECRET và ENCRYPTION_KEY vào apps/web/.env
bun --filter @notebooklm/web db:push
bun --filter @notebooklm/web dev
```

Mở <http://localhost:3000>, tạo tài khoản, sau đó cấu hình mô hình chat và
embedding trong **Settings**.

### Kiểm tra

```bash
bun --filter '*' typecheck
bun --filter @notebooklm/web build
bunx biome check .
```

`typecheck` toàn workspace và production build web đã được chạy thành công trong
repository này vào ngày 2026-11-08. Kết quả đó không thay thế kiểm thử với cấu
hình và dữ liệu của môi trường bạn.

## Cấu hình

Tệp mẫu: [`apps/web/.env.example`](apps/web/.env.example).

Các biến bắt buộc cho web gồm `DATABASE_URL`, `BETTER_AUTH_SECRET`,
`BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL` và `ENCRYPTION_KEY`. Không
commit tệp `.env`, khoá API hay khoá mã hoá. Với storage, chọn Supabase hoặc R2
theo biến `STORAGE_PROVIDER` và chỉ cấu hình một backend hoạt động.

Người dùng nên lưu khoá AI của riêng họ qua Settings. Biến môi trường AI chỉ là
fallback cho triển khai do quản trị viên kiểm soát.

## Kiến trúc

```
apps/web       Next.js + adapter triển khai web
apps/desktop   Electron + adapter chạy cục bộ
apps/video-renderer  Cloudflare Worker, Queue và FFmpeg Container (tuỳ chọn)
packages/core  AI, ingest, retrieval, storage, schema và logic dùng chung
packages/server Hono handlers và tRPC
packages/ui    React views và components dùng chung
```

Web app dùng Next.js và Hono; desktop dùng Electron cùng các package dùng chung.
Storage, database và authentication được truyền qua `PlatformAdapter` thay vì
truy cập trực tiếp biến môi trường từ handler.

## Triển khai

- **Web:** triển khai trên Vercel, cấu hình biến production từ
  `apps/web/.env.example` trong dashboard dự án.
- **Video renderer (tuỳ chọn):** yêu cầu Cloudflare R2, Queues và Workers Paid
  với Containers. Quy trình và ranh giới bảo mật nằm trong
  [`apps/video-renderer/README.md`](apps/video-renderer/README.md).
- **Desktop:** chạy hoặc đóng gói từ `apps/desktop`; xem
  [`apps/desktop/README.md`](apps/desktop/README.md).

## Tài liệu

- [Roadmap / Lộ trình](ROADMAP.md)
- [Changelog / Nhật ký thay đổi](CHANGELOG.md)
- [Contributing / Đóng góp](CONTRIBUTING.md)
- [Video renderer](apps/video-renderer/README.md)
- [Desktop](apps/desktop/README.md)

## English

AI Class Room is an AI-assisted learning and teaching platform. Instructors and
learners create notebooks from course material, ask source-grounded questions,
generate study artifacts, and manage AI model configuration per account.

## Current capabilities

- Create notebooks and ingest files, URLs, or pasted text.
- Chat over notebook sources with links back to citations.
- Generate Studio artifacts: audio overviews, mind maps, flashcards, quizzes,
  question banks, study material, FAQs, timelines, and notes.
- Export question banks as Moodle XML.
- Generate video-lecture scripts, captions, and an interactive preview. The
  player supports fullscreen; downloadable MP4 is available only after the
  background renderer is fully configured.
- Vietnamese and English UI, with locale architecture ready for more languages.
- Per-user AI provider settings with encrypted stored credentials.

## MP4 video status

The FPT TTS → Cloudflare Queue → FFmpeg Container → R2 pipeline is implemented
in `apps/video-renderer/`. Its Worker and queues exist, but MP4 rendering is not
enabled in production: the Cloudflare account still needs R2 activation and
Workers Paid/Containers. An end-to-end render test is required before presenting
MP4 download as available to users.

## Local development and deployment

Install Bun, provide PostgreSQL with `pgvector`, copy
`apps/web/.env.example` to `apps/web/.env`, configure the required values, then
run the commands in the Vietnamese section above. User-managed AI credentials
belong in Settings; do not commit secrets. Deploy the web app to Vercel and use
the renderer guide only when the optional Cloudflare infrastructure is ready.

## License

This repository is licensed under [MIT](LICENSE).
