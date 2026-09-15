# 002: Hoàn thiện chức năng NCKH (Feature Completion)

## 1. Background
Hệ thống AI Class Room đã hoàn thành ~80% các tính năng theo thuyết minh NCKH. Tuy nhiên, để đảm bảo đạt tiêu chuẩn nghiệm thu 100%, cần bổ sung các chức năng còn thiếu được cam kết trong thuyết minh đề tài:
1. Tự động sinh kịch bản (Script) cho Video Lecture.
2. Đóng dấu bản quyền (Watermark) vào nội dung sinh ra.
3. Cơ chế tích hợp LMS ngoài (Moodle).

## 2. Success Criteria
- [ ] Tính năng **AI Script Generator**: Cho phép giảng viên nhấn 1 nút để LLM tự tóm tắt tài liệu bài giảng (đã xử lý RAG) thành một đoạn kịch bản ngắn (Speech Script) phù hợp để đọc.
- [ ] Tính năng **Watermark**: Tự động chèn text mờ (watermark) hoặc đóng dấu nhận diện "AI Generated" vào các nội dung như PDF xuất ra hoặc giao diện phát Video.
- [ ] Tính năng **LMS Export (Moodle)**: Sinh ra API Webhook hoặc tính năng xuất kết quả điểm số (CSV/QTI) để demo khả năng tích hợp Moodle.

## 3. High-Level Approach
- **Script Generator:** 
  - Tạo endpoint FastAPI `/api/lectures/{id}/generate-script`.
  - Sử dụng LLM (model hiện tại) đọc context của tài liệu và prompt để sinh ra kịch bản dài khoảng 1-2 phút (100-200 từ).
  - Tích hợp giao diện Frontend: Thêm nút "Tự động tạo kịch bản bằng AI" trong màn hình Tạo Video.
- **Watermark:**
  - CSS/Frontend Watermark overlay hiển thị mờ trên component Video Player để tránh sao chép lậu.
  - Tích hợp module đóng dấu mờ vào file nếu có tính năng Export. (Trước mắt làm UI Watermark).
- **LMS Integration Demo:**
  - Chức năng xuất điểm số Quiz của một lớp/bài giảng ra file CSV chuẩn Moodle Gradebook.
  - UI Frontend: Thêm nút "Xuất điểm LMS" trong tab Analytics.

## 4. Dependencies
- FastAPI (Backend)
- Next.js (Frontend)
- Mô hình LLM hiện tại (OpenAI/Gemini).
