# Teacher & Student RBAC, Dedicated Dashboards, and Classroom Sharing Design

**Ngày thiết kế:** 2026-11-12  
**Phạm vi:** `notebooklm-web` (`packages/core`, `packages/server`, `packages/ui`, `apps/web`)  
**Trạng thái:** Chờ duyệt triển khai

---

## 1. Bối cảnh & Mục tiêu

Hiện tại trong `notebooklm-web`, toàn bộ tài nguyên (`notebooks`, `sources`, `source_chunks`, `messages`, `studio_outputs`, `question_items`, `exams`, `exam_attempts`) đều gắn chặt 1-1 với `userId` chủ sở hữu (`packages/core/src/db/schema.ts`), và Better Auth (`packages/core/src/auth.ts`) chưa có cột `role`. Mọi endpoint tRPC (`packages/server/src/trpc/routers/*`) và Hono handler (`chat.ts`, `files.ts`, `upload.ts`) đều chỉ cho phép chủ sở hữu notebook truy cập; nút "Chia sẻ" ở `NotebookView.tsx` hiện là toast placeholder.

Mục tiêu của thiết kế này là chuyển đổi hệ thống sang mô hình **Lớp học nhiều người dùng có phân quyền rõ ràng (RBAC)**:
1. Phân tách 2 vai trò chính: **Giáo viên (`teacher`)** và **Sinh viên (`student`)** (cùng hỗ trợ `admin`).
2. Xây dựng **Dashboard & Workspace riêng biệt** cho từng vai trò:
   - **Teacher Portal (`/teacher`, `/teacher/classes/[id]`)**: Quản lý lớp, tạo tài khoản sinh viên, phát mã mời / link mời, quản lý tài liệu, Studio tạo học liệu & công bố, Ngân hàng câu hỏi Bloom & Bảng điểm lớp.
   - **Student Portal (`/student`, `/student/classes/[id]`, `/student/join`)**: Tham gia lớp qua `joinCode` hoặc link mời, xem tài liệu & học liệu công bố (Slide, Video lip-sync, Audio, Flashcards, Mind-map, Study Guide), hỏi đáp AI Tutor theo giáo trình lớp, làm bài kiểm tra & xem kết quả cá nhân.
3. Sinh viên sử dụng **AI Key hệ thống mặc định (`SYSTEM_AI_KEY`)** qua biến môi trường server cho Chat RAG và chấm bài tự luận, không phải trải qua onboarding cấu hình API key.
4. Di trú an toàn toàn bộ tài khoản và lớp học hiện có thành vai trò `teacher`.

---

## 2. Quyết định kiến trúc đã chốt

| Hạng mục | Quyết định | Ghi chú kỹ thuật |
| :--- | :--- | :--- |
| **Vai trò tài khoản cũ** | Mặc định tất cả user & notebook hiện có thuộc về `teacher` | Migration set `user.role = 'teacher'` cho các bản ghi đã tồn tại và tự sinh `join_code` cho mọi notebook cũ. |
| **Cách tạo tài khoản Sinh viên** | Giáo viên tạo tài khoản cho sinh viên từ Teacher Dashboard | Server dùng Better Auth server-side sign-up/hash mật khẩu (hoặc tạo batch từ danh sách), không làm mất session đăng nhập hiện tại của giáo viên. |
| **Cơ chế vào lớp** | Hỗ trợ cả nhập `joinCode` lẫn Link mời (`/student/join?code=XXXXXX`) | Mặc định auto-join khi lớp đang mở ghi danh (`is_enrollment_open = true`); giáo viên có thể tắt mở ghi danh hoặc xóa sinh viên khỏi lớp. |
| **Nguồn AI cho Sinh viên** | Dùng `SYSTEM_AI_KEY` trên server (`Method B`) | Thêm biến môi trường `SYSTEM_AI_KEY`, `SYSTEM_AI_PROVIDER`, `SYSTEM_AI_CHAT_MODEL`, `SYSTEM_AI_BASE_URL` (+ optional `SYSTEM_EMBED_*`) trong `packages/core/src/env.ts` và `packages/core/src/ai/factory.ts`. |
| **Tách luồng Chat RAG** | Mỗi sinh viên có lịch sử chat riêng trong lớp | Bổ sung `user_id` vào bảng `messages` để lọc theo `(notebookId, userId)`. |

