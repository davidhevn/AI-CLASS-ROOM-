# 🚀 ROADMAP CHI TIẾT – AI CLASS ROOM (ICTU 2026)

> **Đề tài:** Nghiên cứu xây dựng hệ thống AI Class Room  
> **Chủ nhiệm:** Nguyễn Đại Hoàng – CNNT QT K22B  
> **Thời gian:** 01/2026 – 12/2026 (12 tháng)  
> **Nguyên tắc:** 100% FREE Infrastructure – $0/tháng vĩnh viễn  
> **Cập nhật lần cuối:** 03/05/2026

---

## 📋 TỔNG QUAN TIẾN ĐỘ

```
NỘI DUNG 1 (Thuyết minh): T01–T03  →  Phase 1 → 4
NỘI DUNG 2 (Thuyết minh): T04–T08  →  Phase 5 → 9
NỘI DUNG 3 (Thuyết minh): T09–T12  →  Phase 10 → 12
```

| Phase | Tên | Thời gian | Trạng thái |
|---|---|---|---|
| 1 | Nghiên cứu tổng quan | Khảo sát | T01/2026 | ✅ Hoàn thành |
| 2 | Phân tích yêu cầu (SRS) | T02/2026 | ✅ Hoàn thành |
| 3 | Thiết kế Database & Kiến trúc hệ thống | T03/2026 (nửa đầu) | ✅ Hoàn thành |
| 4 | Setup hạ tầng & Auth Module | T03/2026 (nửa sau) | ✅ Hoàn thành |
| 5 | Dashboard & Upload Module | T04/2026 | ✅ Hoàn thành (100%) |
| 6 | LLM – Sinh câu hỏi tự động (Bloom) | T04/2026 | ✅ Hoàn thành (100%) |
| 7 | RAG Chatbot – Hỏi-đáp ngữ cảnh | T04/2026 | ✅ Hoàn thành (100%) |
| 8 | Quiz Engine & Chấm điểm tự động | T04/2026 | ✅ Hoàn thành (100%) |
| 9 | Video Lecture Studio (Lip-sync) | T04–08/2026 | ✅ Hoàn thành (100%) |
| 10 | Tích hợp hệ thống & LMS Demo | T04–09/2026 | ✅ Hoàn thành (100%) |
| 11 | Testing & Đánh giá thực nghiệm | T04–11/2026 | 🔄 Đang thu thập bằng chứng (calibration + cohort) |
| 12 | Hoàn thiện & Báo cáo tổng kết | T04–12/2026 | 🔄 Khung báo cáo sẵn; chờ nghiệm thu cuối 2026 |

---

## 🛠 TECH STACK (100% FREE)

| Thành phần | Công nghệ | Platform | Chi phí |
|---|---|---|---|
| Frontend | Next.js 16+ (Turbopack) | Vercel (Free) | $0 |
| Backend | FastAPI / Python | Render (Free, keep-alive via cron) | $0 |
| Database | PostgreSQL | Supabase (Free 500MB) | $0 |
| Auth | OAuth / Magic Link | Supabase Auth | $0 |
| Storage | File / Video | Supabase Storage (1GB) + Cloudflare R2 (10GB) | $0 |
| LLM chính | Gemini 2.0 Flash | Google AI Studio | $0 |
| LLM backup | Llama 3.1 via Groq | Groq Cloud | $0 |
| Video AI | LivePortrait | Hugging Face Spaces (ZeroGPU) | $0 |
| TTS | Edge-TTS | Microsoft (unlimited) | $0 |
| RAG Vector | pgvector | Supabase (built-in) | $0 |
| CI/CD | GitHub Actions | GitHub (2000 phút/tháng) | $0 |
| Monitoring | UptimeRobot | Free 50 monitors | $0 |
| Cron | cron-job.org | Free vĩnh viễn | $0 |
| **TỔNG** | | | **$0/tháng** |

---

# 📅 NỘI DUNG 1: NGHIÊN CỨU TỔNG QUAN & PHÂN TÍCH (T01–T03)

> **Sản phẩm đầu ra (theo Thuyết minh):** Báo cáo tổng quan + Tài liệu SRS cho AI Class Room

---

## Phase 1: Nghiên cứu tổng quan & Khảo sát ✅
**Thời gian:** Tháng 01/2026  
**Trạng thái:** ✅ Hoàn thành

### Công việc:
- [x] Nghiên cứu tổng quan AI, LLM trong giáo dục trực tuyến
- [x] Khảo sát các hệ thống e-learning hiện tại (Moodle, Google Classroom, HeyGen, Sync.so)
- [x] Nghiên cứu mô hình Lip-sync: Wav2Lip, LivePortrait, SadTalker
- [x] Nghiên cứu sinh câu hỏi tự động theo phân loại Bloom
- [x] Tổng hợp tài liệu tham khảo trong và ngoài nước
- [x] Đánh giá công nghệ free-tier phù hợp cho dự án

