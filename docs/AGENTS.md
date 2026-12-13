# AGENTS.md — novelforge-server

Hướng dẫn cho AI coding agent (Claude Code, Codex, Cursor, Copilot…) khi làm việc trong repo này. Đọc hết file này trước khi sửa code.

## Dự án

novelforge-server là backend của nền tảng quản lý và dịch truyện Trung → Việt:

- **API** (Express): quản lý truyện, chương, bản dịch, glossary, người dùng, trang đọc.
- **Worker** (BullMQ): crawl truyện từ website nguồn, dịch bằng AI, kiểm tra chương mới theo lịch, xuất EPUB/PDF/TXT.

Frontend nằm ở repo riêng `novelforge-web` (Next.js). Không tạo code frontend trong repo này.

Tài liệu chi tiết trong `docs/`. Đọc file liên quan trước khi làm:

| File | Đọc khi |
| --- | --- |
| `docs/SPEC.md` | Làm một chức năng (mã F-xx-yy, tiêu chí chấp nhận) |
| `docs/API.md` | Thêm/sửa endpoint, định dạng request/response/lỗi |
| `docs/DATABASE.md` | Đụng đến schema, query, trạng thái chương |
| `docs/TECH_STACK.md` | Chọn thư viện, biến môi trường |
| `docs/SYSTEM_DESIGN.md` | Cần bức tranh tổng thể |

## Lệnh

```bash
yarn install
docker compose up -d            # PostgreSQL + Redis
cp .env.example .env.development
yarn prisma migrate dev         # tạo/cập nhật DB
yarn prisma db seed             # admin + thể loại + nguồn
yarn dev                        # API (nodemon index.js)
yarn worker:dev                 # worker (nodemon worker.js)
yarn lint                       # ESLint
yarn test                       # unit test
yarn test path/to/file.test.js  # chạy một file test
```

Sau khi sửa code, luôn chạy `yarn lint` và `yarn test` (ít nhất các test liên quan) trước khi báo xong.

## Cấu trúc thư mục

```
configs/        env (Zod), prisma client, redis, r2, danh sách AI provider
controllers/    nhận request → gọi service → trả response
routes/         khai báo endpoint /api/v1/*, routes/index.js gắn mọi router
middlewares/    authenticate, authorize, validate, rateLimit, errorHandler
requests/       Zod schema cho body/query
services/       nghiệp vụ, dùng chung cho controller và worker
integrations/
  ai/           provider: openai, gemini, claude, ollama, vietphrase + index.js
  sources/      adapter crawl từng website + registry.js + fetchers/
  storage/      Cloudflare R2
queues/         kết nối Redis, tên queue, hàm thêm job
workers/        crawl.worker, translate.worker, export.worker, chapter-checker.worker
prompts/        prompt dịch, prompt trích thuật ngữ
templates/      HTML cho PDF/EPUB, email
prisma/         schema.prisma, migrations, seed.js
utils/          chunker, text-cleaner, hash, logger, pagination
tests/          test, fixtures/ chứa HTML mẫu của site nguồn
app.js          tạo Express app
index.js        entry tiến trình api
worker.js       entry tiến trình worker
```

## Quy tắc bắt buộc

### Kiến trúc

1. **Luồng request:** `routes` → `middlewares` (`authenticate`, `authorize`, `validate`) → `controllers` → `services` → Prisma. Không bỏ qua tầng nào.
2. **Service không biết HTTP:** không nhận `req`, `res`, không gọi `res.json`. Nhận tham số thuần, trả dữ liệu hoặc ném `AppError`. Worker gọi lại đúng các service này.
3. **Controller không gọi Prisma** và không chứa nghiệp vụ. Chỉ lấy input đã validate, gọi service, trả `{ data }`.
4. **Việc chạy lâu** (crawl, dịch nhiều chương, xuất file) phải đi qua queue: controller gọi hàm trong `queues/`, trả `202` kèm `jobId`. Không chạy đồng bộ trong request.
5. **Playwright** chỉ được import trong `integrations/sources/fetchers/browser.fetcher.js`. Tiến trình api không được nạp Playwright.
6. **AI provider** chỉ được gọi qua `integrations/ai/index.js`, không import SDK OpenAI/Gemini/Anthropic trực tiếp ở service.

### Đặt tên

- File theo nghiệp vụ, thống nhất qua các tầng: `translation.routes.js`, `translation.controller.js`, `translation.service.js`, `translation.request.js`, `translate.worker.js`.
- Adapter crawl: `integrations/sources/<site-key>.adapter.js`, `<site-key>` trùng `Source.adapterKey` trong DB.
- Tên queue (hằng số trong `queues/names.js`): `crawl-novel`, `crawl-chapter`, `translate-chapter`, `check-new-chapters`, `export-file`, `notify`.
- `jobId` phải cố định để tránh trùng: `translate:{chapterId}:{version}`, `crawl-chapter:{novelId}:{number}`, `export:{exportId}`.

