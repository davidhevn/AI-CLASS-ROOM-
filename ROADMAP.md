# Lộ trình AI Class Room / AI Class Room Roadmap

**Tiếng Việt** · [English](#english)

Tài liệu này mô tả trạng thái kỹ thuật quan sát được trong repository và các
bước tiếp theo. Nó không phải cam kết ngày phát hành hay dự báo sử dụng.

## Đã hoàn thành

- Web app đã được triển khai tại <https://ai-classroom-dusky.vercel.app>.
- Notebook hỗ trợ ingest nguồn, chat có trích dẫn và các học liệu Studio.
- Giao diện có locale Việt/Anh và cầu nối locale cho các thành phần Studio.
- Ngân hàng câu hỏi có thể xuất Moodle XML.
- Video lecture player có điều khiển toàn màn hình và chỉ hiển thị tải video
  khi có asset media thật.
- Source cho Cloudflare video renderer, Worker và hai Queue đã được tạo.

## Điều kiện hạ tầng trước khi bật MP4

- Kích hoạt R2 trên tài khoản Cloudflare và tạo bucket private
  `ai-classroom-media`.
- Nâng Workers Paid để dùng Cloudflare Containers.
- Tạo R2 S3 credentials có quyền tối thiểu cần thiết và cấu hình chúng như
  Vercel secrets.
- Cấu hình HMAC secrets giữa Vercel và Worker.
- Chạy kiểm thử tạo một video từ notebook thật, phát lại, tải MP4 và xác nhận
  callback lỗi/retry.

Không công bố tính năng tải MP4 cho người dùng trước khi năm điều kiện trên
hoàn tất.

## Ưu tiên tiếp theo

1. Hoàn tất hạ tầng video MP4 và đo thời gian render trên tài liệu thật.
2. Bổ sung quan sát vận hành: lỗi render, thời gian hàng đợi, thời lượng render
   và tỷ lệ thành công, không ghi nội dung tài liệu hay khoá API vào log.
3. Mở rộng locale bằng các bản dịch đã được duyệt và kiểm thử layout/RTL nếu
   một ngôn ngữ cần thiết.
4. Mở rộng kiểm thử tích hợp cho ingest, Studio và kiểm soát quyền truy cập
   asset riêng tư.
5. Rà soát accessibility bằng bàn phím, screen reader và tương phản màu trên
   các màn hình chính.

## English

This roadmap records verifiable repository and infrastructure status. It is not
a release-date commitment or a usage forecast.

### Completed

- The web application is deployed at <https://ai-classroom-dusky.vercel.app>.
- Notebooks support source ingestion, citation-linked chat, and Studio learning
  artifacts.
- The interface has Vietnamese/English locale support and a locale bridge for
  Studio components.
- Question banks can export Moodle XML.
- The video-lecture player supports fullscreen and exposes download only for a
  real media asset.
- Cloudflare renderer source, a Worker, and two queues have been created.

### MP4 infrastructure prerequisites

R2 must be activated and configured as a private bucket, Workers Paid must be
enabled for Containers, least-privilege R2 credentials and shared HMAC secrets
must be configured, and a real notebook must complete an end-to-end render,
playback, download, and error/retry test. MP4 download remains unavailable to
users until this is complete.

### Next priorities

Finish and measure the MP4 pipeline; add privacy-safe operational visibility;
extend approved locales; broaden integration and private-asset authorization
tests; and audit keyboard, screen-reader, and colour-contrast accessibility.
