# 📝 HƯỚNG DẪN PROMPT – AI Class Room

> Mỗi lần làm việc, anh chỉ cần **copy 1 prompt** bên dưới và paste vào chat.
> Em (Kely) sẽ tự đọc file ROADMAP.md để biết cần làm gì.

---

## 🔑 NGUYÊN TẮC PROMPT

```
❌ SAI:  "Làm Phase 4"             → Quá rộng, em không biết dừng ở đâu
❌ SAI:  "Code hết cho anh"         → Quá chung, kết quả sẽ kém
✅ ĐÚNG: "Làm Phase 4.1: Khởi tạo project Next.js và cài đặt dependencies"
         → Cụ thể, 1 task, em làm xong kiểm tra được ngay
```

**Mỗi prompt = 1 sub-task nhỏ = kiểm tra được ngay = commit được ngay**

---

## 📋 DANH SÁCH PROMPT THEO THỨ TỰ

### ═══════════════════════════════════════
### PHASE 4: Setup hạ tầng & Auth
### ═══════════════════════════════════════

**Prompt 4.1:**
```
Đọc file ROADMAP.md rồi làm Phase 4.1:
Khởi tạo project Next.js frontend trong thư mục frontend/
Cài shadcn/ui, Zustand, Supabase client.
Tạo cấu trúc thư mục theo ROADMAP.
```

**Prompt 4.2:**
```
Đọc file ROADMAP.md rồi làm Phase 4.2:
Khởi tạo project FastAPI backend trong thư mục backend/
Tạo cấu trúc thư mục, requirements.txt, main.py
```

**Prompt 4.3:**
```
Đọc file ROADMAP.md rồi làm Phase 4.3:
Tạo file SQL migration database schema theo ROADMAP.
Hướng dẫn tôi setup Supabase project và chạy migration.
```

**Prompt 4.4:**
```
Đọc file ROADMAP.md rồi làm Phase 4.4:
Code Auth module: trang đăng ký, đăng nhập, chọn role (Teacher/Student).
Frontend (Next.js + Supabase Auth) + Backend middleware bảo vệ route.
```

**Prompt 4.5:**
```
Đọc file ROADMAP.md rồi làm Phase 4.5:
Hướng dẫn deploy frontend lên Vercel, backend lên Render.
Setup cron-job.org keep-alive và UptimeRobot.
Tạo file GitHub Actions CI/CD.
```

---

### ═══════════════════════════════════════
### PHASE 5: Dashboard & Upload
### ═══════════════════════════════════════

**Prompt 5.1:**
```
Đọc file ROADMAP.md rồi làm Phase 5.1:
Code Dashboard UI cho Giảng viên:
danh sách bài giảng, thống kê, nút tạo bài giảng mới.
```

**Prompt 5.2:**
```
Đọc file ROADMAP.md rồi làm Phase 5.2:
Code Dashboard UI cho Sinh viên:
danh sách bài giảng có thể học, tiến độ cá nhân, quiz.
```

**Prompt 5.3:**
```
Đọc file ROADMAP.md rồi làm Phase 5.3:
Code Upload Module:
Upload PDF/Word lên Supabase Storage, trích xuất text (PyMuPDF + python-docx),
preview nội dung, lưu transcript vào DB.
```

**Prompt 5.4:**
```
Đọc file ROADMAP.md rồi làm Phase 5.4:
Code Embedding Pipeline:
Chunk text bằng LangChain, tạo embeddings Gemini, lưu vào pgvector.
```

---

### ═══════════════════════════════════════
### PHASE 6: Sinh câu hỏi (CORE)
### ═══════════════════════════════════════

**Prompt 6.1:**
```
Đọc file ROADMAP.md rồi làm Phase 6.1:
Code Question Generation Service (backend):
Prompt templates cho MCQ/TrueFalse/ShortAnswer theo Bloom.
Gọi Gemini 2.0 Flash + fallback Groq.
```

**Prompt 6.2:**
```
Đọc file ROADMAP.md rồi làm Phase 6.2:
Code UI sinh câu hỏi (frontend):
Nút sinh câu hỏi, chọn số lượng/loại/Bloom level,
preview + chỉnh sửa trước khi lưu, ngân hàng câu hỏi.
```

---

### ═══════════════════════════════════════
### PHASE 7: RAG Chatbot
### ═══════════════════════════════════════