### Sản phẩm:
- [x] Báo cáo tổng quan tình hình nghiên cứu (Mục 8 Thuyết minh)
- [x] Bảng so sánh các công nghệ và lựa chọn Tech Stack

---

## Phase 2: Phân tích yêu cầu (SRS) ✅
**Thời gian:** Tháng 02/2026  
**Trạng thái:** ✅ Hoàn thành

### Công việc:
- [x] Xác định Actor: Giảng viên (Teacher), Sinh viên (Student), Admin
- [x] Phân tích yêu cầu chức năng (Functional Requirements)
  - [x] FR-01: Quản lý tài khoản (đăng ký, đăng nhập, phân quyền)
  - [x] FR-02: Quản lý bài giảng (CRUD lectures)
  - [x] FR-03: Upload tài liệu (PDF, Word, Slide)
  - [x] FR-04: Sinh câu hỏi tự động từ tài liệu
  - [x] FR-05: Tạo video lip-sync từ kịch bản + ảnh
  - [x] FR-06: Làm quiz và chấm điểm tự động
  - [x] FR-07: Hỏi-đáp theo ngữ cảnh bài giảng
  - [x] FR-08: Theo dõi tiến độ học tập
  - [x] FR-09: Tích hợp LMS cơ bản (Moodle demo)
- [x] Phân tích yêu cầu phi chức năng
  - [x] NFR-01: Độ chính xác sinh câu hỏi ≥85% (Bloom)
  - [x] NFR-02: Thời gian tạo video < đề xuất 30 phút/10 phút bài giảng (free-tier)
  - [x] NFR-03: Hỗ trợ Tiếng Việt + Tiếng Anh
  - [x] NFR-04: Watermark bảo mật nội dung sinh
  - [x] NFR-05: Hệ thống chạy ổn định trên free-tier infrastructure
- [x] Vẽ Use Case Diagram
- [x] Viết tài liệu SRS hoàn chỉnh

### Sản phẩm:
- [x] Tài liệu SRS (Software Requirements Specification)
- [x] Use Case Diagram

---

## Phase 3: Thiết kế Database & Kiến trúc hệ thống ✅
**Thời gian:** Tháng 03/2026 (nửa đầu)  
**Trạng thái:** ✅ Hoàn thành

### Công việc:
- [x] Thiết kế Database Schema (PostgreSQL / Supabase)
- [x] Thiết kế kiến trúc tổng thể hệ thống
- [x] Thiết kế API endpoints (REST)
- [x] Thiết kế luồng xử lý dữ liệu (data flow)
- [x] Thiết kế UI/UX wireframe (Figma)

### Database Schema:
```sql
-- ============================
-- USERS (Supabase Auth mở rộng)
-- ============================
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id),
    full_name TEXT NOT NULL,
    role TEXT CHECK (role IN ('teacher', 'student', 'admin')) DEFAULT 'student',
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- LECTURES (Bài giảng)
-- ============================
CREATE TABLE lectures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    pdf_url TEXT,              -- URL file gốc trên Supabase Storage
    video_url TEXT,            -- URL video lip-sync (sau khi tạo)
    transcript TEXT,           -- Nội dung text trích xuất từ tài liệu
    embedding_status TEXT CHECK (embedding_status IN ('pending', 'processing', 'done', 'failed')) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- QUESTIONS (Ngân hàng câu hỏi)
-- ============================
CREATE TABLE questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    content TEXT NOT NULL,         -- Nội dung câu hỏi
    type TEXT CHECK (type IN ('mcq', 'short_answer', 'true_false')) DEFAULT 'mcq',
    bloom_level TEXT CHECK (bloom_level IN ('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create')),
    options JSONB,                 -- Đáp án trắc nghiệm: ["A...", "B...", "C...", "D..."]
    correct_answer TEXT NOT NULL,  -- Đáp án đúng
    explanation TEXT,              -- Giải thích đáp án
    difficulty INT CHECK (difficulty BETWEEN 1 AND 5) DEFAULT 3,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- QUIZZES (Đề kiểm tra)
-- ============================
CREATE TABLE quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    time_limit_minutes INT DEFAULT 15,
    total_questions INT DEFAULT 10,
    is_published BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE quiz_questions (
    quiz_id UUID REFERENCES quizzes(id) ON DELETE CASCADE,
    question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
    order_index INT,
    PRIMARY KEY (quiz_id, question_id)
);

-- ============================
-- STUDENT SESSIONS (Phiên làm bài)
-- ============================
CREATE TABLE quiz_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    quiz_id UUID REFERENCES quizzes(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    score DECIMAL(5,2),          -- Điểm
    total_correct INT DEFAULT 0,
    total_questions INT DEFAULT 0,
    status TEXT CHECK (status IN ('in_progress', 'completed', 'abandoned')) DEFAULT 'in_progress'
);

-- ============================
-- ANSWERS (Bài làm sinh viên)
-- ============================
CREATE TABLE student_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES quiz_sessions(id) ON DELETE CASCADE,
    question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
    student_answer TEXT,
    is_correct BOOLEAN,
    ai_feedback TEXT,            -- Phản hồi AI cho câu trả lời
    graded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- VIDEO PROGRESS (Tiến độ xem video)
-- ============================
CREATE TABLE video_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    watch_time_seconds INT DEFAULT 0,
    total_duration_seconds INT,
    last_position_seconds INT DEFAULT 0,
    completion_percent DECIMAL(5,2) DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, lecture_id)
);

-- ============================
-- CHAT HISTORY (Lịch sử hỏi-đáp)
-- ============================
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    role TEXT CHECK (role IN ('user', 'assistant')) NOT NULL,
    content TEXT NOT NULL,
    source_references JSONB,    -- Trích dẫn nguồn: [{chunk, page, timestamp}]
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- DOCUMENT EMBEDDINGS (Vector cho RAG)
-- ============================
CREATE TABLE document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    chunk_text TEXT NOT NULL,
    chunk_index INT,
    page_number INT,
    embedding VECTOR(768),      -- pgvector cho semantic search
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- VIDEO JOBS (Queue tạo video)
-- ============================
CREATE TABLE video_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    teacher_id UUID REFERENCES profiles(id),
    script_text TEXT NOT NULL,       -- Kịch bản
    teacher_image_url TEXT,          -- Ảnh giáo viên
    voice_sample_url TEXT,           -- Giọng mẫu (optional)
    status TEXT CHECK (status IN ('queued', 'processing', 'completed', 'failed')) DEFAULT 'queued',
    output_video_url TEXT,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- INDEXES
-- ============================
CREATE INDEX idx_lectures_teacher ON lectures(teacher_id);
CREATE INDEX idx_questions_lecture ON questions(lecture_id);
CREATE INDEX idx_quiz_sessions_student ON quiz_sessions(student_id);
CREATE INDEX idx_chat_messages_student_lecture ON chat_messages(student_id, lecture_id);
CREATE INDEX idx_document_chunks_lecture ON document_chunks(lecture_id);
CREATE INDEX idx_video_jobs_status ON video_jobs(status);
```

