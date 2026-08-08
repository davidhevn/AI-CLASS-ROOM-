# 🎓 AI Class Room

> Nền tảng AI hỗ trợ dạy - học: tạo video bài giảng lip-sync, sinh câu hỏi theo Bloom, chấm điểm tự động và RAG chatbot theo ngữ cảnh học liệu.  
> **100% free tier** – dự án NCKH cấp sinh viên, Trường ĐH CNTT&TT Thái Nguyên (ICTU), 2026.

[![Frontend](https://img.shields.io/badge/Frontend-Vercel-000?logo=vercel)](https://vercel.com)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render)](https://render.com)
[![Backend Platform](https://img.shields.io/badge/BaaS-InsForge-6D5DFB)](https://insforge.dev)
[![AI](https://img.shields.io/badge/AI-Gemini_2.0-4285F4?logo=google)](https://ai.google.dev)

---

## ✨ Điểm nổi bật

- **Video Lecture Studio**: tạo video lip-sync từ text + ảnh giáo viên.
- **Question Generator**: sinh câu hỏi tự động theo Bloom từ PDF/Word.
- **Auto Grading**: chấm điểm trắc nghiệm & câu ngắn, có phản hồi AI.
- **RAG Chatbot**: hỏi-đáp theo ngữ cảnh học liệu với trích dẫn nguồn.
- **Learning Analytics**: theo dõi tiến độ học tập & sẵn sàng tích hợp LMS.

### Core Flow
```
Upload PDF/Word → Extract Text → Generate Questions → Create Quiz → Auto Grading
                                                         ↓
                            RAG Chatbot ← Embeddings (pgvector)
                                                         ↓
                            Video Lip-sync (TTS + LivePortrait) → Video Player → Progress Tracking
```

---

## 🔗 Demo

| Service | URL |
|---------|-----|
| Frontend | https://ai-class-room-lac.vercel.app |
| Backend API | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev |
| API docs | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/docs |
| InsForge | https://di33vg9f.ap-southeast.insforge.app |

---

## 🧱 Tech Stack

| Layer | Technology | Hosting |
|-------|-----------|---------|
| Frontend | Next.js 16 (App Router) | Vercel (Free) |
| Backend | FastAPI (Python 3.12) | Render (Free) |
| Database | PostgreSQL + pgvector | InsForge |
| Auth & Storage | InsForge Auth + private buckets | InsForge |
| AI/LLM | DeepSeek V4 (Flash/Pro) + Gemini 2.0 Flash + Groq | Google AI + Groq + DeepSeek | Free/Paid |
| Video | LivePortrait + Edge-TTS | HF Spaces (Free) | $0 |
| CI/CD | GitHub Actions | GitHub (Free) | $0 |

**Chi phí vận hành: Rất nhỏ/Free tier (tùy thuộc vào DeepSeek API key)**

---

## 📦 Cấu trúc dự án

```
AI-CLASS-ROOM/
├── frontend/               # Next.js (Vercel)
│   ├── app/                # App Router pages
│   ├── components/         # React components
│   ├── actions/            # Server actions
│   └── lib/                # Utils & InsForge client
│
├── backend/                # FastAPI (Render)
│   ├── app/
│   │   ├── routers/        # API endpoints
│   │   ├── services/       # Business logic
│   │   ├── models/         # Pydantic schemas
│   │   └── utils/          # InsForge REST adapter, prompts
│   ├── tests/              # Pytest tests
│   ├── Dockerfile
│   └── requirements.txt
│
├── migrations/             # InsForge-managed SQL migrations
│
├── docs/                   # Documentation
│   ├── TECHNICAL.md        # Technical architecture
│   └── USER_MANUAL.md      # User guide
│
├── ROADMAP.md              # Development roadmap
└── README.md               # This file
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Python 3.12+
- Git

### 1) Clone repository
```bash
git clone https://github.com/davidhevn/AI-CLASS-ROOM-.git
cd AI-CLASS-ROOM-
```

### 2) Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate       # Windows
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### 3) Frontend
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

### 4) InsForge backend
```bash
npx @insforge/cli login
npx @insforge/cli link
npx @insforge/cli db migrations up --all
```

---

## 🔑 Environment Variables

### Backend (.env)
| Variable | Description |
|----------|-------------|
| `INSFORGE_URL` | InsForge project URL |
| `INSFORGE_ANON_KEY` | InsForge user-scoped anon key |
| `INSFORGE_API_KEY` | InsForge admin key (server-only) |
| `DEEPSEEK_API_KEY` | DeepSeek Platform API Key (Premium LLM provider) |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `GROQ_API_KEY` | Groq Cloud API key |

### Frontend (.env.local)
| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_INSFORGE_URL` | InsForge project URL |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | InsForge anon key |
| `NEXT_PUBLIC_API_URL` | Backend API URL |

---

## 📖 Documentation

| Document | Link |
|----------|------|
| User Manual | docs/USER_MANUAL.md |
| Technical Docs | docs/TECHNICAL.md |
| API Reference | `http://localhost:8000/docs` until production redeploy |
| SUS Survey Form | docs/SUS_Survey.md |

---

## Current Status (08/2026)

| Phase | Status |
|-------|--------|
| Phase 1-4 (Setup) | ✅ 100% |
| Phase 5 (Dashboard) | ✅ 100% |
| Phase 6 (Question Gen) | ✅ 100% |
| Phase 7 (RAG Chatbot) | ✅ 100% |
| Phase 8 (Quiz Engine) | ✅ 100% |
| Phase 9 (Video Studio) | ✅ Module done — re-measure video jobs in pilot |
| Phase 10 (Integration) | ✅ 100% |
| Phase 11 (Testing) | 🔄 Evidence in progress — see `backend/evaluation/` |
| Phase 12 (Finalize) | 🔄 Report kit ready — cohort SUS/uptime/video pending |

**Release status: GO for small-cohort pilot** (2–3 GV + 8–15 SV), not campus-wide.
See `docs/GO_LIVE_REPORT.md`, `docs/PILOT_RUNBOOK.md`, `docs/BAO_CAO_TONG_KET.md`.
Acceptance numbers: `backend/evaluation/acceptance_summary.json` (do not invent missing metrics).

---

## 👨‍💻 Author

**Nguyễn Đại Hoàng** – CNNT QT K22B  
Viện Đào tạo Quốc tế – Trường ĐH CNTT&TT, ĐH Thái Nguyên (ICTU)

**Cố vấn khoa học:** ThS. Vũ Đức Quang

---

## 📄 License

This project is developed for academic research purposes at ICTU.
