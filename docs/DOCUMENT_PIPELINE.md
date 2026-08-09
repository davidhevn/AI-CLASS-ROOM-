# Document pipeline (async upload → RAG)

## Flow

1. Teacher uploads PDF/DOCX/PPTX (`POST /api/lectures/{id}/upload`).
2. API stores the file in InsForge Storage, sets `embedding_status=queued`, returns quickly.
3. Background job `process_lecture_document`:
   - download → extract text → dense `summary` → chunk/embed → `done`
4. Frontend polls lecture detail until `done` or `failed`.
5. Retry: `POST /api/lectures/{id}/reprocess` (uses existing `document_path`).

## Limits

| Setting | Default | Where |
|---------|---------|--------|
| `MAX_UPLOAD_MB` | 50 | Backend Settings / env |
| `NEXT_PUBLIC_MAX_UPLOAD_MB` | 50 | Frontend (client check) |

Supported types: `.pdf`, `.docx`, `.pptx`. Scanned image-only PDFs fail with a clear OCR-not-supported message.

## Status fields on `lectures`

- `embedding_status`: `pending | queued | processing | done | failed`
- `process_progress`: 0–100
- `process_error`: last failure message
- `summary`: dense lecture summary for chat context

## Fly / compute checklist

- Keep API compute **always-on** so BackgroundTasks are not killed by scale-to-zero.
- Prefer **≥1024MB** memory so large PDFs fit in RAM during upload + pipeline.
- Storage uses InsForge **upload-strategy** (presigned S3 on Cloud), not only deprecated PUT proxy.
- Ensure request body limit ≥ 50MB on the platform proxy.
- After deploy: smoke-upload a small PDF, confirm status reaches `done`, then chat with expandable source excerpts.
- Optional: upload a local 30–45MB text PDF (do not commit binary fixtures).

## Manual re-embed

`POST /api/lectures/{id}/embed` still re-embeds from current `transcript` without re-extracting the file.
