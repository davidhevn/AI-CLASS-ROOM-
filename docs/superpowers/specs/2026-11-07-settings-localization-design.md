# Settings localization foundation

## Mục tiêu

Việt hoá hoàn chỉnh trải nghiệm Settings của AI Class Room, đồng thời đưa mọi
chuỗi giao diện vào một từ điển có kiểu để có thể mở rộng sang đa ngôn ngữ mà
không phải viết lại các màn hình.

## Phạm vi

- Chuẩn hoá điều hướng: Hồ sơ, Nhà cung cấp AI, Mô hình, Tác nhân lập trình,
  Tìm kiếm web và Giao diện.
- Việt hoá tiêu đề, mô tả, nhãn biểu mẫu, trạng thái, hành động và phản hồi
  lỗi/thành công của sáu trang Settings.
- Không dịch tên riêng, model ID, API key, URL hay thuật ngữ mà người dùng cần
  đối chiếu chính xác với tài liệu của nhà cung cấp.
- Tạo dictionary `vi` và `en`; hiện Settings render tiếng Việt. Bộ chọn ngôn
  ngữ toàn ứng dụng là cải thiện tiếp theo, chỉ được kích hoạt khi phạm vi dịch
  đủ rộng để không tạo trải nghiệm nửa Việt nửa Anh.

## Thiết kế

1. Một module i18n Settings chứa bản sao có cùng cấu trúc cho `vi` và `en`,
   cùng helper ánh xạ các lỗi phổ biến sang thông điệp tiếng Việt có ngữ cảnh.
2. Settings navigation và mỗi view lấy chuỗi từ dictionary thay vì giữ text
   trực tiếp trong component.
3. Chuỗi lỗi không nhận diện được vẫn được giữ nguyên sau tiền tố tiếng Việt để
   không làm mất thông tin kỹ thuật cho người quản trị.

## Kiểm chứng

- Typecheck toàn workspace.
- Biome lint các tệp thay đổi.
- Production build ứng dụng web.
