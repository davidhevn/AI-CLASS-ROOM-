# Studio Slide Deck Design

## Mục tiêu / Goal

Thêm một Studio artifact mới, **Slide bài giảng / Lecture slides**, để giảng
viên tạo một bộ PowerPoint `.pptx` có thể chỉnh sửa từ nội dung của notebook.
Luồng ưu tiên chất lượng: AI lập đề cương trước, giảng viên duyệt và chỉnh sửa,
rồi hệ thống mới tạo PowerPoint.

Add a new Studio artifact, **Lecture slides**, that generates an editable
PowerPoint `.pptx` from a notebook. The quality-first flow is: generate an
outline, let the lecturer review and edit it, then generate the deck.

## Phạm vi bản đầu / First-release scope

- Studio có thẻ `Slide bài giảng` bên cạnh các artifact hiện có.
- Người dùng chọn 6, 10 hoặc 14 slide và có thể nêu trọng tâm tùy chọn.
- AI sinh outline có cấu trúc: tiêu đề bộ slide, mục tiêu học tập, tiêu đề từng
  slide, 3–5 ý chính, ghi chú giảng viên và loại bố cục.
- Giao diện outline cho phép sửa văn bản, thêm/xoá slide và đổi thứ tự trước
  khi xuất.
- Server dựng file `.pptx` native 16:9; toàn bộ văn bản và shape còn chỉnh sửa
  được trong Microsoft PowerPoint.
- Deck đã tạo được lưu như Studio artifact và có thể tải lại bất cứ lúc nào.
- Chỉ sử dụng notebook research artifact làm nguồn nội dung; khi không đủ
  nguồn, UI chặn tạo và dẫn người dùng bổ sung tài liệu.
- Hiển thị trạng thái tạo, lỗi có thể hiểu và thao tác thử lại.

The first release deliberately excludes AI-generated imagery, pixel-level
drag-and-drop editing, collaborative editing, PDF export, and multiple visual
themes. These can be layered onto the structured-deck contract later.

## Trải nghiệm / User experience

1. Lecturer opens Studio and selects `Slide bài giảng`.
2. A compact modal asks for slide count and an optional teaching focus.
3. The backend reuses the notebook research pipeline and asks the configured
   provider for a strictly structured deck outline.
4. The outline editor presents slide cards in order. The lecturer edits text,
   inserts/removes a card, or changes order.
5. Selecting `Tạo PowerPoint` validates the outline and creates an export job.
6. Studio displays the saved artifact with a small deck preview, status and a
   `Tải PowerPoint (.pptx)` action.

Vietnamese remains the default UI language. Labels and prompts must use the
existing locale bridge so English and future locales do not introduce new
hard-coded UI text.

## Kiến trúc / Architecture

### Shared contract

Add a `slide-deck` Studio kind and a versioned structured payload in core:

- deck title and learning objectives;
- `slides[]` with stable client-side IDs, title, bullets, speaker notes and a
  constrained layout (`title`, `content`, `two-column`, `summary`);
- requested locale and a source/research fingerprint;
- export asset metadata once a PPTX exists.

The outline contract is validated with Zod at every boundary. Model output is
repaired or rejected rather than being rendered as arbitrary HTML or code.

### Generation and persistence

The existing Studio router remains the entry point for outline generation and
artifact listing. A dedicated server handler generates the `.pptx` from a
validated outline using a server-side PowerPoint library. It follows the
existing asynchronous artifact/status pattern, so a long export cannot block a
browser request.

The new export uses private application storage and an authorized asset route.
The route delivers `Content-Disposition: attachment` for `.pptx`; it never
exposes a long-lived public storage URL.

### Professional default template

The template is a single cohesive 16:9 academic-modern theme:

- restrained navy/indigo base with coral emphasis consistent with AI Class
  Room;
- a title slide, section/title layout, readable content layout, two-column
  comparison layout, and closing summary layout;
- type scale and spacing that preserve Vietnamese diacritics;
- only native PowerPoint text, lines and shapes in v1, so faculty can edit all
  elements after download.

No external image generation, stock-image licensing, or third-party deck API
is required in v1.

## Validation and failures

- Notebook with no ready source/research artifact: show the established
  source-readiness action; do not call the model.
- Provider/model error: preserve the editable outline, show the reason in the
  current locale, and offer retry.
- Invalid model payload: retry the structured-generation repair path; if still
  invalid, do not create a deck artifact.
- Export error: preserve the outline, mark only the export attempt as failed,
  and allow another export.
- Unsupported/oversized outline: enforce safe maximum slide count and bullet
  lengths before generation.

## Testing and acceptance criteria

1. Typecheck and production build pass.
2. Unit tests cover outline validation, locale-aware prompt construction and
   deck layout mapping.
3. An integration test covers outline creation, edit/reorder serialization and
   queued export state transitions.
4. A generated PPTX opens in Microsoft PowerPoint and contains editable title,
   bullets and shapes.
5. Vietnamese diacritics render correctly in title, body and speaker notes.
6. The download endpoint rejects unauthenticated/cross-notebook access.
7. Smoke tests cover VI and EN UI, a notebook with sources, and the
   source-not-ready state.

## Follow-up opportunities

Once the v1 contract is stable: add selectable themes, diagrams/charts from
validated data, image placement with licensing controls, PDF export, and reuse
the same outline as the input for Video Lecture.
