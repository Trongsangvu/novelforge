# novelforge — System Design

Tài liệu thiết kế hệ thống quản lý & dịch truyện · cập nhật 13/12/2026

## Tổng quan

Hệ thống là một nền tảng web giúp nhóm dịch lấy truyện tiếng Trung từ nhiều nguồn, dịch sang tiếng Việt bằng AI kết hợp biên tập thủ công, rồi xuất bản cho độc giả đọc online hoặc tải về dạng EPUB/PDF/TXT.

**Mục tiêu**

- Giảm thời gian từ lúc nguồn ra chương mới đến lúc có bản dịch tiếng Việt, nhờ crawl và dịch tự động chạy nền.
- Giữ tên nhân vật, địa danh, chiêu thức nhất quán qua hàng trăm chương bằng glossary (từ điển tên riêng) cho từng truyện.
- Cho phép nhiều người cùng làm: dịch giả, biên tập viên, admin, mỗi người một quyền hạn.
- Dễ thêm nguồn truyện mới và nhà cung cấp AI mới mà không sửa lõi hệ thống.

**Người dùng**

| Vai trò | Việc chính |
| --- | --- |
| Admin | Quản lý người dùng, nguồn crawl, cấu hình AI provider, xem log job |
| Biên tập viên (Editor) | Duyệt và sửa bản dịch, quản lý glossary, xuất bản chương |
| Dịch giả (Translator) | Chạy dịch AI, chỉnh sửa bản dịch trong editor, gửi duyệt |
| Độc giả (Reader) | Đọc truyện, bookmark, lịch sử đọc, tải file |

**Phạm vi phiên bản đầu (MVP)**: 1–2 nguồn crawl, dịch Trung → Việt, editor song ngữ, trang đọc, phân quyền 4 vai trò. Bình luận, thanh toán và app mobile để sau.

## Chức năng chi tiết

Hệ thống chia thành 6 module; mỗi module có route frontend, nhóm API và (nếu cần) worker riêng.

**1. Quản lý truyện**

- CRUD truyện: tên gốc (Trung), tên dịch, tác giả, thể loại, tag, ảnh bìa (lưu R2), mô tả, trạng thái (đang ra / hoàn thành / tạm ngưng).
- Quản lý chương: danh sách, sắp xếp, nội dung gốc và bản dịch, trạng thái từng chương.
- Liên kết nguồn: một truyện có thể gắn nhiều nguồn crawl (nguồn chính và nguồn dự phòng).
- Gán người phụ trách: dịch giả và biên tập viên cho từng truyện.
- Tìm kiếm, lọc theo thể loại, trạng thái, người phụ trách.

**2. Crawl dữ liệu**

- Nhập URL truyện → hệ thống tự nhận diện nguồn, lấy metadata và danh sách chương.
- Crawl hàng loạt hoặc theo khoảng chương (ví dụ chương 1–200).
- Tự động kiểm tra chương mới theo lịch cho các truyện đang theo dõi.
- Làm sạch nội dung: bỏ quảng cáo, watermark, ký tự rác; chuẩn hóa xuống dòng.
- Lịch sử crawl, log lỗi, nút chạy lại.

**3. Dịch truyện**

- Dịch AI theo chương hoặc hàng loạt, chọn provider (OpenAI, Gemini, Claude, hoặc dịch vụ miễn phí).
- Glossary theo truyện: tên nhân vật, địa danh, môn phái, chiêu thức; tự chèn vào prompt.
- Editor song ngữ (TipTap): văn bản gốc bên trái, bản dịch bên phải, đồng bộ theo đoạn.
- Dịch lại từng đoạn, bôi đen để thêm vào glossary, lưu phiên bản bản dịch.
- Quy trình: Bản thô AI → Đang biên tập → Chờ duyệt → Đã xuất bản.

**4. Đọc truyện online**

- Trang chủ: truyện mới cập nhật, nổi bật, theo thể loại.
- Trang truyện, mục lục, trang đọc chương (cỡ chữ, font, nền sáng/tối, chuyển chương nhanh).
- Bookmark, lịch sử đọc, tiếp tục đọc từ vị trí cũ.
- SEO: Next.js render phía server, sitemap, metadata từng chương.

