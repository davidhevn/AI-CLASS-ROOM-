# 📚 AI Class Room - Technical Documentation

> Tài liệu kỹ thuật cho developer và người bảo trì hệ thống.
>
> Trạng thái public pilot và quy trình triển khai được kiểm soát tại
> `GO_LIVE_REPORT.md` và `PILOT_RUNBOOK.md`. Các phần LTI/SCORM hiện chỉ là
> demo và bị tắt mặc định.

---

## 1. ARCHITECTURE OVERVIEW

```
┌─────────────────────────────────────────────────────────────┐
│                     FRONTEND (Vercel)                       │
│                     Next.js 14 + TypeScript                │
│   ┌──────────┬──────────┬──────────┬──────────┬──────────┐  │
│   │Dashboard│  Quiz UI │ Video    │  Chat    │Analytics │  │
│   │         │          │ Player   │  RAG     │Dashboard │  │
│   └────┬─────┴────┬─────┴────┬───┴────┬────┴────┬─────┘  │
└────────┼──────────┼──────────┼────────┼──────────┼──────────┘
         │          │          │        │          │
    REST API    │     WebSocket │        │          │
         ▼      ▼          ▼    ▼        ▼          ▼
┌─────────────────────────────────────────────────────────────┐
│                    BACKEND (Render)                         │
│                    FastAPI + Python                         │
│   ┌──────────┬──────────┬──────────┬──────────┬──────────┐  │
│   │ Auth     │ Lecture  │ Quiz    │  Video   │Analytics │         │
│   │Router   │ Router  │ Router │  Router │ Router  │         │
│   └────┬─────┴────┬─────┴────┬─────┴────┬────┴────┘  │
└────────┼──────────┼──────────┼──────────┼──────────┼──────────┘
         │          │          │          │          │
    ▼    ▼          ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼
┌────────┐  ┌──────────┐ ┌─────────┐ ┌──────────┐
│Supabase│  │Gemini API │ │ Groq    │ │HF Spaces │
│Auth+DB │  │LLM       │ │LLM      │ │LivePortrt│
│+pgVec │  └──────────┘ └─────────┘ └──────────┘
```

---

## 2. DATABASE SCHEMA

### Tables

```sql
-- Users (extended with Supabase Auth)
profiles (
  id UUID PRIMARY KEY,
  full_name TEXT,
  role TEXT CHECK (role IN ('teacher', 'student')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ
)

-- Lectures
lectures (
  id UUID PRIMARY KEY,
  teacher_id UUID REFERENCES profiles(id),
  title TEXT,
  description TEXT,
  pdf_url TEXT,
  video_url TEXT,
  transcript TEXT,
  embedding_status TEXT, -- pending/processing/done/failed
  created_at TIMESTAMPTZ
)

-- Questions
questions (
  id UUID PRIMARY KEY,
  lecture_id UUID REFERENCES lectures(id),
  content TEXT,
  type TEXT, -- mcq/true_false/short_answer
  bloom_level TEXT, -- remember/understand/apply/analyze/evaluate/create
  options JSONB,
  correct_answer TEXT,
  explanation TEXT,
  difficulty INT
)

-- Quizzes
quizzes (
  id UUID PRIMARY KEY,
  lecture_id UUID REFERENCES lectures(id),
  title TEXT,
  time_limit_minutes INT,
  is_published BOOLEAN
)

-- Quiz Sessions
quiz_sessions (
  id UUID PRIMARY KEY,
  student_id UUID,
  quiz_id UUID,
  status TEXT, -- in_progress/completed
  score DECIMAL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
)

-- Document Chunks (for RAG)
document_chunks (
  id UUID PRIMARY KEY,
  lecture_id UUID,
  chunk_text TEXT,
  chunk_index INT,
  embedding VECTOR(768)
)

-- Video Progress
video_progress (
  student_id UUID,
  lecture_id UUID,
  watch_time_seconds INT,
  completion_percent DECIMAL
)

-- Chat Messages
chat_messages (
  id UUID PRIMARY KEY,
  student_id UUID,
  lecture_id UUID,
  role TEXT, -- user/assistant
  content TEXT,
  source_references JSONB
)
```

---

## 3. API ENDPOINTS

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login, returns token |
| GET | `/api/auth/me` | Get current user |