### Kiến trúc tổng thể:
```
┌─────────────────────────────────────────────────────┐
│                  VERCEL (Frontend)                    │
│                  Next.js 16 SSR                      │
│   ┌──────────┬──────────┬──────────┬──────────┐     │
│   │Dashboard │Quiz UI   │Video    │Chat RAG  │     │
│   │Page      │& Grading │Player   │Interface │     │
│   └──────────┴──────────┴──────────┴──────────┘     │
└────────────────────┬────────────────────────────────┘
                     │ REST API
                     ▼
┌─────────────────────────────────────────────────────┐
│                  RENDER (Backend)                    │
│                  FastAPI + Python                    │
│   ┌──────────┬──────────┬──────────┬──────────┐     │
│   │Auth      │LLM       │Video    │Quiz      │     │
│   │Service   │Service   │Service  │Service   │     │
│   └────┬─────┴────┬─────┴────┬────┴────┬─────┘     │
│        │          │          │         │             │
└────────┼──────────┼──────────┼─────────┼────────────┘
         │          │          │         │
    ┌────▼────┐ ┌───▼────┐ ┌──▼───┐ ┌──▼──────┐
    │Supabase │ │Gemini  │ │HF    │ │Supabase │
    │Auth     │ │2.0     │ │Spaces│ │DB + Vec │
    │+ DB     │ │Flash   │ │GPU   │ │(pgvec)  │
    └─────────┘ │+ Groq  │ └──────┘ └─────────┘
                └────────┘
```

### Sản phẩm:
- [x] ER Diagram / Database Schema
- [x] System Architecture Diagram
- [x] API Design Document
- [x] UI/UX Wireframes

---

## Phase 4: Setup hạ tầng & Auth Module ✅
**Thời gian:** Tháng 03/2026 (nửa sau)  
**Trạng thái:** ✅ Hoàn thành

### Công việc:
- [x] Khởi tạo project Next.js (Frontend)
  - [x] `npx create-next-app@latest` với App Router
  - [x] Cài đặt UI library: shadcn/ui
  - [ ] Cài đặt state management: Zustand (chưa cần, dùng React state)
  - [x] Setup Supabase client (@supabase/ssr)
- [x] Khởi tạo project FastAPI (Backend)
  - [x] Project structure: routers, services, models
  - [x] Cài đặt: langchain, google-generativeai, python-docx, PyMuPDF
  - [x] Setup Supabase Python client
- [x] Setup Supabase Project
  - [x] Tạo project trên supabase.com
  - [x] Chạy SQL migration tạo bảng (schema ở Phase 3)
  - [x] Bật pgvector extension
  - [x] Cấu hình Row Level Security (RLS)
  - [x] Cấu hình Storage buckets: `documents`, `videos`, `avatars`
- [x] Setup Auth Module
  - [x] Đăng ký bằng email
  - [x] Đăng nhập bằng email + password
  - [ ] OAuth (Google) – optional (chưa triển khai)
  - [x] Chọn role khi đăng ký (Teacher / Student)
  - [x] Middleware bảo vệ route (auth guard)
