# AI Class Room Desktop / Ứng dụng Desktop

**Tiếng Việt** · [English](#english)

Desktop là Electron shell dùng chung `@notebooklm/core`, `@notebooklm/server`
và `@notebooklm/ui` với web app. Adapter desktop dùng lưu trữ cục bộ và runtime
cục bộ thay vì coi Vercel/R2 là điều kiện bắt buộc.

## Chạy phát triển

Từ root repository:

```bash
bun install
bun --filter @notebooklm/desktop dev
```

Để chỉ chạy renderer trong trình duyệt:

```bash
bun --filter @notebooklm/desktop dev:browser
```

## Build và kiểm tra

```bash
bun --filter @notebooklm/desktop typecheck
bun --filter @notebooklm/desktop build
bun --filter @notebooklm/desktop build:electron
```

Kết quả đóng gói nằm trong `apps/desktop/release/` khi lệnh hoàn tất. Không có
installer hay mã ký được xem là phát hành chính thức trừ khi được tạo và kiểm
chứng trong môi trường phát hành.

## Dữ liệu và cấu hình

Desktop dùng `NOTEBOOKLM_DATA_DIR` để thay đổi vị trí dữ liệu. Giá trị
`memory:` phù hợp cho smoke test vì không lưu dữ liệu sau khi thoát.

Các biến desktop có trong `apps/desktop/.env.example`. Không đặt khoá AI vào
repository; cấu hình provider qua giao diện Settings khi có thể.

Docker chỉ là phụ thuộc tùy chọn cho SearxNG local. Nếu không có Docker hoặc
không muốn tự khởi động SearxNG, đặt `NOTEBOOKLM_SEARXNG_AUTOSTART=0` hoặc cấu
hình một search backend khác.

## English

Desktop is the Electron shell that shares `@notebooklm/core`,
`@notebooklm/server`, and `@notebooklm/ui` with the web application. Its adapter
uses local storage and local runtimes rather than requiring Vercel or R2.

Install dependencies from the repository root, then run
`bun --filter @notebooklm/desktop dev`. Use `dev:browser` for renderer-only
development; use `typecheck`, `build`, and `build:electron` for validation and
packaging. A build artifact is not an official release unless it has been
created and verified in the release environment.

Use `NOTEBOOKLM_DATA_DIR` to select a data location; `memory:` is useful for
non-persistent smoke tests. See `apps/desktop/.env.example` for configuration.
Docker is optional and only supports local SearxNG auto-start; disable it with
`NOTEBOOKLM_SEARXNG_AUTOSTART=0` or configure another search backend.