---

## 3. Thiết kế Cơ sở dữ liệu (`packages/core/src/db/schema.ts`)

### 3.1. Bổ sung vào bảng hiện có

1. **`user`**
   - `role: text("role").notNull().default("teacher")` — giá trị hợp lệ: `"teacher" | "student" | "admin"`.
   - `createdByTeacherId: text("created_by_teacher_id")` — lưu `user.id` của giáo viên đã tạo tài khoản cho sinh viên (nullable cho tài khoản tự đăng ký/cũ).
   - `mustChangePassword: boolean("must_change_password").notNull().default(false)` — đánh dấu khi giáo viên cấp mật khẩu tạm.

2. **`notebooks`**
   - `joinCode: text("join_code").unique()` — mã 6–8 ký tự viết hoa dễ đọc (tránh `0/O`, `1/I/L`).
   - `isEnrollmentOpen: boolean("is_enrollment_open").notNull().default(true)` — giáo viên bật/tắt nhận sinh viên mới bằng mã/link.
   - `allowStudentAiChat: boolean("allow_student_ai_chat").notNull().default(true)` — bật/tắt quyền hỏi đáp AI cho sinh viên trong lớp.

3. **`sources` & `studioOutputs`**
   - `isPublished: boolean("is_published").notNull().default(true)` — mặc định `true` để tương thích lớp cũ; giáo viên có thể chuyển về `false` (Nháp) để ẩn tài liệu hoặc Slide/Video chưa duyệt khỏi giao diện sinh viên.

4. **`messages`**
   - `userId: text("user_id").references(() => user.id, { onDelete: "cascade" })` — phân tách lịch sử hội thoại AI của từng sinh viên trong cùng một lớp. Migration backfill các dòng cũ theo `notebooks.user_id`.

5. **`exams`**
   - `isPublished: boolean("is_published").notNull().default(true)` — chỉ đề đã xuất bản mới hiện với sinh viên.
   - `maxAttempts: integer("max_attempts")` — `null` = không giới hạn, số nguyên >= 1 = giới hạn số lần nộp bài.
   - `showAnswersAfterSubmit: boolean("show_answers_after_submit").notNull().default(true)` — kiểm soát sinh viên có được xem đáp án đúng sau khi nộp bài hay chỉ xem điểm/nhận xét.
   - `dueAt: timestamp("due_at")` — hạn nộp bài tùy chọn.

### 3.2. Bảng mới: `classEnrollments` (`class_enrollments`)

| Cột | Kiểu | Mô tả |
| :--- | :--- | :--- |
| `id` | `uuid` PK | Khóa chính tự sinh |
| `notebookId` | `uuid` FK -> `notebooks.id` CASCADE | Lớp học |
| `studentId` | `text` FK -> `user.id` CASCADE | Tài khoản sinh viên |
| `status` | `text` NOT NULL DEFAULT `'active'` | `'active' \| 'removed'` |
| `joinedVia` | `text` NOT NULL DEFAULT `'code'` | `'teacher_created' \| 'code' \| 'invite_link'` |
| `joinedAt` | `timestamp` NOT NULL DEFAULT `now()` | Thời điểm vào lớp |

Unique index trên `(notebookId, studentId)`.

---

## 4. Kiến trúc AI Hệ thống cho Sinh viên (`SYSTEM_AI_KEY`)

### 4.1. Biến môi trường mới (`packages/core/src/env.ts`)
- `SYSTEM_AI_PROVIDER`: ví dụ `"google" | "openai" | "openrouter" | "anthropic" | "openai_compatible"`
- `SYSTEM_AI_CHAT_MODEL`: ví dụ `"gemini-2.5-flash"` hoặc `"gpt-4o-mini"`
- `SYSTEM_AI_KEY`: API key dùng chung cho sinh viên khi chat & chấm bài tự luận
- `SYSTEM_AI_BASE_URL` (tùy chọn cho `openai_compatible` / custom proxy)
- `SYSTEM_EMBED_PROVIDER`, `SYSTEM_EMBED_MODEL`, `SYSTEM_EMBED_DIM` (tùy chọn nếu muốn hệ thống chạy vector search riêng cho sinh viên)