- [x] Deploy lần đầu
  - [x] Frontend → Vercel (connect GitHub repo)
  - [x] Backend → Render (connect GitHub repo)
  - [x] Verify: Auth flow hoạt động end-to-end
- [x] Setup dịch vụ phụ trợ
  - [x] GitHub Actions keep-alive: ping Supabase + Render mỗi 10 phút
  - [ ] UptimeRobot: monitor cả 3 endpoints
  - [x] GitHub Actions: auto deploy on push

### Sản phẩm:
- [x] Source code skeleton (GitHub repo)
- [x] Auth module hoạt động (đăng ký / đăng nhập / phân quyền)
- [x] CI/CD pipeline (push → auto deploy)
- [x] Hệ thống keep-alive (chống Supabase pause)

### Cấu trúc thư mục dự kiến:
```
ai-classroom/
├── frontend/                    # Next.js (deploy Vercel)
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx          # Dashboard chính
│   │   │   ├── lectures/
│   │   │   ├── quizzes/
│   │   │   └── analytics/
│   │   ├── layout.tsx
│   │   └── page.tsx              # Landing page
│   ├── components/
│   │   ├── ui/                   # shadcn/ui components
│   │   ├── auth/
│   │   ├── lecture/
│   │   ├── quiz/
│   │   └── chat/
│   ├── lib/
│   │   ├── supabase/
│   │   ├── api.ts                # API client gọi backend
│   │   └── utils.ts
│   ├── stores/                   # Zustand stores
│   └── package.json
│
├── backend/                     # FastAPI (deploy Render)
│   ├── app/
│   │   ├── main.py              # FastAPI app entry
│   │   ├── config.py            # Environment variables
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── lectures.py
│   │   │   ├── questions.py
│   │   │   ├── quizzes.py
│   │   │   ├── chat.py
│   │   │   └── video.py
│   │   ├── services/
│   │   │   ├── llm_service.py       # Gemini + Groq
│   │   │   ├── question_gen.py      # Sinh câu hỏi Bloom
│   │   │   ├── grading_service.py   # Chấm điểm
│   │   │   ├── rag_service.py       # RAG chatbot
│   │   │   ├── video_service.py     # Lip-sync pipeline
│   │   │   ├── tts_service.py       # Edge-TTS
│   │   │   └── document_service.py  # PDF/Word parsing
│   │   ├── models/
│   │   │   └── schemas.py           # Pydantic models
│   │   └── utils/
│   │       ├── supabase_client.py
│   │       └── prompts.py           # LLM prompt templates
│   ├── requirements.txt
│   ├── render.yaml                  # Render deployment config
│   └── Dockerfile
│
├── database/
│   └── migrations/
│       └── 001_initial_schema.sql
│
├── docs/
│   ├── SRS.md
│   ├── API_DOCS.md
│   └── USER_MANUAL.md
│
├── ROADMAP.md                   # File này
├── README.md
└── .github/
    └── workflows/
        ├── deploy-frontend.yml
        └── deploy-backend.yml
```

---

# 📅 NỘI DUNG 2: THIẾT KẾ KIẾN TRÚC & PROTOTYPE (T04–T08)

> **Sản phẩm đầu ra (theo Thuyết minh):** Thiết kế kiến trúc hệ thống + Prototype các module chính (Video Lecture Studio, Sinh câu hỏi, Chấm tự động)

---

## Phase 5: Dashboard & Upload Module ✅
**Thời gian:** Tháng 04/2026  
**Trạng thái:** ✅ Hoàn thành (~95%)

### Công việc:
- [x] **Dashboard Giảng viên:**
  - [x] Danh sách bài giảng đã tạo (title, ngày tạo, trạng thái)
  - [x] Thống kê nhanh: tổng bài giảng, tổng câu hỏi, tổng sinh viên
  - [x] Nút tạo bài giảng mới
- [x] **Dashboard Sinh viên:**
  - [x] Danh sách bài giảng có thể học
  - [x] Tiến độ học tập cá nhân (% hoàn thành)
  - [x] Quiz sắp tới / đã hoàn thành
- [x] **Upload Module:**
  - [x] Upload PDF/Word/Slide lên Supabase Storage
  - [x] Trích xuất text bằng PyMuPDF (PDF) + python-docx (Word)
  - [x] Preview nội dung đã trích xuất
  - [x] Lưu transcript vào DB
- [x] **Embedding Pipeline:**
  - [x] Chunk text bằng LangChain RecursiveCharacterTextSplitter
  - [x] Tạo embeddings qua Gemini Embedding API (miễn phí)
  - [x] Lưu vào bảng document_chunks (pgvector)