**5. Người dùng & phân quyền**

- Đăng ký, đăng nhập, quên mật khẩu.
- 4 vai trò: Admin, Editor, Translator, Reader (chi tiết ở phần Auth & phân quyền).

**6. Xuất file & tự động hóa**

- Xuất EPUB / PDF / TXT theo truyện hoặc khoảng chương; file lưu R2, tải qua link có hạn.
- Pipeline tự động: phát hiện chương mới → crawl → dịch AI → báo người phụ trách biên tập.
- Thông báo trong app khi job xong hoặc lỗi.

## Kiến trúc hệ thống & tech stack

Hệ thống gồm 3 tiến trình (web, API, worker) dùng chung PostgreSQL và Redis; mọi việc chạy lâu được đẩy sang worker qua hàng đợi để API luôn phản hồi nhanh.

```mermaid
flowchart TB
    CF["Cloudflare · DNS, CDN, SSL"]
    WEB["Next.js<br/>Trang đọc SSR · Dashboard"]
    API["Express API<br/>Auth JWT · Zod · Prisma"]
    R2["Cloudflare R2<br/>Ảnh bìa · file xuất"]
    PG[("PostgreSQL<br/>Dữ liệu chính")]
    REDIS[("Redis + BullMQ<br/>Queue · retry · lịch chạy")]
    subgraph WORKERS["Workers (tiến trình riêng)"]
        W1["Crawler Worker · Playwright, Cheerio, Axios"]
        W2["Translation Worker · provider abstraction"]
        W3["Scheduled Chapter Checker"]
        W4["Export Worker · EPUB, PDF, TXT"]
    end
    SRC["Website nguồn (Trung)"]
    AI["AI providers<br/>OpenAI · Gemini · Claude · free"]

    CF --> WEB
    CF --> R2
    WEB -- REST --> API
    API -- đọc / ghi --> PG
    API -- tạo job --> REDIS
    REDIS -- lấy job --> WORKERS
    WORKERS -- ghi kết quả --> PG
    WORKERS --> SRC
    WORKERS --> AI
    WORKERS -- upload file --> R2
```

Người dùng đi qua Cloudflare tới Next.js, Next.js gọi Express API; API chỉ ghi dữ liệu và tạo job, còn worker lấy job từ Redis để crawl, dịch, kiểm tra chương mới và xuất file.

| Lớp | Công nghệ |
| --- | --- |
| Frontend | Next.js (App Router), Tailwind CSS, shadcn/ui, Redux Toolkit + RTK Query, React Hook Form + Zod, TipTap |
| Backend | Node.js, Express, Prisma ORM, Zod, JWT (access + refresh) |
| Database | PostgreSQL |
| Crawler | Playwright, Cheerio, Axios, iconv-lite; Adapter Pattern cho nhiều nguồn |
| Background | Redis + BullMQ: Crawler Worker, Translation Worker, Scheduled Chapter Checker, Export Worker |
| AI | OpenAI, Gemini, Claude API + dịch vụ miễn phí, qua provider abstraction |
| Hạ tầng | Cloudflare R2 (ảnh, file), Cloudflare DNS/CDN, Docker Compose |

## Thiết kế database

PostgreSQL với 12 bảng chính, quản lý bằng Prisma. Nội dung gốc và bản dịch tách bảng riêng để một chương có thể có nhiều phiên bản dịch.

| Bảng | Vai trò | Trường quan trọng |
| --- | --- | --- |
| User | Tài khoản | email, passwordHash, role, status |
| Novel | Truyện | originalTitle, title, slug, author, coverUrl, status, description |
| Genre / NovelGenre | Thể loại (n–n) | name, slug |
| Source | Nguồn crawl (website) | name, baseUrl, adapterKey, enabled, rateLimitMs |
| NovelSource | Truyện gắn với nguồn | novelId, sourceId, sourceUrl, isPrimary, lastCheckedAt |
| Chapter | Chương | novelId, number, originalTitle, title, status, publishedAt |
| ChapterContent | Nội dung gốc | chapterId, rawHtml, cleanText, hash |
| Translation | Bản dịch (nhiều phiên bản) | chapterId, version, content (JSON TipTap), provider, model, translatorId, status |
| GlossaryTerm | Từ điển tên riêng | novelId, source (中文), target, hanViet, category, note |
| Job | Log job nền | type, status, payload, attempts, error, startedAt, finishedAt |
| ReadingProgress / Bookmark | Đọc truyện | userId, novelId, chapterId, position |
| ExportFile | File đã xuất | novelId, format, fromChapter, toChapter, r2Key, status |