### 4.2. Factory & Runtime (`packages/core/src/ai/factory.ts`, `retrieve.ts`, `agent/`)
1. Thêm `getSystemChatModel()`: đọc trực tiếp từ `env`, không truy vấn `userProviderCredentials`, dùng cache nội bộ. Nếu thiếu `SYSTEM_AI_KEY` -> ném lỗi cấu hình hệ thống (`SYSTEM_AI_NOT_CONFIGURED`) hiển thị thông báo thân thiện cho sinh viên liên hệ giảng viên/quản trị viên, không đẩy sinh viên sang `/settings/providers`.
2. **RAG Retrieval cho Sinh viên (`retrieve.ts`)**:
   - Vector search trong `retrieveForQuery` lọc theo `embTable.model = embedded.model` (để vector cùng không gian).
   - Khi sinh viên chat trong lớp của giáo viên:
     - Nếu `SYSTEM_EMBED_*` khớp với model đã nhúng `sourceChunks` của lớp (hoặc lớp dùng `local` embed không cần key) -> nhúng câu hỏi bằng vector search + keyword search như bình thường.
     - Nếu lớp dùng model embedding khác với `SYSTEM_EMBED_*` hoặc chưa cấu hình `SYSTEM_EMBED_MODEL` -> sử dụng bước keyword/full-text retrieval trên `sourceChunks` (và query expansion bằng `getSystemChatModel()`) để vẫn trích xuất đúng đoạn văn trong giáo trình mà không gây lỗi lệch dimension (`vector` dim mismatch).
3. **Nộp bài thi tự luận (`questionBank.submitExam`)**:
   - Nếu `ctx.user.role === "student"` -> dùng `getSystemChatModel()`.
   - Nếu `ctx.user.role === "teacher"` (xem thử đề) -> ưu tiên `getChatModel(ctx.user.id)`, fallback `getSystemChatModel()` nếu cần.

---

## 5. Phân quyền Backend (tRPC & Hono Routes)

### 5.1. Auth & Onboarding
- **`packages/core/src/auth.ts`**: Khai báo `user.additionalFields.role` (read-only từ client tự nâng quyền; `input: false` cho role `teacher` trừ khi có flow đăng ký hợp lệ) để `session.user.role` luôn sẵn có ở mọi nơi.
- **Tạo tài khoản Sinh viên bởi Giáo viên**:
  - Endpoint `classroom.createStudentAccount` (và `classroom.createStudentsBatch`) chỉ dành cho `teacherProcedure`.
  - Tạo user với `role = "student"`, `createdByTeacherId = ctx.user.id`, hash mật khẩu bằng cơ chế password hasher của Better Auth (hoặc `auth.api.signUpEmail` không gắn cookie vào response của giáo viên), đồng thời tạo sẵn bản ghi `user_ai_config` có `onboardedAt = now()` để sinh viên không bị chặn bởi `aiConfiguredProcedure`/onboarding gate.
  - Nếu giáo viên truyền `notebookId`, tự động chèn luôn vào `classEnrollments`.

### 5.2. Guards & Middleware (`packages/server/src/trpc/context.ts`)
- `teacherProcedure`: yêu cầu `ctx.user.role === "teacher" || ctx.user.role === "admin"`, ngược lại ném `TRPCError({ code: "FORBIDDEN" })`.
- `studentProcedure`: yêu cầu `ctx.user.role === "student"`.
- Helpers kiểm tra quyền sở hữu/ghi danh:
  - `assertTeacherOwnsNotebook(adapter, notebookId, userId)`: kiểm tra `notebooks.userId === userId`.
  - `assertClassAccess(adapter, notebookId, userId, role)`:
    - Nếu chủ lớp (`notebooks.userId === userId`) -> trả về `{ notebook, access: "teacher" }`.
    - Nếu là sinh viên có bản ghi `classEnrollments.status === "active"` -> trả về `{ notebook, access: "student" }`.
    - Ngược lại -> ném `NOT_FOUND` / `FORBIDDEN`.