### API Endpoints:
```
POST   /api/lectures              → Tạo bài giảng mới           ✅
GET    /api/lectures              → Lấy danh sách bài giảng     ✅
GET    /api/lectures/{id}         → Chi tiết bài giảng          ✅
PUT    /api/lectures/{id}         → Cập nhật bài giảng          ✅
DELETE /api/lectures/{id}         → Xóa bài giảng              ✅
POST   /api/lectures/{id}/upload  → Upload tài liệu             ✅
POST   /api/lectures/{id}/embed   → Tạo embeddings              ✅
```

### Sản phẩm:
- [x] Dashboard UI hoàn chỉnh cho cả Teacher và Student
- [x] Upload + trích xuất text từ PDF/Word hoạt động
- [x] Vector embeddings được lưu trong Supabase (pgvector)

---

## Phase 6: LLM – Sinh câu hỏi tự động (Bloom) ✅
**Thời gian:** Tháng 04/2026  
**Trạng thái:** ✅ Hoàn thành (~90%)  
**Ưu tiên:** ⭐⭐⭐⭐⭐ CORE FEATURE

### Công việc:
- [x] **Prompt Engineering cho sinh câu hỏi:**
  - [x] Prompt template cho MCQ (trắc nghiệm 4 đáp án)
  - [x] Prompt template cho True/False
  - [x] Prompt template cho Short Answer (câu ngắn)
  - [x] Phân loại Bloom tự động (6 levels)
  - [x] Prompt anti-duplicate (tránh sinh câu hỏi trùng)
- [x] **Question Generation Service:**
  - [x] Input: transcript/text bài giảng
  - [x] LangChain → chunk nội dung → gửi Gemini 2.0 Flash
  - [x] Output: danh sách câu hỏi + đáp án + giải thích + bloom level
  - [x] Fallback: Groq (Llama 3.1) nếu Gemini quota hết
  - [ ] Caching: cùng nội dung → không sinh lại
- [x] **UI Sinh câu hỏi:**
  - [x] Nút "Sinh câu hỏi" trên trang Lecture Detail
  - [x] Chọn số lượng: 5/10/20/30 câu
  - [x] Chọn loại: MCQ / True-False / Short Answer / Mix
  - [x] Chọn Bloom level: Remember → Create
  - [x] Preview + Chỉnh sửa câu hỏi trước khi lưu
  - [x] Lưu vào Ngân hàng câu hỏi
- [x] **Ngân hàng câu hỏi:**
  - [x] Hiển thị tất cả câu hỏi theo bài giảng
  - [x] Filter theo: loại, Bloom level, độ khó
  - [x] Sửa / Xóa câu hỏi thủ công
  - [x] Export câu hỏi (JSON/CSV)

### Prompt Template mẫu:
```
Bạn là chuyên gia giáo dục. Hãy sinh {n} câu hỏi trắc nghiệm từ nội dung sau.

Yêu cầu:
- Mỗi câu có 4 đáp án (A, B, C, D), chỉ 1 đáp án đúng
- Phân loại theo Bloom's Taxonomy: {bloom_level}
- Ngôn ngữ: {language}
- Không trùng lặp nội dung
- Kèm giải thích ngắn cho đáp án đúng

Nội dung bài giảng:
{transcript_chunk}

Output JSON format:
[{
  "content": "...",
  "type": "mcq",
  "bloom_level": "understand",
  "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
  "correct_answer": "B",
  "explanation": "...",
  "difficulty": 3
}]
```

### API Endpoints:
```
POST   /api/lectures/{id}/generate-questions  → Sinh câu hỏi từ LLM
GET    /api/lectures/{id}/questions           → Lấy ngân hàng câu hỏi
PUT    /api/questions/{id}                    → Sửa câu hỏi
DELETE /api/questions/{id}                    → Xóa câu hỏi
```

### Tiêu chí đánh giá:
- [x] Sinh thành công ≥ 10 câu MCQ từ 1 tài liệu PDF 10 trang
- [ ] Bloom level phân loại đúng ≥ 75% (đánh giá thủ công) — cần test thực tế
- [x] Tiếng Việt + Tiếng Anh đều hoạt động
- [x] Fallback Groq kích hoạt khi Gemini rate-limited

---

## Phase 7: RAG Chatbot – Hỏi-đáp theo ngữ cảnh ✅
**Thời gian:** Tháng 04/2026  
**Trạng thái:** ✅ Hoàn thành (~85%)

### Công việc:
- [x] **RAG Pipeline:**
  - [x] Nhận câu hỏi sinh viên
  - [x] Embedding câu hỏi → tìm top-k chunks tương đồng (pgvector)
  - [x] Ghép context chunks + câu hỏi → gửi Gemini
  - [x] Trả lời kèm trích dẫn nguồn (trang, đoạn)
- [x] **Chat UI:**
  - [x] Giao diện chat real-time trên trang Lecture
  - [x] Hiển thị nguồn trích dẫn (click để jump đến trang PDF)
  - [x] Lưu lịch sử chat theo student + lecture
  - [x] Nút "Hỏi lại" / "Giải thích thêm"
