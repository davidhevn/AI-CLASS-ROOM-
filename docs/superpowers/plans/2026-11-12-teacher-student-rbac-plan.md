# Teacher & Student RBAC + Dedicated Dashboards — Implementation Plan

**Spec:** [2026-11-12-teacher-student-rbac-design.md](file:///E:/Cac%20du%20an%20visual/notebooklmweb/notebooklm-web/docs/superpowers/specs/2026-11-12-teacher-student-rbac-design.md)  
**Target repo:** `E:\Cac du an visual\notebooklmweb\notebooklm-web`

---

## Phase 1: Database Schema & Migration (`packages/core/src/db`)
- **Files sửa / tạo:**
  - Sửa `packages/core/src/db/schema.ts`:
    - Thêm `role`, `createdByTeacherId`, `mustChangePassword` vào bảng `user`.
    - Thêm `joinCode`, `isEnrollmentOpen`, `allowStudentAiChat` vào bảng `notebooks`.
    - Thêm `isPublished` vào `sources` và `studioOutputs`.
    - Thêm `userId` vào `messages` (+ index `(notebookId, userId, createdAt)`).
    - Thêm `isPublished`, `maxAttempts`, `showAnswersAfterSubmit`, `dueAt` vào `exams`.
    - Tạo bảng `classEnrollments` với unique index `(notebookId, studentId)`.
  - Tạo `packages/core/src/db/migrate-rbac-classroom.ts` (idempotent `IF NOT EXISTS`):
    - Thêm các cột mới nếu chưa tồn tại.
    - Backfill toàn bộ `user` cũ `role = 'teacher'`.
    - Sinh `join_code` duy nhất (8 ký tự base32 dễ đọc) cho tất cả `notebooks` chưa có `join_code`.
    - Backfill `messages.user_id` theo `notebooks.user_id` nếu đang null.
  - Sửa `packages/server/src/handlers/admin/migrate.ts`: thêm `?step=rbac-classroom` (và đưa vào `all`).
- **Kiểm tra:** Chạy `pnpm --filter @notebooklm/core typecheck` và chạy migration an toàn lên DB.

---

## Phase 2: Auth, System AI Key (`SYSTEM_AI_KEY`) & RAG Compatibility (`packages/core`)
- **Files sửa / tạo:**
  - Sửa `packages/core/src/env.ts`:
    - Thêm `SYSTEM_AI_KEY`, `SYSTEM_AI_PROVIDER`, `SYSTEM_AI_CHAT_MODEL`, `SYSTEM_AI_BASE_URL`, `SYSTEM_EMBED_PROVIDER`, `SYSTEM_EMBED_MODEL`, `SYSTEM_EMBED_DIM`.
  - Sửa `packages/core/src/ai/factory.ts`:
    - Export `SystemAiNotConfiguredError` & `getSystemChatModel()` (dùng `buildChatModel` + cache riêng `system:chat:...`).
    - Export `getSystemEmbedHandle()` (nếu có cấu hình `SYSTEM_EMBED_*`).
  - Sửa `packages/core/src/agent/runtimes/ai-sdk/index.ts` & `packages/core/src/retrieve.ts`:
    - Cho phép truyền `useSystemAi?: boolean` trong context chạy `chat` / `rerank` / `expandQuery`.
    - Khi `useSystemAi === true`: `expandQuery` và `rerankChunks` dùng `getSystemChatModel()`. Với `embedQueryFor`, nếu model nhúng hệ thống trùng model với các chunk trong notebook (hoặc notebook dùng `local` embed) thì dùng vector search; ngược lại bỏ qua bước vector mismatch và giữ keyword/full-text search trên `source_chunks` của lớp.
  - Sửa `packages/core/src/auth.ts` & `apps/web/src/lib/auth.ts`:
    - Cấu hình `user.additionalFields` trong Better Auth cho `role`, `createdByTeacherId`, `mustChangePassword` (`input: false` để client không tự truyền `role` nâng quyền).
    - Cập nhật `user.create.after` hook: nếu user là `student`, set luôn `onboardedAt = new Date()` trong `userAiConfig` (hoặc không bắt onboarding).
- **Kiểm tra:** Unit test `getSystemChatModel()` + typecheck `@notebooklm/core`.

---

## Phase 3: Server RBAC Guards, Classroom Router & API Updates (`packages/server`)
- **Files sửa / tạo:**
  - Tạo `packages/server/src/lib/access.ts`:
    - `generateJoinCode()`, `assertTeacherOwnsNotebook()`, `assertClassAccess()`, `requireTeacher()`.
  - Sửa `packages/server/src/trpc/context.ts`:
    - Thêm `ctx.user.role` type, export `teacherProcedure` và `studentProcedure`.
  - Sửa `packages/server/src/trpc/schemas.ts`:
    - Thêm schemas cho classroom, enrollment, student account, gradebook, student-safe exam view.
  - Tạo `packages/server/src/trpc/routers/classroom.ts` & gắn vào `packages/server/src/trpc/router.ts`:
    - Teacher procedures:
      - `teacherDashboardStats`: tổng lớp, tổng sinh viên, đề thi, bài nộp gần đây.
      - `createStudentAccount` / `createStudentsBatch`: tạo tài khoản sinh viên (hash password chuẩn Better Auth + gán `role: "student"` + `createdByTeacherId` + tùy chọn ghi danh sẵn vào lớp).
      - `listMyStudents`: danh sách sinh viên do giáo viên tạo hoặc đang học các lớp của giáo viên.
      - `resetStudentPassword`: cấp lại mật khẩu tạm + set `mustChangePassword = true`.
      - `getClassSharing` / `regenerateJoinCode` / `toggleClassSettings` (`isEnrollmentOpen`, `allowStudentAiChat`).
      - `listClassMembers` / `enrollStudentById` / `removeClassMember`.
      - `classGradebook`: ma trận điểm của tất cả sinh viên × các đề thi trong lớp.
    - Student procedures:
      - `previewClassByCode`: xem tên lớp + tên giảng viên trước khi bấm tham gia.
      - `joinByCode`: tham gia lớp bằng `joinCode` (từ ô nhập hoặc link mời `/student/join?code=...`).
      - `leaveClass`: rời lớp.
      - `listEnrolledClasses`: danh sách lớp sinh viên đang học.
      - `studentDashboardSummary`: lớp đang học, đề thi cần làm, lịch sử điểm gần đây.
  - Sửa các routers hiện có:
    - `notebook.ts`: khóa `create/update/delete/list` theo `teacherProcedure`, `byId` kiểm tra `assertTeacherOwnsNotebook`.
    - `source.ts`: khóa `addLink/addFromUrl/addFromText/retry/delete` + thêm `setPublished` cho `teacherProcedure`; `list` dùng `assertClassAccess` (lọc `isPublished = true` cho student).
    - `studio.ts`: khóa `generate/updateSlideDeck/delete` + thêm `setPublished` cho `teacherProcedure`; `list/byId` dùng `assertClassAccess` (lọc `isPublished = true` & `status = 'ready'` cho student).
    - `message.ts`: dùng `assertClassAccess`, lọc `messages` theo `(notebookId, ctx.user.id)`.
    - `questionBank.ts`:
      - Khóa `list/stats/generate/review/update/remove/createExam/removeExam` + thêm `updateExamSettings` bằng `teacherProcedure`.
      - `listExams`: `assertClassAccess`; sinh viên chỉ nhận đề `isPublished = true` kèm số lần đã làm.
      - `examById`: `assertClassAccess`; với `student`, loại bỏ `answerIndex`, `modelAnswer`, `rubric`, `explanation`.
      - `submitExam`: `assertClassAccess`; kiểm tra `isPublished`, `dueAt`, `maxAttempts` đối với student; chọn `getSystemChatModel()` khi `role === "student"` để chấm câu ngắn.
      - `listAttempts`: giáo viên xem theo `notebookId` (kèm tên/email sinh viên); sinh viên chỉ xem bản ghi của `ctx.user.id` và chỉ trả đáp án đúng nếu `exam.showAnswersAfterSubmit === true`.
  - Sửa các Hono handlers:
    - `handlers/chat.ts`: dùng `assertClassAccess`, kiểm tra `allowStudentAiChat`, lưu `userId: session.user.id` vào `messages`, dùng `useSystemAi: session.user.role === "student"`.
    - `handlers/files.ts`: dùng `assertClassAccess` (và kiểm tra `isPublished = true` nếu là student).
    - `handlers/upload.ts`, `handlers/reembed.ts`, `handlers/deep-research.ts`, `handlers/studio/*`: chỉ cho phép `teacher` chủ sở hữu notebook.
- **Kiểm tra:** Viết bộ test RBAC trong `packages/server/src/trpc/routers/classroom.test.ts` & cập nhật `questionBank.test.ts`.

---

## Phase 4: Teacher Portal (`/teacher` & `/teacher/classes/[id]`)
- **Files tạo / sửa (`apps/web`, `packages/ui`):**
  - Routes Next.js:
    - `apps/web/src/app/teacher/page.tsx` & `apps/web/src/app/teacher/layout.tsx`
    - `apps/web/src/app/teacher/classes/[id]/page.tsx`
    - Cập nhật `apps/web/src/app/notebooks/page.tsx` & `apps/web/src/app/notebooks/[id]/page.tsx`: điều hướng theo `session.user.role` (`/teacher` vs `/student`).
  - Views trong `packages/ui/src/views/teacher/`:
    - `TeacherDashboardView.tsx`: KPIs giảng dạy, lưới lớp học với mã mời `joinCode` + nút Copy link mời `/student/join?code=...`, tab **Quản lý Sinh viên** (Modal tạo 1 sinh viên / nhập hàng loạt, gán lớp, đặt lại mật khẩu).
    - `TeacherClassView.tsx` (kế thừa & mở rộng `NotebookView`):
      - Modal **Chia sẻ & Mời lớp** thật (thay toast placeholder).
      - Tab **Sinh viên & Bảng điểm** (`ClassRosterAndGradebook.tsx`): xem danh sách thành viên, thêm/xóa sinh viên, xem ma trận điểm & chi tiết bài làm của từng sinh viên, xuất CSV.
      - Cập nhật `SourcesPanel.tsx`, `StudioPanel.tsx` (công tắc Công bố/Nháp) và `QuestionBankModal.tsx` (cài đặt xuất bản đề, số lần thi, hạn nộp).

---

## Phase 5: Student Portal (`/student`, `/student/join`, `/student/classes/[id]`) & Settings/Onboarding
- **Files tạo / sửa (`apps/web`, `packages/ui`):**
  - Routes Next.js:
    - `apps/web/src/app/student/page.tsx` & `apps/web/src/app/student/layout.tsx`
    - `apps/web/src/app/student/join/page.tsx`
    - `apps/web/src/app/student/classes/[id]/page.tsx`
  - Views trong `packages/ui/src/views/student/`:
    - `StudentDashboardView.tsx`: ô nhập `joinCode`, danh sách bài kiểm tra cần làm, thẻ lớp đang học, lịch sử điểm gần đây.
    - `StudentJoinView.tsx`: xử lý link mời `/student/join?code=...` (hiển thị preview lớp & giảng viên, nút xác nhận vào lớp).
    - `StudentClassView.tsx`: giao diện học tập tách biệt (Tài liệu lớp Read-only + Gia sư AI riêng tư + Thư viện Studio Slide/Video/Audio/Flashcards/Mind-map/Study Guide + Phòng thi `StudentExamRunner`).
  - Cập nhật Chrome, Onboarding & Settings:
    - `OnboardingView.tsx`: tự động redirect `/student` nếu `role === "student"`.
    - `NotebooksAppChrome.tsx`: hiển thị badge vai trò (`Giáo viên` / `Sinh viên`), link về `/teacher` hoặc `/student`.
    - `SettingsNav.tsx` & `/settings/*`: ẩn nhóm AI Providers/Models/Coding Agents/Web Search với `student`, chỉ giữ Hồ sơ & Giao diện; thêm form đổi mật khẩu khi `mustChangePassword === true`.

---

## Phase 6: Verification, Build & Smoke Testing
1. Chạy `pnpm typecheck`, `pnpm test`, `pnpm build` (và test riêng `@notebooklm/core`, `@notebooklm/server`, `apps/web`).
2. Kiểm tra `.env` (khai báo thử `SYSTEM_AI_PROVIDER`, `SYSTEM_AI_CHAT_MODEL`, `SYSTEM_AI_KEY`).
3. Chạy migration `?step=rbac-classroom` (hoặc script migration) và kiểm thử thực tế luồng 2 tài khoản:
   - Tài khoản Teacher cũ giữ nguyên dữ liệu cũ.
   - Teacher tạo tài khoản Student -> copy `joinCode` & link mời.
   - Student đăng nhập -> vào thẳng `/student` (không hỏi API key) -> nhập `joinCode` / bấm link -> chat AI RAG bằng `SYSTEM_AI_KEY` -> xem Slide/Video -> làm bài kiểm tra -> xem kết quả -> Teacher kiểm tra bảng điểm trên `/teacher/classes/[id]`.