### 5.3. Quyền chi tiết trên từng Router & Handler

| Module | Quyền Giáo viên (`teacher`) | Quyền Sinh viên (`student`) |
| :--- | :--- | :--- |
| `notebook.*` | Tạo, sửa, xóa, list lớp mình dạy | **Chặn (`FORBIDDEN`)** — sinh viên lấy lớp qua `classroom.listEnrolledClasses` |
| `classroom.*` (mới) | `teacherDashboard`, `createStudentAccount`, `listMyStudents`, `resetStudentPassword`, `regenerateJoinCode`, `toggleEnrollment`, `classMembers`, `removeStudent`, `classGradebook` | `joinByCode`, `previewByCode`, `leaveClass`, `listEnrolledClasses`, `studentDashboard` |
| `source.*` & `/api/upload*` | `addLink`, `addFromUrl`, `addFromText`, upload file, `retry`, `delete`, bật/tắt `isPublished` | Chỉ gọi `source.list` & đọc/tải qua `/api/files/*` nếu đang ghi danh trong lớp và `isPublished = true` |
| `studio.*` & `/api/studio/*` | `generate`, `updateSlideDeck`, `delete`, bật/tắt `isPublished` | Chỉ gọi `studio.list` và `studio.byId` với các output có `isPublished = true` và `status = 'ready'` |
| `message.list` & `/api/chat` | Đọc & chat theo `(notebookId, ctx.user.id)` | Đọc & chat theo `(notebookId, ctx.user.id)` khi `allowStudentAiChat = true`, dùng `SYSTEM_AI_KEY` |
| `questionBank.*` | `generate`, `review`, `update`, `remove`, `stats`, `createExam`, `removeExam`, `toggleExamPublish`, xem tất cả `examAttempts` của lớp | Chỉ xem `listExams` (`isPublished = true`), gọi `examById` bản **đã che đáp án**, nộp bài qua `submitExam` (kiểm tra `maxAttempts`, `dueAt`), xem `listAttempts` của chính mình |

---

## 6. Kiến trúc Giao diện & Routing (`apps/web`, `packages/ui`)

### 6.1. Điều hướng theo Role
- Sau khi đăng nhập:
  - `/notebooks` & `/notebooks/[id]` giữ vai trò điều hướng tương thích ngược:
    - Nếu `role === "teacher"` (hoặc `"admin"`) -> render hoặc redirect sang `/teacher` & `/teacher/classes/[id]`.
    - Nếu `role === "student"` -> redirect sang `/student` & `/student/classes/[id]`.
- `/onboarding`: Nếu `role === "student"` -> redirect ngay về `/student`.

### 6.2. Cấu trúc màn hình Giáo viên (`/teacher/*`)
1. **`/teacher` — Teacher Dashboard**:
   - Thanh điều hướng trên: Logo, chuyển tab nhanh **Lớp học của tôi** | **Quản lý Sinh viên**, Settings, Theme, Đăng xuất.
   - Hàng KPI: Số lớp đang dạy, Tổng sinh viên ghi danh, Số đề kiểm tra đang mở, Tổng lượt nộp bài.
   - Danh sách lớp học dạng thẻ/bảng: hiển thị `joinCode` (nút Copy mã & Copy Link mời 1 chạm), sĩ số, số tài liệu, nút mở lớp / xóa lớp, nút `+ Tạo lớp mới`.
   - Ngăn/Tab **Quản lý Sinh viên**: Bảng sinh viên giáo viên đã tạo hoặc đang học, nút **+ Tạo tài khoản sinh viên** (Họ tên, Email, Mật khẩu, gán sẵn lớp), **Nhập hàng loạt (dán danh sách/CSV)**, đặt lại mật khẩu tạm.