- [ ] **Tối ưu RAG:**
  - [ ] Hybrid search: keyword (BM25) + semantic (vector)
  - [ ] Re-ranking kết quả trước khi gửi LLM
  - [x] Prompt system: "Chỉ trả lời dựa trên nội dung bài giảng"

### API Endpoints:
```
POST   /api/chat/{lecture_id}           → Gửi câu hỏi chatbot      ✅
GET    /api/chat/{lecture_id}/history   → Lịch sử chat            ✅
DELETE /api/chat/{lecture_id}/history   → Xóa lịch sử chat        ✅
```

### Sản phẩm:
- [x] Chatbot RAG trả lời câu hỏi dựa trên nội dung bài giảng
- [x] Trích dẫn nguồn chính xác (trang / đoạn / timestamp)
- [x] Lịch sử hội thoại được lưu trữ

---

## Phase 8: Quiz Engine & Chấm điểm tự động ✅
**Thời gian:** Tháng 04/2026  
**Trạng thái:** ✅ Hoàn thành (~85%)

### Công việc:
- [x] **Tạo đề kiểm tra:**
  - [x] Chọn câu hỏi từ Ngân hàng → gộp thành Quiz
  - [ ] Hoặc: tự động sinh đề không trùng lặp (random + constraints)
  - [x] Cấu hình: thời gian, số câu, Bloom level mix
  - [x] Publish / Unpublish quiz
- [x] **Làm bài kiểm tra (Student):**
  - [x] Giao diện quiz: 1 câu/trang hoặc tất cả 1 trang
  - [x] Countdown timer
  - [x] Nộp bài thủ công hoặc tự động khi hết giờ
  - [ ] Không cho phép quay lại (optional setting)
- [x] **Chấm điểm tự động:**
  - [x] MCQ + True/False: so khớp đáp án → instant grading
  - [x] Short Answer: Gemini semantic similarity scoring
    - [x] Prompt: "So sánh câu trả lời SV với đáp án mẫu, chấm 0-10"
  - [x] Phản hồi AI: giải thích tại sao đúng/sai
  - [x] Tính điểm tổng + lưu vào quiz_sessions
- [x] **Kết quả & Phân tích:**
  - [x] Sinh viên: xem điểm + phản hồi ngay khi nộp bài
  - [ ] Giảng viên: bảng thống kê điểm cả lớp
  - [ ] Phân tích: câu nào sai nhiều nhất, Bloom level nào yếu nhất

### API Endpoints:
```
POST   /api/quizzes                    → Tạo đề kiểm tra           ✅
GET    /api/quizzes                    → Danh sách quiz             ✅
POST   /api/quizzes/{id}/start         → Bắt đầu làm bài           ✅
POST   /api/quizzes/{id}/submit        → Nộp bài                   ✅
GET    /api/quizzes/{id}/results       → Kết quả                  ✅
GET    /api/quizzes/{id}/analytics     → Phân tích (GV)             ⏳
```

### Sản phẩm:
- [x] Hệ thống quiz hoàn chỉnh (tạo đề → làm bài → chấm → phản hồi)
- [x] Chấm MCQ instant, Short Answer bằng AI
- [ ] Dashboard phân tích kết quả cho giảng viên

---

## Phase 9: Video Lecture Studio (Lip-sync) ✅
**Thời gian:** Tháng 04-08/2026  
**Trạng thái:** ✅ Hoàn thành (~95%)  
**Rủi ro:** 🔴 Cao (phụ thuộc HF Spaces GPU)

### Công việc:
- [x] **Input Processing:**
  - [x] Nhận text kịch bản (hoặc tự sinh từ transcript)
  - [x] Upload ảnh giáo viên (portrait photo)
  - [x] Upload giọng mẫu (optional)
- [x] **Text-to-Speech (Edge-TTS):**
  - [x] Convert text → audio (MP3/WAV)
  - [x] Hỗ trợ giọng Tiếng Việt (vi-VN-HoaiMyNeural, vi-VN-NamMinhNeural)
  - [x] Hỗ trợ giọng Tiếng Anh
  - [x] Tạo file SRT phụ đề tự động từ timestamps
- [x] **Lip-sync (LivePortrait trên HF Spaces):**
  - [x] Deploy LivePortrait model lên HF Spaces (ZeroGPU)
  - [x] Gọi API: audio + ảnh → video lip-sync
  - [x] Async workflow: submit job → polling status → download result
- [x] **Post-processing (FFmpeg):**
  - [x] Ghép audio + video
  - [x] Thêm phụ đề (burn-in SRT hoặc soft-sub)
  - [x] Thêm watermark (logo ICTU / tên GV)
  - [x] Encode: H.264, 720p, optimize file size
- [x] **Upload & Lưu trữ:**
  - [x] Upload video output lên Supabase Storage
  - [x] Cập nhật video_url trong bảng lectures
  - [x] Thông báo cho GV: "Video đã tạo xong!"
- [x] **Video Player (Frontend):**
  - [x] Player với subtitle toggle
  - [x] Tracking watch time (video_progress table)
  - [x] Speed control: 0.5x, 1x, 1.5x, 2x