**Schema Prisma rút gọn (các bảng lõi)**

```prisma
enum Role { ADMIN EDITOR TRANSLATOR READER }
enum ChapterStatus { RAW TRANSLATING MACHINE_TRANSLATED EDITING REVIEW PUBLISHED }

model Novel {
  id            String   @id @default(cuid())
  originalTitle String
  title         String
  slug          String   @unique
  author        String?
  coverUrl      String?
  status        String   @default("ONGOING")
  chapters      Chapter[]
  sources       NovelSource[]
  glossary      GlossaryTerm[]
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model Chapter {
  id           String        @id @default(cuid())
  novelId      String
  number       Int
  title        String?
  status       ChapterStatus @default(RAW)
  content      ChapterContent?
  translations Translation[]
  publishedAt  DateTime?
  novel        Novel         @relation(fields: [novelId], references: [id], onDelete: Cascade)
  @@unique([novelId, number])
  @@index([novelId, status])
}

model Translation {
  id           String   @id @default(cuid())
  chapterId    String
  version      Int
  content      Json
  provider     String
  model        String?
  translatorId String?
  isCurrent    Boolean  @default(false)
  createdAt    DateTime @default(now())
  chapter      Chapter  @relation(fields: [chapterId], references: [id], onDelete: Cascade)
  @@unique([chapterId, version])
}

model GlossaryTerm {
  id       String  @id @default(cuid())
  novelId  String
  source   String
  target   String
  hanViet  String?
  category String  // CHARACTER | PLACE | SECT | SKILL | ITEM | OTHER
  novel    Novel   @relation(fields: [novelId], references: [id], onDelete: Cascade)
  @@unique([novelId, source])
}
```

- `ChapterContent.hash` dùng để phát hiện nguồn sửa nội dung chương và tránh dịch lại khi không đổi.
- Lưu bản dịch dạng JSON TipTap để giữ định dạng; có thêm cột text thuần nếu cần tìm kiếm toàn văn.

## Crawler

Mỗi website nguồn là một adapter cài đặt cùng một interface; thêm nguồn mới chỉ cần viết một file adapter và đăng ký vào registry.

```ts
export interface SourceAdapter {
  key: string;                       // "site-a", "site-b"
  canHandle(url: string): boolean;   // nhận diện URL thuộc nguồn nào
  fetchMode: "http" | "browser";      // Axios+Cheerio hay Playwright
  getNovelInfo(url: string): Promise<NovelInfo>;
  getChapterList(url: string): Promise<ChapterRef[]>;
  getChapterContent(ref: ChapterRef): Promise<RawChapter>;
}

const registry = new Map<string, SourceAdapter>();
export const resolveAdapter = (url: string) =>
  [...registry.values()].find(a => a.canHandle(url));
```

**Chọn công cụ theo loại trang**

| Loại trang | Công cụ | Ghi chú |
| --- | --- | --- |
| HTML tĩnh | Axios + Cheerio | Nhanh, nhẹ, dùng mặc định |
| Nội dung render bằng JavaScript, có chống bot đơn giản | Playwright (Chromium headless) | Chậm và tốn RAM hơn; dùng chung một browser, mở nhiều context |
| Có API JSON nội bộ | Axios gọi thẳng API | Ổn định nhất nếu tìm được |

**Quy tắc vận hành**

- Giới hạn tốc độ theo từng nguồn (`rateLimitMs`, ví dụ 1–3 giây/request) bằng BullMQ rate limiter; tôn trọng robots.txt.
- Chuẩn hóa encoding: một số site Trung dùng GBK/GB2312 → dùng `iconv-lite` chuyển sang UTF-8.
- Bước làm sạch: bỏ thẻ script/quảng cáo, dòng watermark theo regex của từng adapter, gom khoảng trắng, tách đoạn.
- So sánh `hash` nội dung để không ghi đè khi chương không đổi.
- Mỗi adapter có bộ test với HTML mẫu lưu sẵn, phát hiện sớm khi site đổi giao diện.

