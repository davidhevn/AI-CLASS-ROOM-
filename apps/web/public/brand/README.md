# AI Class Room — Brand Kit

Nguồn: ảnh logo do người dùng cung cấp trong hội thoại.

## Thành phần
- `reference/original-logo.png`: ảnh gốc nguyên vẹn (có nền).
- `logos/`: bản vẽ lại vector SVG và PNG, logo ngang, dark/light, icon nhiều kích thước, favicon.
- `icons/`: 24 SVG icon theo phong cách thống nhất.
- `footer/footer.html`, `footer/footer.css`: mẫu footer responsive, tiếng Việt.

## Lưu ý
Các SVG là **bản dựng lại gần đúng** từ ảnh raster, không phải vector gốc trích xuất chính xác. Các PNG trong `logos` tạo từ SVG này.
Footer có liên kết tuyến đường minh họa, mạng xã hội dùng `#`; cần thay URL thật. Form đăng ký hiện chỉ là giao diện, chưa có backend và không lưu email.
Để chạy thử footer, mở `footer/footer.html` qua một local HTTP server ở thư mục gốc brand kit.

## Màu sắc
Primary #0EA5FF; Cyan #22D3EE; Blue #2563EB; Navy #0B1220; Slate #64748B; Light #F1F5F9. Font gợi ý: Inter.