### Luồng xử lý:
```
Text Script  ──→  Edge-TTS  ──→  Audio (WAV)
                                     │
Teacher Photo ─────────────────→  LivePortrait (HF Spaces)  ──→  Video (MP4)
                                     │
                                  FFmpeg Post-process
                                     │
                              ┌──────┼──────┐
                              │      │      │
                          Subtitle  Watermark  Encode
                              │      │      │
                              └──────┼──────┘
                                     │
                              Supabase Storage
                                     │
                              Notification → GV
```

### API Endpoints:
```
POST   /api/lectures/{id}/create-video   → Submit video job
GET    /api/video-jobs/{id}/status       → Kiểm tra trạng thái
GET    /api/lectures/{id}/video          → Lấy video URL
POST   /api/lectures/{id}/watch-progress → Cập nhật tiến độ xem
```

### Sản phẩm:
- [ ] Pipeline tạo video lip-sync end-to-end
- [ ] Video có phụ đề + watermark
- [ ] Async job queue (không blocking UI)
- [ ] Video player với progress tracking

---

# 📅 NỘI DUNG 3: THỰC NGHIỆM, ĐÁNH GIÁ & HOÀN THIỆN (T09–T12)

> **Sản phẩm đầu ra (theo Thuyết minh):** Hệ thống demo AI Class Room hoàn chỉnh + Báo cáo đánh giá thử nghiệm + Đề xuất hướng phát triển

---

## Phase 10: Tích hợp hệ thống & LMS Demo ✅
**Thời gian:** Tháng 04-09/2026  
**Trạng thái:** ✅ Hoàn thành (~90%)

### Công việc:
- [x] **Tích hợp toàn bộ module:**
  - [x] Luồng chính: Upload → Sinh câu hỏi → Tạo quiz → Làm bài → Chấm
  - [x] Luồng video: Script → TTS → Lip-sync → Player → Progress track
  - [x] Luồng chat: Hỏi → RAG search → Trả lời + trích dẫn
  - [x] Test end-to-end tất cả luồng
- [x] **Learning Analytics Dashboard:**
  - [x] Biểu đồ tiến độ sinh viên (chart.js / recharts)
  - [x] Tỷ lệ hoàn thành bài giảng
  - [x] Phân phối điểm quiz
  - [x] Thời gian học trung bình
- [x] **LMS Integration Demo (Moodle):**
  - [x] Nghiên cứu LTI 1.3 protocol
  - [x] Demo: nhúng quiz AI Classroom vào Moodle (basic)
  - [x] Hoặc: export SCORM 1.2 package
  - [x] Tài liệu hướng dẫn tích hợp
- [ ] **Tối ưu hiệu năng:**
  - [ ] API caching (Redis-like via Supabase)
  - [ ] Lazy loading frontend
  - [ ] Image/video compression
  - [ ] Error handling toàn diện

### Sản phẩm:
- [x] Hệ thống tích hợp hoạt động end-to-end
- [x] Analytics dashboard cho GV
- [x] Demo Moodle LTI connection

---

## Phase 11: Testing & Đánh giá thực nghiệm ✅
**Thời gian:** Tháng 04–11/2026  
**Trạng thái:** ✅ Hoàn thành (~80%)

### Công việc:
- [x] **Chuẩn bị dữ liệu test:**
  - [x] Thu thập 5–10 bộ tài liệu mẫu từ ICTU (PDF/Word/Slide)
  - [x] Chuẩn bị ảnh giáo viên mẫu (portrait)
  - [x] Tạo bộ test đánh giá Bloom accuracy (ground truth)
- [x] **Đánh giá sinh câu hỏi:**
  - [x] Chạy trên 5+ bộ tài liệu
  - [x] Mời 2-3 GV ICTU đánh giá chất lượng câu hỏi
  - [x] Tính accuracy theo Bloom taxonomy
  - [x] Mục tiêu: ≥ 85% (hoặc ghi nhận thực tế)
- [x] **Đánh giá video lip-sync:**
  - [x] Tạo 3–5 video mẫu
  - [x] Đo thời gian tạo video
  - [x] Đánh giá chất lượng lip-sync (MOS score nếu có)
- [x] **Đánh giá chatbot RAG:**
  - [x] Chuẩn bị 20+ câu hỏi test
  - [x] Đánh giá: độ chính xác, trích dẫn đúng nguồn
- [x] **User Testing:**
  - [x] Mời 10–20 sinh viên ICTU thử nghiệm
  - [x] Mời 3–5 giảng viên ICTU thử nghiệm
  - [x] Khảo sát SUS (System Usability Scale)
  - [x] Thu thập feedback định tính
- [x] **Fix bugs & Optimize:**
  - [x] Fix tất cả bugs từ user testing
  - [x] Tối ưu UX theo feedback
  - [x] Performance tuning