**Cấu trúc thư mục**

```
novelforge-server/integrations/sources/
  base.adapter.js
  site-a.adapter.js
  site-b.adapter.js
  registry.js
  fetchers/http.fetcher.js      # Axios + retry + user-agent
  fetchers/browser.fetcher.js   # Playwright pool
novelforge-server/services/crawl.service.js   # điều phối adapter, lưu DB
novelforge-server/workers/crawl.worker.js
novelforge-server/utils/text-cleaner.js
```

## Dịch truyện Trung → Việt

Mọi nhà cung cấp dịch đều đi qua một lớp `TranslationProvider` chung; worker chọn provider theo cấu hình truyện, tự chuyển sang provider dự phòng khi gặp lỗi hoặc hết hạn mức.

```ts
export interface TranslationProvider {
  key: "openai" | "gemini" | "claude" | "groq" | "openrouter" | "ollama" | "vietphrase";
  maxInputTokens: number;
  translate(input: {
    text: string;               // một đoạn (chunk) của chương
    glossary: GlossaryTerm[];   // chỉ các thuật ngữ xuất hiện trong chunk
    previousContext?: string;   // 1–2 câu cuối của chunk trước
    style?: string;             // "tiên hiệp", "đô thị", "ngôn tình"...
  }): Promise<{ text: string; usage?: { inTokens: number; outTokens: number } }>;
}
```

**Quy trình dịch một chương**

1. Tách chương thành chunk khoảng 1.500–3.000 ký tự Trung, cắt ở ranh giới đoạn.
2. Lọc glossary: chỉ lấy thuật ngữ thực sự xuất hiện trong chunk để prompt ngắn.
3. Thay tên riêng bằng placeholder (ví dụ `⟦T12⟧`) trước khi gửi, rồi thay lại tên Việt sau khi nhận; cách này giữ tên nhất quán với cả dịch vụ không hiểu glossary.
4. Gọi provider, có retry với backoff; lỗi hết hạn mức (429) → chuyển provider dự phòng.
5. Ghép chunk, chuyển sang JSON TipTap, lưu thành `Translation` phiên bản mới, chương sang trạng thái `MACHINE_TRANSLATED`.
6. Gợi ý thuật ngữ mới: nhờ LLM liệt kê tên riêng chưa có trong glossary để biên tập viên duyệt.

**Prompt mẫu (rút gọn)**

```
Bạn là dịch giả truyện mạng Trung Quốc sang tiếng Việt, thể loại {style}.
- Giữ nguyên các placeholder dạng ⟦Tn⟧.
- Văn phong tự nhiên, xưng hô phù hợp quan hệ nhân vật; dùng từ Hán Việt vừa phải.
- Chỉ trả về bản dịch, không giải thích.
Thuật ngữ: {glossary}
Ngữ cảnh trước: {previousContext}
Văn bản: {text}
```

**Dịch vụ miễn phí có thể dùng**

Bảng dưới viết theo hiểu biết tới giữa năm 2026, chưa kiểm tra lại trên web; hạn mức miễn phí thay đổi thường xuyên nên cần xem trang giá của từng dịch vụ trước khi dùng.