2. **`/teacher/classes/[id]` — Teacher Class Workspace**:
   - Tái sử dụng Studio 3 cột của `NotebookView.tsx` nhưng nâng cấp:
     - Nút **Chia sẻ & Mời lớp** mở Modal hiển thị `joinCode`, Link mời (`/student/join?code=...`), công tắc cho phép tự ghi danh (`isEnrollmentOpen`), công tắc cho phép sinh viên chat AI (`allowStudentAiChat`).
     - Tab chuyển ngay trên header lớp: **Không gian soạn giảng (Studio)** | **Sinh viên & Bảng điểm**.
     - Trên mỗi item của `SourcesPanel` và `StudioPanel`: badge + công tắc **Công bố / Ẩn với sinh viên**.
     - Trong `QuestionBankModal`: thêm tùy chọn `Xuất bản đề`, `Số lần làm tối đa`, `Hiện đáp án sau nộp`, `Hạn nộp`.

### 6.3. Cấu trúc màn hình Sinh viên (`/student/*`)
1. **`/student` — Student Dashboard**:
   - Banner nổi bật: **Tham gia lớp học mới** (ô nhập `joinCode` + nút Vào lớp).
   - **Bài kiểm tra cần làm**: Danh sách đề thi mới / chưa hoàn thành từ các lớp đã tham gia + nút `Làm bài ngay`.
   - **Lớp học của tôi**: Các thẻ lớp (Tên lớp, Tên giảng viên, số tài liệu, số bài giảng Studio, tiến độ).
   - **Kết quả học tập gần đây**: Bảng điểm các bài đã nộp.
2. **`/student/join?code=...`**:
   - Nếu chưa đăng nhập -> chuyển tới `/auth/sign-in?next=/student/join?code=...`.
   - Nếu đã đăng nhập -> hiện thông tin lớp (Tên lớp, Tên giảng viên) và nút **Tham gia lớp học** (gọi `classroom.joinByCode`), sau đó dẫn thẳng vào `/student/classes/[id]`.
3. **`/student/classes/[id]` — Student Learning Workspace**:
   - Header gọn gàng: Quay lại `/student`, Tên lớp + Tên giảng viên, Badge vai trò `Sinh viên`, Menu tài khoản (Hồ sơ & Giao diện).
   - Bố cục học tập 3 khu vực / tab rõ ràng (không chứa công cụ soạn giảng hay API key settings):
     - **Tài liệu & Gia sư AI**: Cột trái xem & tải tài liệu đã công bố (tick chọn nguồn để hỏi AI); Khu vực chính là khung chat Gia sư AI riêng của sinh viên đó.
     - **Học liệu Studio**: Bộ sưu tập Slide bài giảng, Video bài giảng lip-sync, Audio Overview, Flashcards, Mind-map, Study Guide, Briefing Doc, FAQ, Timeline (chế độ xem/học tương tác).
     - **Bài kiểm tra**: Danh sách bài thi -> Phòng thi đếm ngược (`StudentExamRunner`) -> Nộp bài -> Màn hình kết quả & giải thích AI chi tiết.

---

## 7. Tiêu chí nghiệm thu
- Giáo viên tạo được tài khoản sinh viên mới trên Dashboard; sinh viên đăng nhập vào thẳng `/student` mà không bị hỏi API key.
- Sinh viên dùng `joinCode` hoặc Link mời vào đúng lớp của giáo viên, thấy các tài liệu/học liệu có `isPublished = true`, không thấy học liệu ở trạng thái Nháp.
- Hai sinh viên cùng chat AI trong một lớp có lịch sử tin nhắn tách biệt, chạy bằng `SYSTEM_AI_KEY`.
- Sinh viên gọi các tRPC/HTTP API quản trị (xóa lớp, thêm nguồn, tạo câu hỏi, tạo đề, xem điểm sinh viên khác, lấy đáp án trước khi nộp) đều bị server từ chối (`403 FORBIDDEN` / che đáp án).
- Giáo viên xem được danh sách sinh viên, bảng điểm chi tiết từng bài nộp trong lớp, và toàn bộ lớp/tài khoản cũ trước migration vẫn hoạt động bình thường với vai trò `teacher`.