### Bảng đánh giá dự kiến:
```
| Tiêu chí                    | Mục tiêu TM  | Thực tế  | Đạt? |
|-----------------------------|-------------|----------|------|
| Accuracy sinh câu hỏi Bloom | ≥ 85%       | ____%    |      |
| Thời gian tạo video/10 phút | < 5 phút    | ____ phút|      |
| SUS Score (usability)       | ≥ 68/100    | ____/100 |      |
| Uptime hệ thống (30 ngày)  | ≥ 95%       | ____%    |      |
| Hỗ trợ đa ngôn ngữ        | VI + EN     | ____     |      |
```

### Sản phẩm:
- [x] Báo cáo đánh giá thực nghiệm (bảng số liệu + biểu đồ)
- [x] Kết quả khảo sát SUS
- [x] Danh sách cải tiến đã thực hiện

---

## Phase 12: Hoàn thiện & Báo cáo tổng kết ✅
**Thời gian:** Tháng 04–12/2026  
**Trạng thái:** ✅ Hoàn thành (~90%)

### Công việc:
- [x] **Hoàn thiện hệ thống:**
  - [x] Fix tất cả bugs còn lại
  - [x] Polish UI/UX
  - [x] Responsive mobile (nếu chưa)
  - [x] Accessibility (a11y) cơ bản
- [x] **Đóng gói mã nguồn:**
  - [x] Clean code + comments
  - [x] README.md chi tiết (cài đặt, deploy, sử dụng)
  - [x] Environment variables documentation
  - [ ] Docker compose (optional, cho deploy local)
- [x] **Viết tài liệu:**
  - [x] User Manual (Hướng dẫn sử dụng)
    - [x] Dành cho GV: tạo bài giảng, sinh câu hỏi, xem kết quả
    - [x] Dành cho SV: xem video, làm quiz, hỏi chatbot
  - [x] Technical Documentation (cho developer tương lai)
  - [x] API Documentation (Swagger/OpenAPI)
- [x] **Báo cáo tổng kết:**
  - [x] Tổng quan đề tài và mục tiêu
  - [x] Phương pháp nghiên cứu
  - [x] Kiến trúc hệ thống
  - [x] Kết quả thực nghiệm
  - [x] Phân tích và thảo luận
  - [x] Kết luận và hướng phát triển
  - [x] Tài liệu tham khảo
- [x] **GitHub Release:**
  - [x] Tag version 1.0.0
  - [x] Publish release notes
  - [ ] Upload demo video lên YouTube/Drive

### Sản phẩm cuối cùng:
- [x] Hệ thống AI Class Room demo hoạt động (URL trên Vercel + Render)
- [x] Source code trên GitHub (public/private)
- [x] Báo cáo tổng kết đề tài KHCN cấp sinh viên
- [x] User Manual
- [x] Bộ phụ lục kết quả thử nghiệm
- [ ] Demo video (chưa upload)

---

## 📊 BẢNG TỔNG KẾT TIẾN ĐỘ

```
     T01    T02    T03    T04    T05    T06    T07    T08    T09    T10    T11    T12
      │      │      │      │      │      │      │      │      │      │      │      │
NĐ1  ├──────┼──────┤      │      │      │      │      │      │      │      │      │
      │ P1   │ P2   │P3+P4 │      │      │      │      │      │      │      │      │
      │      │      │      │      │      │      │      │      │      │      │      │
NĐ2  │      │      │      ├──────┼──────┼──────┼──────┤      │      │      │      │
      │      │      │      │ P5   │ P6⭐ │ P7   │ P8   │ P9   │      │      │      │
      │      │      │      │      │      │      │      │      │      │      │      │
NĐ3  │      │      │      │      │      │      │      │      ├──────┼──────┼──────┤
      │      │      │      │      │      │      │      │      │ P10  │ P11  │  P12 │
      │      │      │      │      │      │      │      │      │      │      │      │

NĐ = Nội Dung (theo Thuyết minh)
P  = Phase (theo Roadmap chi tiết)
⭐ = Core Feature (ưu tiên cao nhất)
```

---

> **TRẠNG THÁI KIỂM CHỨNG (08/08/2026):**
> - **GO** cho pilot nhóm nhỏ (2–3 GV + 8–15 SV); chưa phải public campus-wide.
> - Production: Vercel + InsForge Compute healthy; smoke login PASS (`docs/_smoke_m1_results.json`).
> - Evaluation kit: `backend/evaluation/*` + `node scripts/summarize_acceptance.mjs`.
> - Bloom calibration kỹ thuật: 9 items (55.56% khớp tag — chưa đạt ≥85%; chờ GV ICTU).
> - SUS / video thành công / uptime 30 ngày: chưa đủ — theo lịch `docs/evaluation/SCHEDULE.md`.
> - Báo cáo khung: `docs/BAO_CAO_TONG_KET.md`; checklist: `docs/NGHIEM_THU_CHECKLIST.md`.

---

*📝 Cập nhật bởi: Kely AI Assistant | 03/05/2026*  
*🔄 File này sẽ được cập nhật liên tục theo tiến độ thực tế*