| Dịch vụ | Kiểu miễn phí (gần đúng) | Chất lượng Trung → Việt | Lưu ý |
| --- | --- | --- | --- |
| Google Gemini API (AI Studio) | Free tier giới hạn số request/phút và /ngày cho các model Flash | Tốt | Lựa chọn miễn phí đáng thử nhất; dữ liệu ở free tier có thể được dùng để cải thiện sản phẩm |
| Ollama tự host + Qwen (Qwen2.5 / Qwen3) | Miễn phí hoàn toàn, chỉ tốn phần cứng | Khá–tốt (Qwen rất mạnh tiếng Trung) | Cần GPU khoảng 8–24 GB VRAM cho model 7B–32B; không giới hạn request |
| OpenRouter (các model gắn nhãn `:free`) | Một số model miễn phí, giới hạn request/ngày | Khá–tốt (DeepSeek, Qwen) | Danh sách model miễn phí thay đổi; tương thích API OpenAI |
| Groq | Free tier giới hạn token/phút | Khá | Rất nhanh; chọn model đa ngôn ngữ |
| Cloudflare Workers AI | Hạn mức miễn phí theo ngày | Trung bình–khá | Hợp nếu đã dùng Cloudflare |
| Microsoft Translator | Khoảng 2 triệu ký tự/tháng miễn phí | Trung bình | Dịch máy truyền thống, không hiểu glossary → dùng placeholder |
| VietPhrase / convert offline | Miễn phí, chạy cục bộ | Thô (kiểu convert) | Dùng bộ từ điển Hán Việt + VietPhrase; hữu ích làm bản nháp và gợi ý cột `hanViet` cho glossary |

**Đề xuất kết hợp**: dùng Gemini free tier hoặc Ollama + Qwen làm provider chính cho bản thô, VietPhrase để gợi ý Hán Việt, và chỉ gọi Claude/GPT trả phí cho truyện quan trọng hoặc để dịch lại đoạn khó.

## Background jobs (Redis + BullMQ)

Mọi việc chậy lâu (crawl, dịch, xuất file) đều vào hàng đợi; API chỉ tạo job và trả về `jobId`, frontend theo dõi tiến độ qua polling RTK Query hoặc SSE.

| Queue | Worker | Concurrency gợi ý | Retry | Ghi chú |
| --- | --- | --- | --- | --- |
| `crawl-novel` | Crawler Worker | 2 | 3 lần, backoff mũ từ 30s | Lấy metadata + danh sách chương, sinh job `crawl-chapter` |
| `crawl-chapter` | Crawler Worker | 3–5 | 5 lần | Rate limit theo nguồn (group key = sourceId) |
| `translate-chapter` | Translation Worker | 2–4 | 3 lần, 429 → đổi provider | Giới hạn theo hạn mức của provider |
| `check-new-chapters` | Scheduled Chapter Checker | 1 | 2 lần | Job lặp (repeatable), ví dụ mỗi 30–60 phút |
| `export-file` | Export Worker | 1–2 | 2 lần | Tạo EPUB/PDF/TXT, upload R2 |
| `notify` | Notification Worker | 5 | 3 lần | Thông báo trong app / email |

**Pipeline tự động**: `check-new-chapters` phát hiện chương mới → `crawl-chapter` → nếu truyện bật auto-translate thì `translate-chapter` → `notify` người phụ trách. Dùng BullMQ Flow (parent/child) để biết khi nào cả đợt crawl xong.

**Nguyên tắc**

- Job idempotent: `jobId` = `translate:{chapterId}:{version}` để không tạo trùng khi bấm nhiều lần.
- Worker chạy tiến trình riêng với API (`apps/worker`), scale độc lập; Playwright chỉ cài trong image worker.
- Ghi trạng thái vào bảng `Job` để admin xem lịch sử; thêm Bull Board làm dashboard quản trị hàng đợi.
- Job thất bại hết số lần retry giữ lại trong failed set, có nút chạy lại trên giao diện.

## API (Express, REST)

Tiền tố `/api/v1`; mọi body và query được kiểm tra bằng Zod schema trong thư mục `requests/`. Phân trang kiểu cursor cho danh sách chương.