**Prompt 7.1:**
```
Đọc file ROADMAP.md rồi làm Phase 7.1:
Code RAG Pipeline (backend):
Nhận câu hỏi → search pgvector → ghép context → gọi Gemini → trả lời + trích dẫn.
```

**Prompt 7.2:**
```
Đọc file ROADMAP.md rồi làm Phase 7.2:
Code Chat UI (frontend):
Giao diện chat trên trang Lecture, hiển thị nguồn trích dẫn, lịch sử chat.
```

---

### ═══════════════════════════════════════
### PHASE 8: Quiz & Chấm điểm
### ═══════════════════════════════════════

**Prompt 8.1:**
```
Đọc file ROADMAP.md rồi làm Phase 8.1:
Code hệ thống tạo đề kiểm tra (backend + frontend):
Chọn câu hỏi từ ngân hàng, cấu hình thời gian, publish quiz.
```

**Prompt 8.2:**
```
Đọc file ROADMAP.md rồi làm Phase 8.2:
Code giao diện làm bài kiểm tra cho sinh viên:
Hiển thị câu hỏi, countdown timer, nộp bài.
```

**Prompt 8.3:**
```
Đọc file ROADMAP.md rồi làm Phase 8.3:
Code chấm điểm tự động:
MCQ instant grading, Short Answer dùng Gemini scoring,
phản hồi AI giải thích đáp án, dashboard kết quả cho GV.
```

---

### ═══════════════════════════════════════
### PHASE 9: Video Lip-sync
### ═══════════════════════════════════════

**Prompt 9.1:**
```
Đọc file ROADMAP.md rồi làm Phase 9.1:
Code Text-to-Speech service (backend):
Edge-TTS convert text → audio, hỗ trợ giọng Việt + Anh, tạo file SRT phụ đề.
```

**Prompt 9.2:**
```
Đọc file ROADMAP.md rồi làm Phase 9.2:
Code Lip-sync Pipeline (backend):
Gọi LivePortrait API trên HF Spaces, async job queue,
FFmpeg ghép audio + video + subtitle + watermark.
```

**Prompt 9.3:**
```
Đọc file ROADMAP.md rồi làm Phase 9.3:
Code UI tạo video (frontend):
Form nhập script + upload ảnh, hiển thị trạng thái job, video player với subtitle.
```

---

### ═══════════════════════════════════════
### PHASE 10-12: Tích hợp & Hoàn thiện
### ═══════════════════════════════════════

**Prompt 10.1:**
```
Đọc file ROADMAP.md rồi làm Phase 10:
Code Learning Analytics Dashboard: biểu đồ tiến độ, phân phối điểm, thời gian học.
Tích hợp test end-to-end tất cả luồng.
```

**Prompt 11.1:**
```
Đọc file ROADMAP.md rồi làm Phase 11:
Tạo bộ test data mẫu, chạy đánh giá Bloom accuracy,
tạo bảng kết quả thực nghiệm.
```

**Prompt 12.1:**
```
Đọc file ROADMAP.md rồi làm Phase 12:
Hoàn thiện README.md, tạo User Manual, API Documentation.
Clean code và optimize.
```

---

## 💡 PROMPT BỔ SUNG (khi cần)

**Khi gặp lỗi:**
```
Đọc file ROADMAP.md, tôi đang ở Phase [X].
Lỗi: [paste lỗi vào đây]
Fix giúp tôi.
```

**Khi muốn review:**
```
Đọc file ROADMAP.md, review lại Phase [X] đã làm.
Kiểm tra code có đúng không, chạy test.
```

**Khi muốn cập nhật roadmap:**
```
Cập nhật file ROADMAP.md: đánh dấu Phase [X] hoàn thành.
```

---

## ⚡ THỨ TỰ THỰC HIỆN

```
Bắt đầu từ đây ↓

4.1 → 4.2 → 4.3 → 4.4 → 4.5
 ↓
5.1 → 5.2 → 5.3 → 5.4
 ↓
6.1 → 6.2
 ↓
7.1 → 7.2
 ↓
8.1 → 8.2 → 8.3
 ↓
9.1 → 9.2 → 9.3
 ↓
10.1 → 11.1 → 12.1

Tổng: ~25 prompts để hoàn thành toàn bộ dự án
```
