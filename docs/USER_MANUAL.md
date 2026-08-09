# 📖 AI Class Room - Hướng Dẫn Sử Dụng

> Hướng dẫn sử dụng hệ thống AI Class Room dành cho giảng viên và sinh viên.  
> Production: https://ai-class-room-lac.vercel.app  
> Cập nhật: 08/2026 — thống kê dashboard lấy qua API (không đọc trực tiếp bảng quiz/câu hỏi từ browser).

---

## MỤC LỤC

1. [Đăng nhập & Đăng ký](#1-đăng-nhập--đăng-ký)
2. [Dành cho Giảng viên](#2-dành-cho-giảng-viên)
   - [Tạo bài giảng mới](#tạo-bài-giảng-mới)
   - [Upload tài liệu](#upload-tài-liệu)
   - [Sinh câu hỏi tự động](#sinh-câu-hỏi-tự-động)
   - [Tạo đề thi Quiz](#tạo-đề-thi-quiz)
   - [Tạo video bài giảng](#tạo-video-bài-giảng)
   - [Xem thống kê](#xem-thống-kê)
3. [Dành cho Sinh viên](#3-dành-cho-sinh-viên)
   - [Xem bài giảng](#xem-bài-giảng)
   - [Làm bài Quiz](#làm-bài-quiz)
   - [Hỏi đáp với AI](#hỏi-đáp-với-ai)
   - [Xem tiến độ học tập](#xem-tiến-độ-học-tập)

---

## 1. ĐĂNG NHẬP & ĐĂNG KÝ

### Đăng ký tài khoản mới

1. Truy cập: https://ai-class-room-lac.vercel.app
2. Click **Đăng ký**
3. Điền thông tin:
   - Email (email trường)
   - Mật khẩu (≥ 8 ký tự)
   - Họ tên đầy đủ
4. Click **Đăng ký**
5. Xác nhận qua email (nếu có)

Tài khoản tự đăng ký luôn là **Sinh viên**. Tài khoản **Giảng viên** chỉ được
quản trị viên cấp sau khi xác minh.

### Đăng nhập

1. Truy cập: https://ai-class-room-lac.vercel.app/login
2. Nhập email + mật khẩu
3. Click **Đăng nhập**

---

## 2. DÀNH CHO GIẢNG VIÊN

### Tạo bài giảng mới

1. Đăng nhập với tài khoản **Giảng viên**
2. Vào **Dashboard** → **Bài giảng**
3. Click **Tạo bài giảng**
4. Nhập:
   - Tên bài giảng (VD: "Toán cao cấp - Chương 1")
   - Mô tả ngắn (tùy chọn)
5. Click **Tạo**

### Upload tài liệu

1. Mở bài giảng đã tạo
2. Vào tab **Tổng quan**
3. Kéo thả hoặc click để chọn file:
   - **PDF** (.pdf)
   - **Word** (.docx)
   - **PowerPoint** (.pptx)
4. Đợi upload hoàn tất (lưu file nhanh), rồi theo dõi tiến trình xử lý nền (trích xuất → tóm tắt → embeddings) đến trạng thái **Sẵn sàng**. Giới hạn tệp: PDF/DOCX/PPTX ≤ 50MB.
5. System sẽ:
   - Trích xuất text tự động
   - Đếm số trang, số từ

### Sinh câu hỏi tự động

1. Trong bài giảng → tab **Câu hỏi**
2. Click **Sinh câu hỏi AI**
3. Cấu hình:
   - Số lượng: 5/10/20/30 câu
   - Loại: Trắc nghiệm / Đúng-Sai / Trả lời ngắn / Hỗn hợp
   - Cấp độ Bloom: Remember → Create
   - Ngôn ngữ: Tiếng Việt / English
4. Click **Sinh câu hỏi**
5. Đợi 30-60 giây
6. Xem trước câu hỏi → Chỉnh sửa nếu cần
7. Click **Lưu vào ngân hàng**

### Tạo đề thi Quiz

1. Trong bài giảng → tab **Quiz**
2. Click **Tạo đề thi mới**
3. Chọn câu hỏi từ ngân hàng
4. Đặt tên đề thi
5. Thời gian làm bài (phút)
6. Click **Tạo**

### Tạo video bài giảng

1. Trong bài giảng → tab **Video**
2. Nhập script (nội dung cần đọc)
3. Nhập URL ảnh giáo viên (chính diện, rõ mặt)
4. Chọn ngôn ngữ + giọng đọc
5. (Tùy chọn) Thêm watermark
6. Click **Tạo Video**
7. Đợi 2-5 phút
8. Xem video đã tạo

### Xem thống kê

1. Vào **Dashboard** → **Thống kê**
2. Xem tổng quan:
   - Số bài giảng
   - Số đề thi
   - Số sinh viên
3. Xem chi tiết theo từng bài giảng
4. Xem danh sách điểm sinh viên

---

## 3. DÀNH CHO SINH VIÊN

### Xem bài giảng

1. Đăng nhập với tài khoản **Sinh viên**
2. Vào **Dashboard** → **Bài giảng**
3. Chọn bài giảng để học
4. Xem nội dung đã upload

### Làm bài Quiz

1. Vào **Dashboard** → **Kiểm tra**
2. Chọn đề thi cần làm
3. Click **Bắt đầu làm bài**
4. Làm các câu hỏi:
   - Trắc nghiệm: Chọn đáp án
   - Đúng/Sai: Chọn Đúng hoặc Sai
   - Trả lời ngắn: Nhập câu trả lời
5. Click **Nộp bài** hoặc đợi hết giờ
6. Xem kết quả + phản hồi AI

### Hỏi đáp với AI

1. Đảm bảo giảng viên đã **embed** học liệu (nếu chưa embed, chatbot có thể trả lời generic / thiếu trích dẫn).
2. Mở bài giảng đã được ghi danh.
3. Mở panel chat của bài giảng.
4. Nhập câu hỏi vào ô chat.
5. AI trả lời theo ngữ cảnh học liệu; kiểm tra nguồn/trích dẫn khi có.

### Xem tiến độ học tập

1. Vào **Dashboard** → **Tiến độ**
2. Xem:
   - Các bài đã hoàn thành
   - Điểm quiz
   - Thời gian học

---

## ❓ Troubleshooting

| Vấn đề | Giải pháp |
|--------|----------|
| Không đăng nhập được | Kiểm tra email/password |
| Upload lỗi | File phải ≤ 50MB, định dạng PDF/DOCX/PPTX |
| Xử lý tài liệu lỗi | Bấm **Thử lại xử lý**; PDF scan (ảnh) chưa hỗ trợ OCR |
| Sinh câu hỏi lỗi | Kiểm tra đã upload và xử lý xong tài liệu |
| Video không tạo được | Kiểm tra URL ảnh giáo viên |
| Chatbot không trả lời | Chờ trạng thái bài giảng **Sẵn sàng** (pipeline embeddings xong) |

---

## 📞 Hỗ trợ

- Email: [contact@ai-classroom.edu.vn]
- Zalo: [Liên hệ giảng viên]

---

> **© 2026 AI Class Room - ICTU**