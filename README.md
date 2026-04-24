# 🎓 AI Class Room

> Hệ thống AI hỗ trợ dạy-học tích hợp Video Lip-sync, sinh câu hỏi và chấm điểm tự động.  
> **100% FREE Infrastructure** – Dự án NCKH cấp sinh viên, Trường ĐH CNTT&TT Thái Nguyên (ICTU) 2026.

[![Deploy Frontend](https://img.shields.io/badge/Frontend-Vercel-000?logo=vercel)](https://vercel.com)
[![Deploy Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render)](https://render.com)
[![Database](https://img.shields.io/badge/Database-Supabase-3ECF8E?logo=supabase)](https://supabase.com)
[![AI](https://img.shields.io/badge/AI-Gemini_2.0-4285F4?logo=google)](https://ai.google.dev)

---

## 🚀 Features

| # | Feature | Description | Status |
|---|---------|-------------|--------|
| 1 | **Video Lecture Studio** | Tạo video bài giảng lip-sync từ text + ảnh giáo viên | ~95% |
| 2 | **Auto Question Generator** | Sinh câu hỏi tự động theo phân loại Bloom từ PDF/Word | ~90% |
| 3 | **Auto Grading** | Chấm điểm trắc nghiệm & câu ngắn với phản hồi AI | ~85% |
| 4 | **RAG Chatbot** | Hỏi-đáp theo ngữ cảnh bài giảng với trích dẫn nguồn | ~85% |
| 5 | **Learning Analytics** | Theo dõi tiến độ học tập & tích hợp LMS (Moodle) | ~90% |

### Core Flow
```
Upload PDF/Word → Extract Text → Generate Questions → Create Quiz → Auto Grading
                                                         ↓
                            RAG Chatbot ← Embeddings (pgvector)
                                                         ↓
                            Video Lip-sync (TTS + LivePortrait) → Video Player → Progress Tracking
```

---

## 🛠 Tech Stack

| Layer | Technology | Hosting |
|-------|-----------|---------|
| Frontend | Next.js 14+ (App Router) | Vercel (Free) |
| Backend | FastAPI (Python 3.12) | Render (Free) |
| Database | PostgreSQL + pgvector | Supabase (Free) |
| Auth | Supabase Auth | Supabase (Free) |
| AI/LLM | Gemini 2.0 Flash + Groq | Google AI + Groq (Free) |
| Video | LivePortrait + Edge-TTS | HF Spaces (Free) |
| CI/CD | GitHub Actions | GitHub (Free) |

**Total cost: $0/month**

---

## 📦 Project Structure

```
ai-classroom/
├── frontend/               # Next.js (Vercel)
│   ├── app/                # App Router pages
│   ├── components/         # React components
│   ├── lib/                # Utilities & API client
│   └── stores/             # Zustand state management
│
├── backend/                # FastAPI (Render)
│   ├── app/
│   │   ├── routers/        # API endpoints
│   │   ├── services/       # Business logic
│   │   ├── models/         # Pydantic schemas
│   │   └── utils/          # Supabase client, prompts
│   ├── tests/              # Pytest tests
│   ├── Dockerfile
│   └── requirements.txt
│
├── database/
│   └── migrations/         # SQL migration files
│
├── .github/workflows/      # CI/CD pipelines
│   ├── deploy-frontend.yml
│   ├── deploy-backend.yml
│   └── keep-alive.yml      # Anti Supabase pause
│
├── docs/                   # Documentation
├── ROADMAP.md              # Development roadmap
└── README.md               # This file
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Python 3.12+
- Git

### 1. Clone the repository
```bash
git clone https://github.com/davidhevn/AI-CLASS-ROOM-.git
cd AI-CLASS-ROOM-
```

### 2. Setup Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate       # Windows
pip install -r requirements.txt
cp .env.example .env         # Then fill in your keys
uvicorn app.main:app --reload --port 8000
```

### 3. Setup Frontend
```bash
cd frontend
npm install
cp .env.example .env.local   # Then fill in your keys
npm run dev
```

### 4. Setup Database
1. Create a free project at [supabase.com](https://supabase.com)
2. Go to SQL Editor → paste `database/migrations/001_initial_schema.sql`
3. Run the migration

---

## 🔑 Environment Variables

### Backend (.env)
| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase anon/public key |
| `SUPABASE_SERVICE_KEY` | Supabase service role key |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `GROQ_API_KEY` | Groq Cloud API key |

### Frontend (.env.local)
| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `NEXT_PUBLIC_API_URL` | Backend API URL |

---

## 🔗 Live Demo URLs

| Service | URL |
|---------|-----|
| Frontend | https://ai-class-room-lac.vercel.app |
| Backend API | https://ai-class-room-backend.onrender.com |
| API Docs | https://ai-class-room-backend.onrender.com/docs |

---

## 📖 Documentation

| Document | Link |
|----------|------|
| User Manual | `docs/USER_MANUAL.md` |
| Technical Docs | `docs/TECHNICAL.md` |
| API Reference | https://ai-class-room-backend.onrender.com/docs |
| SUS Survey Form | `docs/SUS_Survey.md` |

---

## 👨‍💻 Author

**Nguyễn Đại Hoàng** – CNNT QT K22B  
Viện Đào tạo Quốc tế – Trường ĐH CNTT&TT, ĐH Thái Nguyên (ICTU)

**Cố vấn khoa học:** ThS. Vũ Đức Quang

---

## 📄 License

This project is developed for academic research purposes at ICTU.

---

## 📊 Project Timeline

- **Start:** January 2026
- **End:** December 2026
- **Duration:** 12 months (student research project)

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Đăng ký tài khoản |
| POST | `/api/auth/login` | Đăng nhập |
| POST | `/api/auth/logout` | Đăng xuất |

### Lectures
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/lectures` | Tạo bài giảng mới |
| GET | `/api/lectures` | Lấy danh sách bài giảng |
| GET | `/api/lectures/{id}` | Chi tiết bài giảng |
| PUT | `/api/lectures/{id}` | Cập nhật bài giảng |
| DELETE | `/api/lectures/{id}` | Xóa bài giảng |
| POST | `/api/lectures/{id}/upload` | Upload tài liệu |
| POST | `/api/lectures/{id}/embed` | Tạo embeddings |

### Questions
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/lectures/{id}/generate-questions` | Sinh câu hỏi từ LLM |
| GET | `/api/lectures/{id}/questions` | Lấy ngân hàng câu hỏi |
| PUT | `/api/questions/{id}` | Sửa câu hỏi |
| DELETE | `/api/questions/{id}` | Xóa câu hỏi |

### Quizzes
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/quizzes` | Tạo đề kiểm tra |
| GET | `/api/quizzes` | Danh sách quiz |
| POST | `/api/quizzes/{id}/start` | Bắt đầu làm bài |
| POST | `/api/quizzes/{id}/submit` | Nộp bài |
| GET | `/api/quizzes/{id}/results` | Kết quả |

### Chat (RAG)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat/{lecture_id}` | Gửi câu hỏi chatbot |
| GET | `/api/chat/{lecture_id}/history` | Lịch sử chat |

### Video
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/lectures/{id}/create-video` | Tạo video lip-sync |
| GET | `/api/video-jobs/{id}/status` | Kiểm tra trạng thái video |
| GET | `/api/lectures/{id}/video` | Lấy video URL |
| POST | `/api/lectures/{id}/watch-progress` | Cập nhật tiến độ xem |

### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/overview` | Tổng quan analytics |
| GET | `/api/analytics/lectures/{id}` | Analytics theo bài giảng |
| GET | `/api/analytics/students` | Analytics sinh viên |

### Health
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/health/db` | Database connection |

---

## 🗄️ Database Schema (Core Tables)

```sql
-- Users (Supabase Auth mở rộng)
profiles: id, full_name, role, avatar_url, created_at

-- Lectures
lectures: id, teacher_id, title, description, pdf_url, video_url, transcript

-- Questions
questions: id, lecture_id, content, type, bloom_level, options, correct_answer

-- Quizzes
quizzes: id, lecture_id, title, time_limit_minutes, is_published

-- Quiz Sessions
quiz_sessions: id, student_id, quiz_id, score, status

-- Video Progress
video_progress: student_id, lecture_id, watch_time_seconds, completion_percent

-- Chat History
chat_messages: student_id, lecture_id, role, content, source_references

-- Document Embeddings (RAG)
document_chunks: lecture_id, chunk_text, embedding
```

See `database/migrations/` for full schema.

---

## ✅ Current Status (20/04/2026)

| Phase | Status |
|-------|--------|
| Phase 1-4 (Setup) | ✅ 100% |
| Phase 5 (Dashboard) | ✅ ~95% |
| Phase 6 (Question Gen) | ✅ ~90% |
| Phase 7 (RAG Chatbot) | ✅ ~85% |
| Phase 8 (Quiz Engine) | ✅ ~85% |
| Phase 9 (Video Studio) | ✅ ~95% |
| Phase 10 (Integration) | ✅ ~90% |
| Phase 11 (Testing) | ⏳ ~80% |
| Phase 12 (Finalize) | 🔄 In Progress |

**Overall: ~90% complete**
