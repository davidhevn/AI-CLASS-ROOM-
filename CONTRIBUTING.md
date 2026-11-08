# Đóng góp / Contributing

**Tiếng Việt** · [English](#english)

Cảm ơn bạn đã muốn cải thiện AI Class Room. Hãy ưu tiên thay đổi có phạm vi rõ,
không làm lộ secrets và có cách kiểm tra có thể lặp lại.

## Bắt đầu

```bash
git clone https://github.com/davidhevn/notebooklm-web.git
cd notebooklm-web
bun install
Copy-Item apps/web/.env.example apps/web/.env
```

Cấu hình PostgreSQL có `pgvector` và các biến bắt buộc trong `apps/web/.env`,
sau đó chạy:

```bash
bun --filter @notebooklm/web db:push
bun --filter @notebooklm/web dev
```

## Cấu trúc cần biết

- `apps/web`: Next.js app và adapter web.
- `apps/desktop`: Electron shell và adapter chạy cục bộ.
- `apps/video-renderer`: Worker/Queue/FFmpeg renderer tùy chọn.
- `packages/core`: domain logic, database schema, AI, ingest và storage.
- `packages/server`: Hono handlers và tRPC.
- `packages/ui`: React views và components dùng chung.

## Trước khi mở pull request

```bash
bun --filter '*' typecheck
bun --filter @notebooklm/web build
```

- Chạy `bunx biome check` trên các file đã sửa; không dùng kết quả lint toàn
  repository làm bằng chứng nếu repository đang có lỗi tồn đọng ngoài phạm vi.
- Không commit `.env`, API key, token OAuth, R2 credentials hoặc dữ liệu người
  dùng.
- Với thay đổi UI, mô tả thao tác kiểm thử và thêm ảnh khi điều đó giúp reviewer.
- Với schema hoặc API contract, mô tả migration, tương thích ngược và cách
  rollback.
- Với tính năng có thể tạo chi phí bên thứ ba, nêu rõ điều kiện kích hoạt và
  giới hạn sử dụng.

## Pull request

PR nên nêu: vấn đề cần giải quyết, thay đổi chính, cách kiểm thử, giới hạn còn
lại và ảnh hưởng tới cấu hình/deploy. Dùng commit message rõ ràng, ví dụ
`feat:`, `fix:`, `docs:` hoặc `refactor:`.

## English

Thank you for improving AI Class Room. Prefer focused changes, protect secrets,
and provide repeatable verification.

Clone the repository, install Bun dependencies, copy `apps/web/.env.example` to
`apps/web/.env`, configure PostgreSQL with `pgvector`, then run the commands in
the Vietnamese section. The workspace is organized into web, desktop, optional
video renderer, core, server, and UI packages.

Before opening a pull request, run workspace typechecking, the web production
build, and Biome on changed files. Never commit credentials or user data. PRs
should state the problem, the main change, verification steps, remaining limits,
and deployment/configuration impact. Describe schema/API compatibility and any
third-party cost trigger explicitly.

## License

By contributing, you agree that your contribution is released under the
[MIT License](LICENSE).