### Lectures
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/lectures/` | List all lectures |
| POST | `/api/lectures/` | Create lecture |
| GET | `/api/lectures/{id}` | Get lecture details |
| POST | `/api/lectures/{id}/upload` | Thin upload (≤50MB) → queue async extract/summary/embed |
| POST | `/api/lectures/{id}/reprocess` | Re-run pipeline from stored `document_path` |
| POST | `/api/lectures/{id}/embed` | Re-create embeddings from transcript |
| POST | `/api/lectures/{id}/generate-questions` | Generate questions |

### Questions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/questions/?lecture_id=` | Get questions |
| PUT | `/api/questions/{id}` | Update question |
| DELETE | `/api/questions/{id}` | Delete question |

### Quizzes
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/quizzes/` | Create quiz |
| GET | `/api/quizzes/` | List quizzes |
| POST | `/api/quizzes/{id}/start` | Start quiz session |
| POST | `/api/quizzes/{id}/submit` | Submit quiz |
| GET | `/api/quizzes/{id}/results` | Get results |
| GET | `/api/quizzes/{id}/analytics` | Get analytics |

### Chat (RAG)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat/{lecture_id}` | Send message |
| GET | `/api/chat/{lecture_id}/history` | Get chat history |

### Video
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/video/{lecture_id}/create` | Create video job |
| GET | `/api/video/jobs/{id}/status` | Get job status |
| POST | `/api/video/{lecture_id}/watch-progress` | Update progress |

### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/overview` | System overview |
| GET | `/api/analytics/lectures` | Lecture analytics |
| GET | `/api/analytics/students` | Student progress |

---

## 4. EXTERNAL SERVICES

### Supabase
- **Project**: bgupirczqornfdyonsbb
- **Services**:
  - Auth (OAuth)
  - Database (PostgreSQL)
  - Storage (files, videos)
  - Realtime (optional)

### Google AI (Gemini)
- **Model**: gemini-2.0-flash
- **Use**: Question generation, chat, grading

### Groq
- **Model**: llama-3.1-8b-instant
- **Use**: Fallback when Gemini quota exhausted

### Hugging Face Spaces
- **Space**: KlingTeam/LivePortrait
- **Use**: Video lip-sync generation

### Edge TTS
- **Voices**: vi-VN-HoaiMyNeural, vi-VN-NamMinhNeural, en-US-AvaNeural

---

## 5. DEPLOYMENT

### Frontend (Vercel)
```bash
cd frontend
npm run build
# Auto-deploy on push to main
```

### Backend (Render)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
# Auto-deploy on push to main
```

### Keep-Alive (Anti-Supabase Pause)
```yaml
# .github/workflows/keep-alive.yml
- Cron: Every 10 minutes
- Ping: Supabase + Render URLs
```

---

## 6. SECURITY

### Environment Variables (DO NOT COMMIT)
```
# Backend
SUPABASE_URL=https://bgupirczqornfdyonsbb.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_KEY=eyJ...
GEMINI_API_KEY=AIza...
GROQ_API_KEY=gsk_...
HF_API_TOKEN=hf_...

# Frontend
NEXT_PUBLIC_SUPABASE_URL=https://bgupirczqornfdyonsbb.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_API_URL=https://ai-class-room-backend.onrender.com
```

### Security Measures
- CORS restricted to known domains
- JWT token verification on all endpoints
- RLS enabled on all tables
- Service role key never exposed to frontend

---

## 7. MONITORING

### Logs
- Backend: Render Dashboard → Logs
- Frontend: Vercel Dashboard → Logs

### Uptime
- UptimeRobot: 50 free monitors
- Pings every 5 minutes

---

## 8. DEVELOPMENT

### Local Development
```bash
# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev
```

### Testing
```bash
# Backend tests
cd backend
pytest tests/ -v

# Run specific test
pytest tests/test_health.py -v
```

---

## 9. TROUBLESHOOTING

| Issue | Solution |
|-------|----------|
| Supabase paused | Use keep-alive cron |
| 429 Rate limit | Wait or use Groq fallback |
| Video generation fails | Check HF Spaces status |
| Auth errors | Verify JWT token |

---

## 10. API REFERENCE

Full API docs available at: https://ai-class-room-backend.onrender.com/docs

---

> Last updated: April 2026