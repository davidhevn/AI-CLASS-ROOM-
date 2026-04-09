# 🎓 AI Class Room

> Hệ thống AI hỗ trợ dạy-học tích hợp Video Lip-sync, sinh câu hỏi và chấm điểm tự động.  
> **100% FREE Infrastructure** – Dự án NCKH cấp sinh viên, Trường ĐH CNTT&TT Thái Nguyên (ICTU) 2026.

[![Deploy Frontend](https://img.shields.io/badge/Frontend-Vercel-000?logo=vercel)](https://vercel.com)
[![Deploy Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render)](https://render.com)
[![Database](https://img.shields.io/badge/Database-Supabase-3ECF8E?logo=supabase)](https://supabase.com)
[![AI](https://img.shields.io/badge/AI-Gemini_2.0-4285F4?logo=google)](https://ai.google.dev)

---

## 🚀 Features

| # | Feature | Description |
|---|---------|-------------|
| 1 | **Video Lecture Studio** | Tạo video bài giảng lip-sync từ text + ảnh giáo viên |
| 2 | **Auto Question Generator** | Sinh câu hỏi tự động theo phân loại Bloom từ PDF/Word |
| 3 | **Auto Grading** | Chấm điểm trắc nghiệm & câu ngắn với phản hồi AI |
| 4 | **RAG Chatbot** | Hỏi-đáp theo ngữ cảnh bài giảng với trích dẫn nguồn |
| 5 | **Learning Analytics** | Theo dõi tiến độ học tập & tích hợp LMS (Moodle) |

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

## 👨‍💻 Author

**Nguyễn Đại Hoàng** – CNNT QT K22B  
Viện Đào tạo Quốc tế – Trường ĐH CNTT&TT, ĐH Thái Nguyên (ICTU)

**Cố vấn khoa học:** ThS. Vũ Đức Quang

---

## 📄 License

This project is developed for academic research purposes at ICTU.