| Nhóm | Endpoint chính | Quyền |
| --- | --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` | Công khai / đã đăng nhập |
| Truyện (public) | `GET /novels`, `GET /novels/:slug`, `GET /novels/:slug/chapters`, `GET /novels/:slug/chapters/:number` | Công khai (chỉ chương đã xuất bản) |
| Quản lý truyện | `POST /admin/novels`, `PATCH /admin/novels/:id`, `DELETE /admin/novels/:id`, `PUT /admin/novels/:id/assignees` | Editor, Admin |
| Chương | `GET /admin/chapters/:id`, `PATCH /admin/chapters/:id`, `POST /admin/chapters/:id/status` | Translator (truyện được gán), Editor |
| Bản dịch | `GET /admin/chapters/:id/translations`, `POST /admin/chapters/:id/translations` (lưu phiên bản), `POST /admin/chapters/:id/translate` (tạo job AI), `POST /admin/translate/segment` (dịch lại 1 đoạn) | Translator, Editor |
| Glossary | `GET/POST /admin/novels/:id/glossary`, `PATCH/DELETE /admin/glossary/:termId`, `POST /admin/novels/:id/glossary/import` | Translator, Editor |
| Crawl | `POST /admin/crawl/preview` (xem thử URL), `POST /admin/crawl` (tạo job), `GET /admin/sources`, `PATCH /admin/sources/:id` | Editor, Admin |
| Job | `GET /admin/jobs`, `GET /admin/jobs/:id`, `POST /admin/jobs/:id/retry`, `GET /admin/jobs/:id/stream` (SSE) | Translator trở lên |
| Độc giả | `GET/POST/DELETE /me/bookmarks`, `PUT /me/progress`, `GET /me/history` | Reader trở lên |
| Xuất file | `POST /exports`, `GET /exports/:id` (trả link R2 có hạn) | Reader trở lên |
| Người dùng | `GET /admin/users`, `PATCH /admin/users/:id/role` | Admin |

**Luồng một request**: `routes/novel.routes.js` → middlewares (`authenticate`, `authorize(...roles)`, `validate(requests/novel.request.js)`) → `controllers/novel.controller.js` → `services/novel.service.js` → Prisma. Một error handler chung trả về `{ error: { code, message, details } }`.

## Frontend (Next.js)

Next.js App Router với hai khu vực: trang đọc công khai render phía server (tốt cho SEO) và khu quản trị `/dashboard` render phía client, lấy dữ liệu qua RTK Query.

```
novelforge-web/src/
  app/
    (reader)/                 # SSR/ISR, SEO
      page.tsx                # trang chủ
      truyen/[slug]/page.tsx
      truyen/[slug]/[chuong]/page.tsx
      tai-khoan/              # bookmark, lịch sử
    (auth)/login, register
    dashboard/                # client, cần đăng nhập
      novels/, novels/[id]/
      chapters/[id]/edit/     # Translation Editor
      glossary/, crawl/, jobs/, users/, exports/
  components/ui/              # shadcn/ui
  features/                   # theo module: novels, chapters, glossary...
    novels/novelApi.ts        # RTK Query endpoints
  store/                      # Redux store, authSlice, editorSlice
  lib/                        # axios/fetch base, utils
