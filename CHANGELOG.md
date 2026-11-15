# Nhật ký thay đổi / Changelog

**Tiếng Việt** · [English](#english)

Nhật ký này chỉ ghi các thay đổi có commit trong fork AI Class Room. Lịch sử
release và liên kết upstream không được dùng để mô tả trạng thái sản phẩm hiện
tại.

## 2026-11-15

- Web production commit `9bab4b6`: câu có rubric xuất sang Moodle dưới dạng tự luận, giữ hướng dẫn chấm trong XML. Bỏ nhãn Bloom 85%+ trên giao diện.
- Mã nguồn renderer dành vùng riêng cho phụ đề và cải thiện phân bổ thời gian. Container mới đang chờ triển khai.
- Công bố phạm vi minh chứng và các chỉ tiêu còn cần kiểm chứng trong README.

English: Web production commit `9bab4b6` exports rubric questions as Moodle essays and keeps grading instructions in XML. It removes the unverified Bloom badge. The subtitle layout and timing fixes await a separate renderer deployment.

## 2026-11-08

### Video lecture và Cloudflare renderer

- Thêm luồng render bất đồng bộ: Vercel ký job, Cloudflare Queue điều phối,
  FFmpeg Container tạo MP4 và R2 private lưu asset.
- Thêm callback HMAC, trạng thái lỗi cuối retry, URL media có kiểm soát quyền và
  tải MP4 bằng signed redirect.
- Thêm điều khiển toàn màn hình/tải cho player; preview tương tác không giả vờ
  là file video đã render.
- Worker và hai Queue Cloudflare đã được tạo. Tại mốc 08/11, R2 và Containers chưa được bật
  cho production; xem [Roadmap](ROADMAP.md).

Các thay đổi liên quan: [`47ba6fc`](https://github.com/davidhevn/notebooklm-web/commit/47ba6fc),
[`43fb451`](https://github.com/davidhevn/notebooklm-web/commit/43fb451),
[`ebcae57`](https://github.com/davidhevn/notebooklm-web/commit/ebcae57).

### Chất lượng giao diện và locale

- Chuẩn hoá nội dung xác thực/onboarding cho AI Class Room.
- Bổ sung nền tảng locale Việt/Anh và đồng bộ locale cho question bank đang mở.
- Hoàn thiện trạng thái source readiness và các kiểm tra Studio liên quan.

## English

This changelog records only committed work in the AI Class Room fork. Upstream
release history is not used as a claim about the current product.

### 2026-11-15

- Web production commit `9bab4b6`: câu có rubric xuất sang Moodle dưới dạng tự luận, giữ hướng dẫn chấm trong XML. Bỏ nhãn Bloom 85%+ trên giao diện.
- Mã nguồn renderer dành vùng riêng cho phụ đề và cải thiện phân bổ thời gian. Container mới đang chờ triển khai.
- Công bố phạm vi minh chứng và các chỉ tiêu còn cần kiểm chứng trong README.

English: Web production commit `9bab4b6` exports rubric questions as Moodle essays and keeps grading instructions in XML. It removes the unverified Bloom badge. The subtitle layout and timing fixes await a separate renderer deployment.

## 2026-11-08 — Video lectures and Cloudflare renderer

- Added an asynchronous render path: Vercel signs a job, Cloudflare Queue
  dispatches it, an FFmpeg Container creates the MP4, and private R2 stores the
  asset.
- Added HMAC callbacks, terminal retry failure handling, authorized media URLs,
  and signed MP4-download redirects.
- Added fullscreen/download controls while keeping the interactive preview
  distinct from a rendered video.
- The Worker and queues exist; R2 and Containers are not yet enabled for
  production. See the [Roadmap](ROADMAP.md).

### 2026-11-15

- Web production commit `9bab4b6`: câu có rubric xuất sang Moodle dưới dạng tự luận, giữ hướng dẫn chấm trong XML. Bỏ nhãn Bloom 85%+ trên giao diện.
- Mã nguồn renderer dành vùng riêng cho phụ đề và cải thiện phân bổ thời gian. Container mới đang chờ triển khai.
- Công bố phạm vi minh chứng và các chỉ tiêu còn cần kiểm chứng trong README.

English: Web production commit `9bab4b6` exports rubric questions as Moodle essays and keeps grading instructions in XML. It removes the unverified Bloom badge. The subtitle layout and timing fixes await a separate renderer deployment.

## 2026-11-08 — Interface quality and locale

- Standardized AI Class Room authentication and onboarding copy.
- Added Vietnamese/English locale foundations and open-question-bank locale
  synchronization.
- Improved source-readiness handling for Studio workflows.
