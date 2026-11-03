# P1 — Ngân hàng câu hỏi theo Bloom, chống trùng, sinh đề 15 phút

Thuộc đề tài "Nghiên cứu xây dựng hệ thống AI Class Room" (F2 trong thuyết minh).
Tiêu chí nghiệm thu liên quan: độ chính xác sinh câu hỏi ≥ 85% theo phân loại Bloom.

## Phạm vi

Có trong P1:
- Ngân hàng câu hỏi theo từng notebook, gồm hai loại: `mcq` (4 lựa chọn) và `short` (trả lời ngắn, có đáp án mẫu và rubric).
- Mỗi câu gắn mức Bloom (`remember | understand | apply | analyze | evaluate | create`), độ khó (`easy | medium | hard`) và chunk nguồn được trích.
- Sinh câu hỏi theo mẻ (tối đa 8 câu mỗi lần gọi LLM) để nằm trong giới hạn 60 giây của Vercel.
- Chống trùng bằng embedding: câu có cosine ≥ 0,90 với câu đã có trong notebook (hoặc với câu khác trong cùng mẻ) sẽ bị loại.
- Giáo viên duyệt từng câu: `approved | edited | rejected`, kèm mức Bloom do giáo viên xác nhận.
- Thống kê: tỷ lệ đạt = (approved + edited) / số câu đã duyệt; tỷ lệ Bloom đúng = số câu có Bloom xác nhận trùng với Bloom AI gán / số câu đã duyệt (không tính câu bị loại). Có xuất CSV.
- Sinh đề: chọn từ các câu đã duyệt theo ma trận Bloom, không gọi LLM, không lặp câu trong cùng đề, ưu tiên câu ít được dùng. Mặc định 15 phút.
- Làm đề có đồng hồ đếm ngược. Câu trắc nghiệm được chấm ngay; câu ngắn chỉ hiện đáp án mẫu (phần chấm câu ngắn để sang P2).

Không có trong P1: chấm câu ngắn bằng LLM, lưu lần làm bài, lớp học/vai trò, xuất Moodle.

## Dữ liệu

`question_items`: id, notebook_id (FK, cascade), user_id, type, question, options jsonb, answer_index, model_answer, rubric, bloom_level, difficulty, explanation, source_chunk_id (nullable), source_excerpt, embedding jsonb (number[] — số chiều thay đổi theo model embedding của người dùng nên không dùng cột vector), review_status (default `pending`), reviewed_bloom, review_note, used_count, created_at, updated_at.

`exams`: id, notebook_id (FK, cascade), user_id, title, duration_minutes, matrix jsonb, question_ids jsonb (string[]), created_at.

Tạo bảng bằng SQL idempotent trong `packages/core/src/db/migrate-question-bank.ts`, có thể chạy qua `/api/admin/migrate?step=question-bank`.

## Thành phần

- `packages/core/src/question-bank.ts`: các hàm thuần (hằng số Bloom, prompt, parse JSON, cosine, chống trùng, chọn câu theo ma trận). Có unit test bằng `bun test`.
- `packages/server/src/trpc/routers/questionBank.ts`: list, stats, generate, review, update, remove, createExam, listExams, examById, removeExam.
- `packages/ui/src/components/notebook/QuestionBankModal.tsx`: 4 tab Sinh câu hỏi / Duyệt / Thống kê / Đề thi; mở từ thẻ mới trong StudioPanel.

## Luồng sinh câu hỏi

1. Lấy các chunk của notebook, ưu tiên chunk ít được trích nhất, chọn ngẫu nhiên tối đa 8 chunk.
2. Prompt yêu cầu trả JSON array; mỗi câu có `chunk` (chỉ số chunk được trích), `bloom`, `difficulty`.
3. Parse JSON chịu lỗi (bỏ code fence, cắt từ `[` đến `]`), validate từng phần tử, bỏ phần tử sai.
4. Tạo embedding cho câu hỏi, chống trùng, rồi insert.
5. Nếu lỗi embedding thì vẫn lưu câu (embedding null) và chỉ chống trùng theo văn bản chuẩn hóa.

## Xử lý lỗi

- Chưa cấu hình AI → `PRECONDITION_FAILED` kèm thông báo tiếng Việt.
- Notebook không có chunk → `BAD_REQUEST` "Hãy thêm nguồn trước".
- Không đủ câu đã duyệt cho ma trận → `BAD_REQUEST` cho biết thiếu bao nhiêu câu ở mức Bloom nào.

## Kiểm thử

- Unit test: parse JSON, cosine, chống trùng, chọn câu theo ma trận (thiếu câu, không lặp, ưu tiên used_count thấp).
- Typecheck các package.
- Kiểm thử thật trên production với notebook `bbd03a08-…` bằng FPT `Google:Gemini-3.5-Flash` và `Vietnamese_Embedding`.
