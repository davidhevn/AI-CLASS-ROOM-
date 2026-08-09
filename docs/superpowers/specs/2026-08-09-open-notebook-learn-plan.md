# Kế hoạch: Học Open Notebook → AI Class Room (Hướng C)

**Ngày:** 2026-08-09  
**Nguồn tham chiếu:** `E:\Cac du an visual\open-notebook` (clone, không fork vào repo)  
**Mục tiêu sản phẩm:** (A) xử lý PDF lớn ổn định hơn + (B) chat kiểu NotebookLM (citation + summary)  
**Nguyên tắc:** vay kỹ thuật / UX, không copy stack SurrealDB hay worker surreal-commands nguyên khối.

---

## 1. Hiện trạng AI Class Room (baseline)

| Bước | Cách làm hiện tại | Điểm yếu với file lớn |
|------|-------------------|------------------------|
| Upload | `POST /api/lectures/{id}/upload` đọc hết file vào RAM, extract **đồng bộ** trong request | Timeout / OOM khi PDF lớn |
| Giới hạn | FE + BE: **20MB**, PDF/DOCX/PPTX | User bị chặn sớm; không có job dài hơi |
| Extract | PyMuPDF / python-docx / python-pptx | Không OCR PDF scan |
| Embed | `POST .../embed` + `BackgroundTasks` → chunk **800 ký tự**, embed từng chunk Gemini | Batch kém; chunk chưa token-aware |
| Chat RAG | `rag_answer` đã trả `sources` (chunk_index, page, similarity) + context | FE chưa hiển thị citation rõ; thiếu dense summary như NotebookLM |
| Trạng thái | `embedding_status`: pending / processing / done / failed | Chưa có `extracting` / progress % / retry |

Open Notebook làm khác: upload → queue async → extract (content-core/Docling) → chunk token-aware → batch embed → Chat full / Ask RAG; default body **100MB**.

---

## 2. Phạm vi hướng C (làm / không làm)

### Làm (trong kế hoạch này)

**Phase A — Pipeline tài liệu lớn**
1. Tách upload khỏi extract/embed (async pipeline trên Fly).
2. Nâng giới hạn có kiểm soát lên **50MB** (cấu hình được; mặc định 50).
3. Cải thiện chunk (token/overlap) + batch embed.
4. UI progress + retry khi fail.

**Phase B — Chat NotebookLM-lite**
5. Sinh / lưu **dense summary** sau extract (insight ngắn).
6. RAG trả về **citations** (chunk_id, excerpt, score) lên UI chat.
7. Chat dùng summary + top-k chunks (không nhét full transcript).

### Không làm (ngoài phạm vi v1)

- Fork Open Notebook / thay Postgres bằng SurrealDB.
- OCR Docling đầy đủ (chỉ ghi note Phase C tùy chọn).
- Podcast multi-speaker.
- Ask đa-bài-giảng toàn khóa (có thể Phase C sau khi citation ổn).
- Queue Redis/Celery riêng (dùng BackgroundTasks/Fly process trước; nâng cấp sau nếu cần).

---

## 3. Kiến trúc đích (high level)

```
[FE UploadZone]
    │  multipart ≤ MAX_UPLOAD_MB (50)
    ▼
POST /upload  ──► Storage (InsForge) + lectures.document_path
                  embedding_status = "queued"
                  BackgroundTasks: process_document(lecture_id)
    │
    ▼ (worker / background)
extract_text ──► transcript + lectures.summary (dense)
                  status = "extracted" | "failed"
    │
    ▼
chunk + batch_embed ──► document_chunks
                        status = "done" | "failed"
    │
    ▼
[FE poll GET lecture] ── hiển thị progress

[ChatWidget]
    │
POST /api/chat ──► retrieve top-k chunks (+ optional summary)
                 ──► LLM answer + citations[]
                 ──► UI: câu trả lời + nguồn trích dẫn
```

### Trạng thái đề xuất (`embedding_status` mở rộng nghĩa hoặc thêm cột)

Giữ cột `embedding_status` (tránh migration phức tạp nếu có thể), map:

| Giá trị | Nghĩa UI |
|---------|----------|
| `pending` | Chưa có tài liệu |
| `queued` | Đã upload, chờ xử lý |
| `processing` | Đang extract và/hoặc embed (giữ như cũ) |
| `done` | Sẵn sàng chat RAG |
| `failed` | Lỗi; cho nút Thử lại |

Optional (nếu cần chi tiết hơn): thêm `process_error TEXT`, `process_progress INT` (0–100) — **khuyến nghị thêm 2 cột này** để UI và debug rõ.