```

**Màn hình chính**

| Màn hình | Thành phần |
| --- | --- |
| Danh sách truyện (dashboard) | Bảng shadcn DataTable: lọc, tìm, tiến độ dịch (x/y chương) |
| Chi tiết truyện | Tab: Thông tin · Chương · Glossary · Nguồn · Xuất file; chọn nhiều chương để dịch hàng loạt |
| Translation Editor | Hai cột: gốc (chỉ đọc) – TipTap (sửa); highlight thuật ngữ glossary; menu bôi đen "Thêm vào glossary", "Dịch lại đoạn"; autosave; xem và so sánh phiên bản |
| Crawl | Form dán URL → xem trước metadata → chọn khoảng chương → tạo job |
| Jobs | Danh sách job, thanh tiến độ, log lỗi, nút chạy lại |
| Trang đọc | Thanh cài đặt cỡ chữ/font/nền, chuyển chương, lưu vị trí đọc |

**Quản lý state và form**

- RTK Query cho mọi dữ liệu server, dùng tag (`Novel`, `Chapter`, `Glossary`, `Job`) để tự làm mới cache sau khi sửa.
- Redux slice chỉ cho state giao diện: phiên đăng nhập, cài đặt trang đọc, trạng thái editor.
- React Hook Form + Zod resolver; schema phía web viết theo cùng quy tắc với `requests/` của server (hai repo tách nhau nên chép schema hoặc sinh từ OpenAPI).
- Trang đọc công khai fetch trực tiếp trong Server Component (không qua Redux), cache bằng ISR và revalidate khi xuất bản chương.

## Auth & phân quyền

Dùng JWT hai lớp: access token ngắn hạn (15 phút) và refresh token dài hạn (7–30 ngày) lưu trong cookie `httpOnly`, `Secure`, `SameSite=Lax`; refresh token được hash và lưu DB để thu hồi khi đăng xuất.

- Mật khẩu hash bằng argon2 (hoặc bcrypt).
- Refresh token xoay vòng (rotation): mỗi lần refresh cấp token mới và vô hiệu token cũ.
- Next.js middleware chặn `/dashboard/*` khi chưa đăng nhập; backend luôn kiểm tra lại quyền, không tin frontend.
- Rate limit đăng nhập (ví dụ 5 lần/phút/IP) bằng Redis.

**Ma trận quyền**

| Hành động | Reader | Translator | Editor | Admin |
| --- | --- | --- | --- | --- |
| Đọc chương đã xuất bản, bookmark, xuất file | ✓ | ✓ | ✓ | ✓ |
| Dịch AI, sửa bản dịch, sửa glossary |  | ✓ (truyện được gán) | ✓ | ✓ |
| Duyệt và xuất bản chương |  |  | ✓ | ✓ |
| Tạo/sửa/xóa truyện, crawl, gán người |  |  | ✓ | ✓ |
| Quản lý nguồn crawl, API key AI, người dùng |  |  |  | ✓ |

Quyền theo truyện (Translator chỉ sửa truyện được gán) kiểm tra trong service qua bảng `NovelAssignee(novelId, userId, role)`.

## Lưu trữ, xuất file, triển khai

Dự án gồm 2 repo public: novelforge-server (Express API + worker) và novelforge-web (Next.js). Server chia theo tầng (layer-based), cùng kiểu với các dự án Express hiện có: configs, controllers, routes, services… Có thêm `queues/`, `workers/` và `worker.js` cho phần chạy nền. PM2 chạy 2 tiến trình `api` và `worker`; PostgreSQL và Redis chạy qua Docker Compose.

```
novelforge-server/
  configs/          # env, prisma client, redis, r2, danh sách AI provider
  controllers/      # novel, chapter, translation, glossary, crawl, export, auth, user, reader, job
  routes/           # khai báo endpoint /api/v1/*, index.js gắn mọi router
  middlewares/      # authenticate, authorize, validate, rateLimit, errorHandler
  requests/         # Zod schema cho body/query của từng endpoint
  services/         # nghiệp vụ, dùng chung cho controller và worker
  integrations/
    ai/             # openai, gemini, claude, ollama, vietphrase + index (provider abstraction)
    sources/        # adapter crawl cho từng website nguồn + registry + fetchers
    storage/        # Cloudflare R2 (S3 client)
  queues/           # kết nối Redis, tên queue, hàm thêm job
  workers/          # crawl.worker, translate.worker, export.worker, chapter-checker.worker
  prompts/          # prompt dịch, prompt trích xuất thuật ngữ
  templates/        # template HTML cho EPUB/PDF, email
  prisma/           # schema.prisma, migrations, seed
  utils/            # chunker, text-cleaner, hash, logger
  docs/             # SYSTEM_DESIGN.md, tài liệu API
  app.js            # tạo Express app, gắn middleware + routes
  index.js          # entry tiến trình api
  worker.js         # entry tiến trình worker
  ecosystem.config.cjs  # PM2: api + worker
  compose.yaml      # postgres, redis
  deploy.sh
  prisma.config.js
  eslint.config.js
  .env.example

novelforge-web/     # Next.js (App Router), xem phần Frontend
```

**Quy tắc giữ cấu trúc sạch**

- Đặt tên file theo nghiệp vụ, thống nhất qua các tầng: `translation.routes.js`, `translation.controller.js`, `translation.service.js`, `translation.request.js`, `translate.worker.js`.
- Service chỉ nhận dữ liệu thuần, không dùng `req`/`res`; controller (HTTP) và worker (job) cùng gọi một service.
- Controller không gọi Prisma trực tiếp; mọi truy vấn đi qua service.
- Playwright chỉ được import trong `integrations/sources/fetchers/browser.fetcher.js`, nên tiến trình `api` không phải nạp Chromium.

**Lưu trữ (Cloudflare R2)**

- `covers/{novelId}.webp`: ảnh bìa, chuyển sang WebP bằng `sharp`, phục vụ công khai qua CDN.
- `exports/{novelId}/{exportId}.{epub|pdf|txt}`: file xuất, tải qua presigned URL hết hạn sau 1–24 giờ.
- R2 tương thích API S3 → dùng `@aws-sdk/client-s3`.

**Xuất file**

| Định dạng | Thư viện gợi ý | Ghi chú |
| --- | --- | --- |
| EPUB | `epub-gen-memory` | Mục lục theo chương, ảnh bìa |
| PDF | Playwright `page.pdf()` từ template HTML | Đã có sẵn Playwright trong worker; nhúng font có dấu tiếng Việt |
| TXT | Ghi chuỗi thẳng | Nhanh nhất |

**Triển khai**

- `docker-compose`: web, api, worker, postgres, redis; Cloudflare đứng trước làm DNS, CDN, SSL.
- Biến môi trường: `DATABASE_URL`, `REDIS_URL`, `JWT_*`, `R2_*`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`; kiểm tra khi khởi động bằng Zod.
- Backup PostgreSQL hằng ngày (`pg_dump` → R2).
- CI (GitHub Actions): lint, typecheck, test, `prisma migrate deploy`, build image.
- Giám sát: Sentry cho lỗi, Bull Board cho hàng đợi, log JSON bằng pino.
- Khi lượng đọc tăng: tách web lên Vercel hoặc Cloudflare, giữ api/worker trên VPS, dùng Postgres managed.

## Lộ trình phát triển & rủi ro

Chia 5 giai đoạn; mỗi giai đoạn kết thúc bằng một phiên bản chạy được. Thời lượng là ước tính cho một người làm bán thời gian.

1. **Nền tảng (1–2 tuần)**: monorepo, Docker, Prisma schema, auth JWT, layout dashboard với shadcn/ui, CRUD truyện và chương.
2. **Crawl (1–2 tuần)**: interface adapter, 1–2 adapter đầu tiên, BullMQ + worker, màn hình Crawl và Jobs.
3. **Dịch (2–3 tuần)**: provider abstraction (Gemini free + 1 provider trả phí), glossary, chunk + placeholder, Translation Editor TipTap, phiên bản bản dịch.
4. **Đọc & xuất bản (1–2 tuần)**: trang đọc SSR, bookmark, lịch sử, quy trình duyệt, phân quyền theo truyện.
5. **Tự động hóa & hoàn thiện (1–2 tuần)**: kiểm tra chương mới theo lịch, pipeline tự dịch, xuất EPUB/PDF/TXT, thông báo, giám sát và backup.

**Rủi ro và cách xử lý**

| Rủi ro | Ảnh hưởng | Cách xử lý |
| --- | --- | --- |
| Bản quyền: truyện gốc thuộc tác giả/nền tảng Trung Quốc; crawl và đăng bản dịch công khai có thể vi phạm bản quyền và điều khoản của site nguồn | Bị yêu cầu gỡ, khóa tên miền, rủi ro pháp lý | Ưu tiên truyện đã xin phép hoặc có bản quyền dịch; có quy trình gỡ khi nhận khiếu nại; cân nhắc chỉ dùng nội bộ nếu chưa có quyền |
| Site nguồn đổi giao diện hoặc chặn bot | Crawl lỗi hàng loạt | Test adapter với HTML mẫu, cảnh báo khi tỷ lệ lỗi tăng, nguồn dự phòng, crawl chậm |
| Free tier AI thay đổi hoặc hết hạn mức | Dịch bị dừng | Provider dự phòng tự động, giới hạn số chương/ngày, theo dõi token đã dùng |
| Chi phí API trả phí tăng nhanh | Vượt ngân sách | Ghi `usage` mỗi lần gọi, đặt hạn mức theo truyện/tháng |
| Chất lượng dịch không đều giữa các chunk | Tên riêng, xưng hô lệch | Glossary + placeholder, ngữ cảnh chunk trước, bước biên tập bắt buộc trước khi xuất bản |

Mình không phải luật sư; nếu định công khai hoặc kiếm tiền từ bản dịch, nên hỏi ý kiến chuyên môn về bản quyền.