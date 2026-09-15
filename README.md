# AI Class Room

Nền tảng AI hỗ trợ dạy–học: xử lý học liệu, sinh câu hỏi theo Bloom, quiz & chấm điểm, RAG chatbot có trích dẫn, video bài giảng lip-sync và analytics.

Dự án NCKH cấp sinh viên — Viện Đào tạo Quốc tế, Trường ĐH CNTT&TT Thái Nguyên (ICTU), 2026.

[![Production](https://img.shields.io/badge/App-aiclassroom.io.vn-0EA5E9)](https://aiclassroom.io.vn)
[![Frontend](https://img.shields.io/badge/Frontend-Cloudflare_Workers-F38020?logo=cloudflare)](https://workers.cloudflare.com)
[![Backend](https://img.shields.io/badge/API-InsForge_Compute-6D5DFB)](https://insforge.dev)
[![BaaS](https://img.shields.io/badge/Data-InsForge_Postgres-6D5DFB)](https://insforge.dev)

---

## Demo

| Service | URL |
|---------|-----|
| App (production) | https://aiclassroom.io.vn |
| API | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev |
| API docs | https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/docs |
| InsForge project | https://di33vg9f.ap-southeast.insforge.app |
| Uptime summary | https://ai-classroom-uptime-probe.nguyendaihoangbs05kaka.workers.dev/summary |

Smoke gần nhất (2026-08-09): app `/` **200**, API `/health` **200**, `/ready` **ready**.

---

## Tính năng chính

- **Document pipeline (async):** upload PDF/DOCX/PPTX ≤ 50MB → extract → dense summary → embeddings (pgvector); sanitize Unicode để tránh lỗi JSON InsForge
- **Question Generator:** sinh câu hỏi theo cấp độ Bloom từ học liệu
- **Quiz & Auto Grading:** trắc nghiệm / đúng–sai / câu ngắn; màn làm bài & kết quả immersive; link chia sẻ tự ghi danh khi bài giảng đã công bố
- **RAG Chatbot:** hỏi–đáp theo ngữ cảnh bài giảng, tóm tắt + citation có excerpt
- **Video Lecture Studio:** lip-sync từ script + ảnh giáo viên (TTS) — **chỉ giảng viên**; sinh viên chỉ xem khi đã có video
- **Learning Analytics:** tiến độ, điểm quiz, tổng quan giảng viên
- **Giao diện Neobrutalism:** Landing page có hiệu ứng WOW với Framer Motion
- **Quản lý Thông báo (Real-time):** Chuông thông báo drop-down tiện dụng cho người dùng
- **Profile & Cài đặt:** Đổi tên, avatar, mật khẩu bảo mật
- **RBAC:** route/UI tách rõ GV / SV (ẩn tạo video, ngân hàng câu hỏi, analytics, tạo bài giảng đối với sinh viên)
- **Admin console:** tạo tài khoản + phân quyền (`/dashboard/admin`, chỉ role `admin`)

```text
Upload tài liệu → Queue extract/summary/embed → Sinh câu hỏi / Quiz
                              ↓
                    RAG Chat (summary + chunks + citations)
                              ↓
              Video lip-sync (GV) → Player (SV) → Progress / Analytics
```

---

## Tech stack

| Layer | Technology | Hosting |
|-------|------------|---------|
| Frontend | Next.js 16 (App Router) + OpenNext | Cloudflare Workers (`aiclassroom.io.vn`) |
| Backend API | FastAPI (Python 3.12) | InsForge Compute (Fly.io, region `sin`, always-on) |
| Database | PostgreSQL + pgvector | InsForge |
| Auth & Storage | InsForge Auth + private buckets (S3 upload-strategy) | InsForge |
| AI / LLM | DeepSeek V4 + Gemini + Groq | Provider APIs |
| Embeddings | Gemini `gemini-embedding-001` (768-d) | Google AI |
| Video | LivePortrait + Edge-TTS | Hugging Face Spaces |
| Uptime | Cloudflare Worker cron + Keep-Alive Action | Cloudflare / GitHub |

---

## Cấu trúc repo

```text
AI-CLASS-ROOM/
├── frontend/                 # Next.js → Cloudflare Workers (OpenNext)
├── backend/                  # FastAPI → InsForge Compute
├── migrations/               # InsForge SQL migrations
├── database/migrations/      # Mirror / reference SQL
├── cloudflare/uptime-probe/  # Cron uptime worker
├── docs/                     # Manual, technical, pilot, pipeline
├── design-system/            # Design notes
├── scripts/                  # Smoke & ops helpers
└── README.md
```

---

## Quick start (local)

### Yêu cầu

- Node.js 20+
- Python 3.12+
- InsForge CLI (`npx @insforge/cli`)

### Clone

```bash
git clone https://github.com/davidhevn/AI-CLASS-ROOM-.git
cd AI-CLASS-ROOM-
```

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # macOS/Linux
pip install -r requirements.txt
cp .env.example .env            # điền InsForge + LLM keys
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local      # INSFORGE + NEXT_PUBLIC_API_URL
npm run dev
```

### InsForge

```bash
npx @insforge/cli login
npx @insforge/cli link
npx @insforge/cli db migrations up --all
```

### Deploy (tóm tắt)

```bash
# API (always-on, region Singapore)
npx @insforge/cli compute deploy ./backend --name ai-class-room-api \
  --port 8000 --cpu shared-1x --memory 512 --region sin \
  --env-file ./backend/.env.compute

# Frontend
cd frontend && npm run deploy
```

Chi tiết domain/Workers: [`docs/DOMAIN_AICLASSROOM.md`](docs/DOMAIN_AICLASSROOM.md)  
Pipeline tài liệu: [`docs/DOCUMENT_PIPELINE.md`](docs/DOCUMENT_PIPELINE.md)

---

## Biến môi trường

### Backend

| Variable | Mô tả |
|----------|--------|
| `INSFORGE_URL` | URL dự án InsForge |
| `INSFORGE_ANON_KEY` | Anon key |
| `INSFORGE_API_KEY` | Admin key (chỉ server) |
| `DEEPSEEK_API_KEY` / `GEMINI_API_KEY` / `GROQ_API_KEY` | LLM providers |
| `MAX_UPLOAD_MB` | Giới hạn upload (mặc định `50`) |

### Frontend

| Variable | Mô tả |
|----------|--------|
| `NEXT_PUBLIC_INSFORGE_URL` | InsForge URL |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | Anon key (Workers secret nếu cần) |
| `NEXT_PUBLIC_API_URL` | URL FastAPI |
| `NEXT_PUBLIC_APP_URL` | Origin app (`https://aiclassroom.io.vn`) |
| `NEXT_PUBLIC_MAX_UPLOAD_MB` | Giới hạn client (mặc định `50`) |

Không commit file `.env*` — xem `.gitignore`.

---

## Tài liệu

| Tài liệu | Đường dẫn |
|----------|-----------|
| Hướng dẫn người dùng | [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md) |
| Kiến trúc kỹ thuật | [`docs/TECHNICAL.md`](docs/TECHNICAL.md) |
| Document pipeline | [`docs/DOCUMENT_PIPELINE.md`](docs/DOCUMENT_PIPELINE.md) |
| Domain / Cloudflare | [`docs/DOMAIN_AICLASSROOM.md`](docs/DOMAIN_AICLASSROOM.md) |
| Pilot runbook | [`docs/PILOT_RUNBOOK.md`](docs/PILOT_RUNBOOK.md) |
| Uptime monitoring | [`docs/UPTIME_MONITORING.md`](docs/UPTIME_MONITORING.md) |
| Go-live report | [`docs/GO_LIVE_REPORT.md`](docs/GO_LIVE_REPORT.md) |
| Roadmap | [`ROADMAP.md`](ROADMAP.md) |

---

## Tiến độ dự án (cập nhật 15/09/2026)

### Theo phase NCKH

| Phase | Hạng mục | Trạng thái |
|-------|----------|------------|
| 1–4 | Nghiên cứu, SRS, DB, Auth | ✅ Hoàn thành |
| 5 | Dashboard & Upload | ✅ Production |
| 6 | Sinh câu hỏi Bloom | ✅ Production |
| 7 | RAG Chatbot | ✅ Production (summary + citations) |
| 8 | Quiz & chấm điểm | ✅ Production (UX làm bài / kết quả đã nâng cấp) |
| 9 | Video Lecture Studio | ✅ Module xong — cần đo lại job lip-sync trong pilot |
| 10 | Tích hợp hệ thống | ✅ Production trên Cloudflare + InsForge |
| 11 | Cải tiến UI/UX & Tính năng | ✅ Production (Neobrutalism Landing, Notifications, Profile, Filters) |
| 12 | Testing & TDD | ✅ Hoàn thành (áp dụng skill TDD với Playwright/Node:test) |
| 13 | Đánh giá thực nghiệm | 🔄 Đang thu thập (SUS, Bloom review GV, uptime 30 ngày) |
| 14 | Báo cáo tổng kết / nghiệm thu | 🔄 Khung sẵn — chờ cohort T09–T10 |

### Module production

| Hạng mục | Trạng thái |
|----------|------------|
| Auth (email + Google) + redirect `?next=` | Production |
| Dashboard GV / SV tách menu | Production |
| Lectures + async document pipeline ≤ 50MB | Production |
| Question bank (scoped query, không embed lồng) | Production |
| Quiz share link + auto-enroll khi bài đã công bố | Production |
| Quiz take / results UI immersive | Production |
| Lọc & Tìm kiếm bài giảng | Production |
| RBAC UI + guard route chỉ GV | Production |
| Admin: tạo tài khoản + phân quyền GV | Production |
| RAG chat + expandable citations | Production |
| Hệ thống Thông báo (Notifications) | Production |
| Quản lý tài khoản (Profile & Security) | Production |
| Giao diện Neobrutalism Landing Page | Production |
| Video studio (GV tạo / SV xem) | Production (job HF cần đo lại) |
| Analytics giảng viên | Production |
| Frontend hosting | Cloudflare Workers — `aiclassroom.io.vn` |
| API hosting | InsForge Compute always-on (`sin`, 512MB) |

### Đã ổn định gần đây (08/2026)

- Cutover frontend **Vercel → Cloudflare Workers** + domain riêng
- Pipeline tài liệu async + upload S3/presigned trên InsForge Cloud
- Fix Mixed Content (slash redirect HTTP), Unicode PDF → InsForge JSON
- Fix sinh viên vào nhầm UI tạo video / tab giảng viên
- Fix link quiz: công bố bài giảng + login quay lại `/take`

### Còn lại trước nghiệm thu cuối

1. Pilot cohort **2–3 GV + 8–15 SV** theo [`docs/PILOT_RUNBOOK.md`](docs/PILOT_RUNBOOK.md)
2. Thu **SUS ≥ 10** phản hồi; mở rộng Bloom review với GV ICTU
3. Đo lại **video lip-sync** trên phiên GV thật (job HF Spaces)
4. Giữ cửa sổ **uptime ≥ 30 ngày** (`docs/UPTIME_MONITORING.md`)
5. Cập nhật số liệu vào [`docs/BAO_CAO_TONG_KET.md`](docs/BAO_CAO_TONG_KET.md) sau T10

**Quyết định hiện tại:** **GO** cho pilot nhỏ — chưa campus-wide.  
Chi tiết: `docs/GO_LIVE_REPORT.md`, `docs/NGHIEM_THU_CHECKLIST.md`.

---

## Tác giả

**Nguyễn Đại Hoàng** — CNNT QT K22B  
Viện Đào tạo Quốc tế — Trường ĐH CNTT&TT, ĐH Thái Nguyên (ICTU)

**Cố vấn khoa học:** ThS. Vũ Đức Quang

---

## License

Phát triển phục vụ nghiên cứu khoa học tại ICTU.  
Repo hiện đang ở chế độ private.