### API

- Base `/api/v1`. Thành công: `{ data }` hoặc `{ data, meta }`. Lỗi: `{ error: { code, message, details } }` qua `errorHandler`.
- Mọi endpoint có body/query phải có schema Zod trong `requests/` và dùng middleware `validate`.
- Mọi endpoint `/admin/*` phải có `authenticate` + `authorize(...)`. Quyền theo truyện (Translator chỉ sửa truyện được gán) kiểm tra trong service bằng `NovelAssignee`.
- Thêm hoặc đổi endpoint → cập nhật `docs/API.md` trong cùng thay đổi.

### Database

- Đổi schema → tạo migration bằng `yarn prisma migrate dev --name <ten-ngan>`. Không sửa file migration đã có.
- Không xóa cột/bảng khi chưa được yêu cầu rõ ràng.
- Bản dịch mới luôn tạo `Translation` phiên bản mới; không ghi đè phiên bản cũ. Chỉ một bản `isCurrent = true` mỗi chương (cập nhật trong transaction).
- Đổi trạng thái chương phải theo sơ đồ trong `docs/DATABASE.md`.
- Đổi schema → cập nhật `docs/DATABASE.md`.

### Crawl

- Tôn trọng `Source.rateLimitMs` (rate limiter của BullMQ theo group = sourceId). Không gửi request song song tới cùng một site.
- Mỗi adapter mới phải có fixture HTML trong `tests/fixtures/<site-key>/` và test cho `getNovelInfo`, `getChapterList`, `getChapterContent`. Test không được gọi mạng thật.
- Chuẩn hóa encoding sang UTF-8 (iconv-lite) và chạy `utils/text-cleaner.js` trước khi lưu.
- So `hash` nội dung trước khi ghi; trùng thì bỏ qua.

### Dịch

- Luồng: chunk (1.500–3.000 ký tự, cắt ở ranh giới đoạn) → lọc glossary theo chunk → thay tên riêng bằng placeholder `⟦Tn⟧` → gọi provider → trả placeholder về tên Việt → ghép → lưu.
- Prompt đặt trong `prompts/`, không viết chuỗi prompt dài trong service.
- Lỗi 429 hoặc hết hạn mức → chuyển sang provider kế tiếp trong `AI_FALLBACK_PROVIDERS`.
- Ghi token đã dùng vào `AiUsage` sau mỗi lần gọi.

### Code style

- JavaScript (CommonJS hoặc ESM theo `package.json` hiện có; không trộn). Không thêm TypeScript khi chưa được yêu cầu.
- `async/await`, không dùng callback lồng nhau.
- Log bằng `utils/logger.js` (pino), không dùng `console.log` trong code chính.
- Lỗi nghiệp vụ ném `new AppError(code, message, httpStatus)`, không trả chuỗi lỗi tự do.
- Không thêm thư viện mới khi thư viện trong `docs/TECH_STACK.md` đã làm được. Cần thêm thì nêu lý do trong mô tả thay đổi.

## Bảo mật

- Không commit `.env`, `.env.development` hay bất kỳ key thật nào. Biến mới → thêm vào `.env.example` (giá trị rỗng) và `configs/env.js` (schema Zod).
- Không log mật khẩu, token, API key, nội dung cookie.
- Không đưa nội dung truyện crawl được vào repo (kể cả fixture lớn): fixture chỉ là đoạn HTML rút gọn đủ để test selector.
- Không tắt kiểm tra quyền "tạm thời" để test.

## Test

- Unit test service: mock Prisma và integrations; đặt tại `tests/services/<ten>.service.test.js`.
- Test API: Supertest, đặt tại `tests/routes/`.
- Test adapter crawl: đọc fixture HTML, không gọi mạng.
- Sửa bug → thêm test tái hiện bug trước.

## Commit và PR

- Conventional Commits, kèm mã chức năng trong `docs/SPEC.md` khi có: `feat(F-TR-03): dịch lại một đoạn`, `fix(F-CR-05): bỏ qua chương trùng hash`.
- Mỗi PR một mục đích. Mô tả gồm: làm gì, vì sao, cách test, tài liệu nào đã cập nhật.
- Không tự push, merge hay tạo PR khi chưa được yêu cầu.

## Khi không chắc

- Yêu cầu mâu thuẫn với `docs/` → hỏi lại, không tự chọn.
- Thay đổi ảnh hưởng nhiều module, đổi schema, hoặc xóa dữ liệu → trình bày kế hoạch ngắn và chờ xác nhận trước khi làm.