# App locale selector (Vietnamese and English)

## Mục tiêu

Cung cấp bộ chọn ngôn ngữ Việt/Anh cho AI Class Room, lưu theo tài khoản và
đồng bộ giữa thiết bị, đồng thời tạo nền tảng để bổ sung ngôn ngữ mới.

## Lưu trữ và khởi tạo

- Locale được lưu ở `userAiConfig.preferences.locale`, cùng jsonb preference
  hiện có. Không cần migration và không ảnh hưởng các preference `chat` hay
  `search`.
- Giá trị hợp lệ là `vi` và `en`.
- Người dùng đã đăng nhập: ưu tiên locale đã lưu; nếu chưa có, suy ra từ
  `navigator.language` (tiền tố `en` dùng English, mọi trường hợp khác dùng
  Vietnamese).
- Trước khi có phiên đăng nhập, ứng dụng dùng Vietnamese để tránh hydration
  mismatch và giữ nhất quán với thương hiệu hiện tại.

## Kiến trúc giao diện

1. `LocaleProvider` tại UI package giữ locale hiện tại, cập nhật `lang` trên
   document và cung cấp `setLocale`.
2. Dictionary có cùng cấu trúc cho `vi`/`en`; các bản dịch không tồn tại sẽ
   fallback về `vi`, không hiển thị key thô.
3. Settings > Giao diện có bộ chọn ngôn ngữ bằng nút radio; thay đổi hiển thị
   ngay, sau đó lưu preference. Nếu lưu thất bại, trạng thái hiển thị trở lại
   giá trị đã xác nhận kèm thông báo rõ ràng.

## Phạm vi bản đầu tiên

- Dịch đầy đủ hành trình xác thực, onboarding, danh sách lớp học, notebook /
  studio và Settings cho Việt/Anh.
- Locale hoá ngày giờ và số ở các thành phần được cập nhật.
- Không dịch tên thương hiệu, tên nhà cung cấp/model, API key, URL, dữ liệu
  học liệu của người dùng hay nội dung do AI tạo.
- Các chuỗi hiếm chưa được chuyển sang dictionary có fallback Vietnamese an
  toàn. Chúng được ghi nhận để hoàn thành ở các lượt cải tiến sau.

## Lỗi và kiểm thử

- Khi `locale` không hợp lệ: bỏ qua và fallback Vietnamese.
- Khi lưu preference lỗi: giữ locale trước đó và báo lỗi; không làm mất các
  preference chat/search hiện có.
- Kiểm thử typecheck, lint các tệp thay đổi, production build, và đổi ngôn
  ngữ ở Settings khi đang đăng nhập.
