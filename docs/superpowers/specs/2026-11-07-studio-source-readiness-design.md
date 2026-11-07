# Studio source readiness

## Mục tiêu

Không cho khởi tạo học liệu khi notebook chưa có tài liệu ở trạng thái `ready`.
Người dùng phải hiểu rõ việc cần làm tiếp theo, còn các học liệu đã tạo vẫn xem
được bình thường.

## Hành vi

- Không có tài liệu: Studio hiển thị hướng dẫn và nút **Thêm tài liệu**; toàn bộ
  thao tác tạo mới bị khóa.
- Có tài liệu nhưng chưa sẵn sàng: Studio hiển thị số tài liệu đang lập chỉ mục;
  các thao tác tạo mới tiếp tục bị khóa.
- Có ít nhất một tài liệu `ready`: tất cả thao tác tạo học liệu được mở lại.
- Các API tạo học liệu kiểm tra lại cùng điều kiện trước khi tạo bất cứ bản ghi
  `studio_outputs` nào. Điều này bảo vệ các lời gọi API trực tiếp và tránh thẻ
  lỗi vô ích trong giao diện.

## Phạm vi triển khai

1. `NotebookView` truyền tổng số, số nguồn sẵn sàng, trạng thái tải và callback
   mở hộp tải tệp cho `StudioPanel` ở cả desktop lẫn mobile.
2. `StudioPanel` thêm khối trạng thái có thể đọc bằng screen reader và áp dụng
   một điều kiện vô hiệu hóa chung cho Video, Ngân hàng câu hỏi, Audio và lưới
   công cụ. Danh sách học liệu cũ không bị ảnh hưởng.
3. Một helper phía server kiểm tra `sources.status = "ready"`, được dùng bởi
   Studio tRPC, tạo Ngân hàng câu hỏi, Video bài giảng và Audio overview.

## Kiểm chứng

- Typecheck toàn workspace.
- Biome check cho các tệp thay đổi.
- Production build của web.
- Kiểm tra thủ công ba trạng thái: không nguồn, đang xử lý, và có nguồn sẵn sàng
  trên bố cục desktop/mobile.