---

## 4. Phase A — Chi tiết kỹ thuật

### A1. Nâng giới hạn & chặn sớm

- `MAX_FILE_SIZE_MB = 50` trong `document_service.py` + `UploadZone.tsx`.
- Env `MAX_UPLOAD_MB` để đổi không cần sửa code.
- FastAPI: giới hạn body (middleware hoặc `File` size check trước khi đọc hết nếu khả thi).
- Fly / proxy: đảm bảo request body limit ≥ 50MB (ghi chú deploy checklist).

**Tiêu chí xong:** Upload PDF 45MB thành công vào Storage; PDF 51MB bị từ chối rõ ràng.

### A2. Upload mỏng (thin upload)

Đổi `upload_document`:

1. Validate type/size.
2. Upload Storage.
3. Update DB: `document_path`, `embedding_status=queued`, clear `process_error`.
4. `BackgroundTasks.add_task(process_lecture_document, lecture_id)`.
5. Response ngay: `{ status: "queued" }` — **không** extract trong request.

**Rủi ro Fly scale-to-zero:** BackgroundTasks có thể bị cắt nếu machine sleep. Mitigation v1:

- Bật/giữ **always-on** cho API compute (đã dùng).
- Idempotent job: nếu restart, endpoint `POST .../reprocess` chạy lại từ `document_path`.
- Log + `process_error` khi fail.

**Tiêu chí xong:** Request upload trả về < 5s với file 30–50MB; extract chạy sau đó.

### A3. Job `process_lecture_document`

File mới gợi ý: `backend/app/services/document_pipeline.py`

```
1. status → processing, progress 10
2. Download bytes từ Storage (không giữ mãi trên disk)
3. extract_text → lưu transcript, progress 40
4. generate_dense_summary(transcript) → lectures.summary (Phase B sớm một phần), progress 60
5. embed_and_store_batched(transcript) → progress 90
6. status → done, progress 100
On error: status → failed, process_error = message
```

Embed cải tiến (`embedding_service.py`):

- Chunk: ~400–512 **tokens** (tiktoken hoặc ước lượng 4 chars/token), overlap ~10–15%.
- Batch embed: nhóm N chunk / request Gemini nếu API cho phép; fallback tuần tự + retry.
- Xóa chunks cũ trước khi ghi (giữ hành vi hiện tại).

**Tiêu chí xong:** PDF 40–50MB text-layer → `done` trong thời gian chấp nhận được (đo & ghi vào báo cáo); UI hiện progress.

### A4. FE UploadZone + Lecture detail

- Sau upload: poll `GET /api/lectures/{id}` mỗi 2–3s đến `done`/`failed`.
- Badge: Đang xử lý / Sẵn sàng / Lỗi + nút **Thử lại** → `POST .../reprocess`.
- Copy UI: “Tối đa 50MB · PDF, DOCX, PPTX”.

---

## 5. Phase B — Chi tiết kỹ thuật

### B1. Dense summary

- Sau extract (trong pipeline A3): gọi LLM với prompt “tóm tắt dày đặc nội dung bài giảng, 400–800 từ, giữ thuật ngữ”.
- Lưu `lectures.summary` (cột mới `TEXT`).
- Dùng làm context ưu tiên trong chat + hiển thị panel “Tóm tắt bài giảng”.

**Tiêu chí xong:** Mỗi bài có summary sau xử lý; chat không cần full transcript.

### B2. Citations trong RAG

**Baseline:** `rag_answer` đã trả `sources` + `used_context`. Việc chính là **làm giàu payload + wire FE**, không viết lại RAG từ đầu.

```json
{
  "answer": "...",
  "sources": [
    { "chunk_index": 3, "page_number": 12, "similarity": 0.82, "excerpt": "..." }
  ],
  "used_context": true
}
```

- Thêm `excerpt` (đoạn ngắn) vào mỗi source nếu chưa có.
- Prompt: khuyến khích đánh dấu `[N]` khớp thứ tự source.
- FE `ChatWidget`: list nguồn expand dưới mỗi câu trả lời (hiện đang bỏ qua `sources`).

**Tiêu chí xong:** ≥1 câu hỏi trên bài đã embed → UI hiện ≥1 citation khớp nội dung PDF.

### B3. Chiến lược context (học Open Notebook)

Thứ tự đưa vào LLM:

1. `lectures.summary` (nếu có)
2. Top-k chunk excerpts
3. Lịch sử chat ngắn (đã có)

