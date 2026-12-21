# AI Class Room

**Tiếng Việt** · [English](#english) · [Bản demo](https://aiclassroom.io.vn) · [MIT License](LICENSE)

AI Class Room là ứng dụng web hỗ trợ dạy và học từ tài liệu, phát triển cho đề tài nghiên cứu sinh viên **S2026-07-36** tại Trường Đại học Công nghệ Thông tin và Truyền thông, Đại học Thái Nguyên. Chủ nhiệm đề tài là **Nguyễn Đại Hoàng**, dưới sự hướng dẫn của **TS. Vũ Đức Quang**. Dự án phát triển từ [NotebookLM Web](https://github.com/hallelx2/notebooklm-web) và giữ thông báo bản quyền upstream trong giấy phép.

## Phiên bản và tiến độ

| Thành phần | Mốc đã xác minh |
| --- | --- |
| Web production | [`9bab4b6`](https://github.com/davidhevn/AI-CLASS-ROOM-/commit/9bab4b6), triển khai ngày 15/11/2026 (đã nâng cấp pipeline chấm Rubric 5 bước và kiểm thử độc lập ngày 21/12/2026). Vercel báo Ready và trang đăng nhập trả HTTP 200 sau triển khai. |
| Phiên bản package | Web `0.1.0`, desktop `0.3.0`, theo manifest trong repo. Tag `v0.3.0` là mốc desktop trong lịch sử Git. Dùng commit SHA để đối chiếu bản web triển khai. |
| Renderer | Đã tải và phát MP4 ngắn trên production. Bản sửa bố cục phụ đề có trong mã nguồn, đang chờ dựng lại và triển khai container. |

### Chức năng và phạm vi kiểm chứng

| Hạng mục | Kết quả và giới hạn |
| --- | --- |
| Lớp học và khảo thí | Đã chạy luồng QA hai vai trò từ nạp học liệu đến nộp bài, đối chiếu điểm và tìm đúng bài nộp trong lịch sử trên bản production trước `9bab4b6`. Bản web mới đã qua kiểm thử cục bộ, typecheck và build. |
| Học liệu và hỏi đáp có nguồn | Hỗ trợ tệp, URL và văn bản. Đã thử PDF, DOCX và PPTX trên ba notebook cùng chủ đề, thu 21 phản hồi RAG. Cần đối chiếu trích dẫn theo từng nhận định trước khi công bố tỷ lệ đúng. |
| Bloom và chấm tự động | Sinh và duyệt câu theo 6 bậc, lập đề theo ma trận, chấm trắc nghiệm và chấm câu ngắn theo **pipeline Rubric 5 bước** (*Phân loại đề bài → Chọn Rubric thích ứng → Phân dải Thấp/TB/Cao → Gắn cờ Case khó cần GV rà soát → Đánh giá độc lập*). Bộ 71 câu đã có minh họa thẩm định chi tiết (mã `B015`). Kiểm thử độc lập 15 ca trên `DeepSeek-V4.1-Flash` đạt **MAE 0,53 / RMSE 0,75**, khớp khoảng **14/15 (93,33%)**, phát hiện **7/9 (77,78%)** case khó. |
| Studio và PPTX | Có các công cụ tạo audio, sơ đồ tư duy, flashcard, quiz, tài liệu học tập, FAQ, dòng thời gian và slide. Đã kiểm tra tạo, sửa và xuất tệp PPTX 6 slide qua API. |
| Moodle | Đã tải Moodle XML qua giao diện trên bản trước. Bản mới xuất câu có rubric thành dạng tự luận, lưu hướng dẫn chấm trong XML để giảng viên chấm trên Moodle. Cần nhập thử trên Moodle đích. |
| Video bài giảng | Đã phát MP4 101,17 giây có tiếng, phụ đề và watermark. Giọng mẫu, lip-sync và mốc dựng video đầu ra 10 phút trong dưới 5 phút chưa xác minh. |
| Ngôn ngữ | Giao diện tiếng Việt và tiếng Anh. |

## Sử dụng bản web

1. Mở [trang đăng nhập](https://aiclassroom.io.vn/auth/sign-in). Giảng viên dùng tài khoản có quyền giảng viên để mở cổng [Giảng viên](https://aiclassroom.io.vn/teacher).
2. Tạo lớp hoặc notebook rồi thêm học liệu bạn có quyền sử dụng. Chờ nguồn báo **Sẵn sàng** trước khi hỏi đáp hoặc tạo học liệu.
3. Nếu cần cài nhà cung cấp AI, mở **Cài đặt → Nhà cung cấp AI** để lưu và kiểm tra khóa của bạn. Vào **Mô hình** để chọn mô hình chat và embedding. Với dịch vụ tương thích OpenAI, chọn **OpenAI-compatible (custom)** và điền Base URL do nhà cung cấp cấp. Khả năng chat, embedding và TTS tùy mô hình và cấu hình triển khai.
4. Đặt câu hỏi trong phần hỏi đáp và mở trích dẫn để đối chiếu. Trong **Studio**, tạo học liệu rồi tải tệp theo loại đầu ra đã sẵn sàng.
5. Để tổ chức kiểm tra, sinh và duyệt câu, tạo đề theo ma trận và mở đề. Sinh viên dùng tài khoản sinh viên và mã tham gia do giảng viên cấp, vào [cổng Sinh viên](https://aiclassroom.io.vn/student), làm bài và xem kết quả theo cấu hình đề.

## Chạy cục bộ

### Kiểm tra hỏi đáp theo video

Trên bản có chức năng **Hỏi đáp về video này**, mở một video Studio đã sẵn sàng và dùng tài khoản có mô hình chat. Hỏi về một ý chỉ xuất hiện trong lời thoại, đối chiếu trích đoạn rồi bấm mốc để kiểm tra trình phát tua đúng phân đoạn. Hỏi tiếp một nội dung ngoài lời thoại. Với tài khoản sinh viên, kiểm tra video đã công bố trong lớp và xác nhận video chưa công bố không truy cập được. Ghi phiên bản và kết quả từng ca trước khi dùng làm minh chứng nghiệm thu.

### Cài đặt

Cần [Bun](https://bun.sh), PostgreSQL có `pgvector`, cấu hình storage nếu thử tải tệp, và thông tin nhà cung cấp AI nếu thử tính năng sinh nội dung.

```bash
git clone https://github.com/davidhevn/AI-CLASS-ROOM-.git
cd AI-CLASS-ROOM-
bun install --frozen-lockfile
cp apps/web/.env.example apps/web/.env
```

Trên PowerShell, thay dòng `cp` bằng `Copy-Item apps/web/.env.example apps/web/.env`. Điền `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL` và `ENCRYPTION_KEY` theo định dạng trong [tệp mẫu](apps/web/.env.example). Đặt hai URL xác thực thành `http://localhost:3000` khi chạy cục bộ. Dùng cơ sở dữ liệu phát triển riêng trước khi chạy lệnh đồng bộ schema.

```bash
bun --filter @notebooklm/web db:push
bun run dev:web
```

Mở [localhost:3000](http://localhost:3000). Cấu hình Supabase hoặc R2 theo `STORAGE_PROVIDER` và các biến tương ứng. Lưu khóa AI cá nhân trong Settings hoặc dùng cấu hình phía máy chủ dành cho bản triển khai quản lý tập trung. Giữ khóa mã hóa ổn định để đọc được thông tin xác thực đã lưu.

## Kiến trúc và tự triển khai

| Thư mục | Vai trò |
| --- | --- |
| [apps/web](apps/web) | Next.js, web adapter và xác thực |
| [apps/desktop](apps/desktop) | Electron và adapter cục bộ |
| [apps/video-renderer](apps/video-renderer) | Cloudflare Worker, Queue và FFmpeg Container cho MP4 |
| [packages/core](packages/core) | Xử lý tài liệu, truy xuất, AI, lưu trữ và nghiệp vụ |
| [packages/server](packages/server) | Hono, tRPC và API |
| [packages/ui](packages/ui) | Giao diện React dùng chung |

Web hiện chạy trên Vercel. Tự triển khai với các biến trong tệp mẫu và đặt URL xác thực theo tên miền của bạn. Luồng MP4 dùng hàng đợi, FFmpeg và kho R2 riêng. Xem [hướng dẫn renderer](apps/video-renderer/README.md) và [hướng dẫn desktop](apps/desktop/README.md) cho hai thành phần này.

## Kiểm thử và đóng góp

```bash
bun test
bun run typecheck
bun run build:web
```

Lượt kiểm tra trước khi triển khai `9bab4b6` đạt typecheck 6 workspace và build web. Bộ kiểm tra trực tiếp trên GitHub có thể khác số ca trong lượt QA cục bộ vì lượt QA còn chạy các bài kiểm thử bổ trợ chưa nằm trong commit ứng dụng.

Xem [hướng dẫn đóng góp](CONTRIBUTING.md), [nhật ký thay đổi](CHANGELOG.md) và [lộ trình](ROADMAP.md). Gửi lỗi chức năng qua [GitHub Issues](https://github.com/davidhevn/AI-CLASS-ROOM-/issues) với commit, bước tái hiện và kết quả mong đợi. Che dữ liệu sinh viên, mã mời, token, khóa API và URL ký trước khi chia sẻ ảnh hoặc log. Với lỗi bảo mật, xem [chính sách báo cáo riêng](SECURITY.md).

## English

AI Class Room is an AI-assisted learning platform developed for student research project **S2026-07-36** at ICTU, Thai Nguyen University. **Nguyễn Đại Hoàng** leads the project under the supervision of **Dr. Vũ Đức Quang**. It builds on [NotebookLM Web](https://github.com/hallelx2/notebooklm-web) and retains its upstream MIT copyright notice.

**Release status.** The [production web app](https://aiclassroom.io.vn) is published at [AI-CLASS-ROOM-](https://github.com/davidhevn/AI-CLASS-ROOM-). Package versions are `0.1.0` for web and `0.3.0` for desktop. Use the deployed commit to identify a web build.

**Using the app.** Sign in to the teacher portal, create a class or notebook, upload course material, and wait for the source to become ready. Configure chat and embedding models in Settings if needed. Ask source-grounded questions, inspect citations, and use Studio to generate study material. Review Bloom questions before publishing a quiz. Students join with their student account and class code, submit the quiz, and view the results allowed by its settings.

**Development.** Follow the commands in [Chạy cục bộ](#chạy-cục-bộ). Use Bun, a development PostgreSQL database with pgvector, and [the environment template](apps/web/.env.example). Configure private file storage and AI providers for the features you want to run. The deployment uses Vercel for the web app and an optional [Cloudflare/FFmpeg renderer](apps/video-renderer/README.md) for MP4.

**Evaluation.** Earlier production runs exercised the teacher-to-student quiz flow, collected 21 RAG responses across PDF, DOCX and PPTX, exported a Moodle XML file through the UI, verified a six-slide PPTX via API, and played a 101.17-second MP4 with audio, captions and a watermark. Citation correctness still needs source-by-source review. The 71-question Bloom set awaits independent review and 19 entries need source excerpts. Moodle import, voice samples, lip-sync and the under-five-minute target for a ten-minute video remain open. The subtitle layout fix is in source and awaits a separate renderer deployment.

Run `bun test`, `bun run typecheck`, and `bun run build:web` before opening a PR. See [Contributing](CONTRIBUTING.md), [Changelog](CHANGELOG.md), [Roadmap](ROADMAP.md), and [Security](SECURITY.md). The repository is licensed under [MIT](LICENSE).