Cắt theo `MAX_CONTEXT_CHARS` (giữ / chỉnh lên có kiểm soát). Không đưa full transcript vào mọi turn.

---

## 6. Lộ trình thực thi (theo sprint)

| Sprint | Việc | Ước lượng | Phụ thuộc |
|--------|------|-----------|-----------|
| **S1** | Spec DB (`summary`, `process_error`, `process_progress`) + thin upload + background extract (chưa tăng MB) | 1–2 ngày | — |
| **S2** | Batch/token chunk embed + poll UI + reprocess + nâng **50MB** + checklist Fly | 1–2 ngày | S1 |
| **S3** | Dense summary trong pipeline | 0.5–1 ngày | S1 |
| **S4** | Citations API + ChatWidget UI | 1–2 ngày | S2 (embed ổn) |
| **S5** | Test E2E PDF 10/30/50MB + regression quiz/RAG + cập nhật docs UPTIME/USER | 1 ngày | S2–S4 |

Tổng: khoảng **5–8 ngày** làm việc tập trung (1 người), không gồm OCR/podcast.

Thứ tự bắt buộc: **S1 → S2 → (S3 ∥ bắt đầu S4) → S5**.  
Không tăng 50MB trước khi async ổn (tránh timeout tệ hơn).

---

## 7. Kiểm thử & tiêu chí chấp nhận

### Functional

- [ ] PDF/DOCX/PPTX ≤ 50MB: upload → queued → done.
- [ ] File > 50MB: 400 rõ ràng cả FE và BE.
- [ ] Kill/retry: `reprocess` từ file đã lưu Storage thành công.
- [ ] Chat sau `done`: trả lời + citations.
- [ ] Summary hiển thị trên lecture detail.
- [ ] Quiz generate / publish không regress.

### Non-functional

- [ ] Upload 50MB: HTTP response < 10s (chỉ storage + queue).
- [ ] Process 50MB text PDF: hoàn tất hoặc fail có message (không treo vô hạn).
- [ ] Fly always-on; không mất job im lặng (log + status failed).

### Test artifacts

- Script smoke: upload fixture PDF 1MB + (nếu có) file lớn local không commit.
- Manual checklist trong `docs/` ngắn.

---

## 8. Rủi ro & giảm thiểu

| Rủi ro | Mức | Giảm thiểu |
|--------|-----|------------|
| BackgroundTasks chết khi scale-to-zero | Cao | Always-on; reprocess; log |
| Gemini rate limit khi batch embed | Trung bình | Batch nhỏ, retry exponential |
| PDF scan không có text | Trung bình | Báo “không trích được text”; Phase C OCR |
| Migration InsForge cột mới | Thấp | CLI migration có rollback note |
| Context LLM lệch citation | Trung bình | Prompt + chỉ citation từ retrieved chunks |

---

## 9. Tham chiếu file Open Notebook (đọc khi implement)

- `open-notebook/api/routers/sources.py` — upload + queue  
- `open-notebook/api/middleware.py` — max body  
- `open-notebook/open_notebook/utils/chunking.py` — chunk  
- `open-notebook/commands/embedding_commands.py` — batch embed  
- `open-notebook/open_notebook/utils/context_builder.py` — token budget  
- `open-notebook/open_notebook/graphs/ask.py` — RAG đa bước (tham khảo ý tưởng, không port nguyên)

File AI Class Room sẽ đụng chính:

- `backend/app/routers/lectures.py`
- `backend/app/services/document_service.py`
- `backend/app/services/embedding_service.py`
- `backend/app/services/rag_service.py`
- `backend/app/routers/chat.py`
- `frontend/components/lecture/UploadZone.tsx`
- `frontend/components/chat/ChatWidget.tsx`
- `frontend/app/dashboard/lectures/[id]/LectureDetailClient.tsx`

---

## 10. Định nghĩa xong hướng C

Hướng C được coi là **hoàn thành** khi:

1. Giáo viên upload PDF tới **50MB**, thấy tiến trình, bài chuyển **Sẵn sàng**.  
2. Chat RAG trả lời kèm **nguồn trích dẫn** và có **tóm tắt bài**.  
3. Không phá quiz / enroll / analytics hiện có.  
4. Tài liệu vận hành cập nhật giới hạn 50MB.

---

## 11. Bước tiếp theo (sau khi duyệt spec)

1. User duyệt spec này (chỉnh MB / bỏ cột progress nếu muốn đơn giản hơn).  
2. Viết implementation plan chi tiết theo sprint S1→S5 (checklist file-level).  
3. Implement S1 trước — không nhảy nâng 50MB sớm.
