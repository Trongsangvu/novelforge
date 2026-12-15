# novelforge — Tech Stack

Hai repo: `novelforge-server` (Express API + worker) và `novelforge-web` (Next.js). Ngôn ngữ chính: JavaScript (Node.js); có thể chuyển sang TypeScript sau mà không đổi kiến trúc.

## Tổng quan

```mermaid
flowchart LR
    U["Người dùng"] --> CF["Cloudflare<br/>DNS · CDN · SSL"]
    CF --> WEB["novelforge-web<br/>Next.js"]
    WEB -- REST --> API["novelforge-server · api<br/>Express"]
    API --> PG[("PostgreSQL")]
    API -- tạo job --> RD[("Redis + BullMQ")]
    RD --> WK["novelforge-server · worker"]
    WK --> PG
    WK --> SRC["Website nguồn"]
    WK --> AI["AI providers"]
    WK --> R2["Cloudflare R2"]
    CF --> R2
```

## Frontend — novelforge-web

| Thành phần | Công nghệ | Dùng để |
| --- | --- | --- |
| Framework | Next.js (App Router) | SSR/ISR cho trang đọc (SEO), CSR cho dashboard |
| UI | Tailwind CSS + shadcn/ui | Style và component (Button, Dialog, DataTable, Tabs…) |
| State server | Redux Toolkit + RTK Query | Gọi API, cache, tự làm mới theo tag |
| State giao diện | Redux slice | Phiên đăng nhập, cài đặt trang đọc, trạng thái editor |
| Form | React Hook Form + Zod | Form và validate |
| Editor | TipTap | Translation Editor song ngữ, lưu JSON |
| Icon | Lucide | Icon SVG nét |
| Font | Be Vietnam Pro, Noto Serif | Giao diện và nội dung chương (đủ dấu tiếng Việt) |

## Backend — novelforge-server

| Thành phần | Công nghệ | Dùng để |
| --- | --- | --- |
| Runtime | Node.js LTS | |
| HTTP | Express | REST API `/api/v1` |
| ORM | Prisma | Schema, migration, truy vấn PostgreSQL |
| Validate | Zod | Body/query (`requests/`), biến môi trường (`configs/env.js`) |
| Auth | JWT (access 15 phút + refresh 7–30 ngày trong cookie httpOnly) | Đăng nhập, phân quyền |
| Hash mật khẩu | argon2 | |
| Log | pino | Log JSON |
| Rate limit | express-rate-limit + Redis store | Chống spam đăng nhập, API công khai |

## Crawler

| Thành phần | Công nghệ | Dùng để |
| --- | --- | --- |
| HTTP | Axios | Tải trang HTML tĩnh, gọi API nội bộ của site |
| Parse | Cheerio | Đọc HTML, lấy tiêu đề, danh sách chương, nội dung |
| Trình duyệt | Playwright (Chromium headless) | Trang render bằng JavaScript |
| Encoding | iconv-lite | Chuyển GBK/GB2312 sang UTF-8 |
| Mở rộng nguồn | Adapter Pattern | Mỗi website một adapter, đăng ký trong `registry.js` |

## Chạy nền

| Thành phần | Công nghệ | Dùng để |
| --- | --- | --- |
| Hàng đợi | Redis + BullMQ | Queue, retry, rate limit, job lặp |
| Worker | `worker.js` (tiến trình riêng) | Crawler Worker, Translation Worker, Export Worker, Scheduled Chapter Checker |
| Theo dõi | Bull Board | Dashboard hàng đợi cho admin |

## AI dịch

| Provider | Vai trò |
| --- | --- |
| Google Gemini API | Provider chính (có free tier) |
| Claude API | Chất lượng cao, truyện quan trọng, dịch lại đoạn khó |
| OpenAI API | Dự phòng |
| Ollama + Qwen (tự host) | Miễn phí hoàn toàn nếu có GPU |
| VietPhrase (offline) | Gợi ý Hán Việt cho glossary, bản convert thô |

Tất cả đi qua một interface chung trong `integrations/ai/` (provider abstraction), có tự chuyển provider khi lỗi hoặc hết hạn mức.

## Lưu trữ và hạ tầng

| Thành phần | Công nghệ | Dùng để |
| --- | --- | --- |
| Database | PostgreSQL 16 | Dữ liệu chính |
| Cache / queue | Redis 7 | BullMQ, rate limit |
| File | Cloudflare R2 (API S3, `@aws-sdk/client-s3`) | Ảnh bìa, file xuất |
| Ảnh | sharp | Chuyển bìa sang WebP |
| Upload | multer | Nhận `multipart/form-data` (ảnh bìa ≤ 5 MB, giữ trong bộ nhớ) |
| Xuất file | epub-gen-memory, Playwright `page.pdf()` | EPUB, PDF |
| Mạng | Cloudflare | DNS, CDN, SSL |
| Container | Docker Compose (`compose.yaml`) | PostgreSQL, Redis |
| Process | PM2 (`ecosystem.config.cjs`) | 2 tiến trình `api` và `worker` |
| CI | GitHub Actions | Lint, test, build, migrate |
| Giám sát | Sentry | Theo dõi lỗi |

## Công cụ phát triển

| Công cụ | Ghi chú |
| --- | --- |
| Yarn | Quản lý package (giống các dự án hiện có) |
| ESLint (`eslint.config.js`) | Flat config |
| Prettier | Định dạng code |
| Vitest hoặc Jest | Unit test service và adapter crawl |
| Supertest | Test API |

## Biến môi trường (`.env.example`)

```bash
# App
NODE_ENV=development
PORT=4000
WEB_ORIGIN=http://localhost:3000

# Database & Redis
DATABASE_URL=postgresql://novelforge:novelforge@localhost:5432/novelforge
REDIS_URL=redis://localhost:6379

# Auth
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=30d

# Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=novelforge
R2_PUBLIC_URL=

# AI
GEMINI_API_KEY=
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
OLLAMA_BASE_URL=http://localhost:11434
AI_DEFAULT_PROVIDER=gemini
AI_FALLBACK_PROVIDERS=claude,openai

# Seed
SEED_ADMIN_EMAIL=
SEED_ADMIN_PASSWORD=

# Monitoring
SENTRY_DSN=
```

Không commit file `.env` thật lên repo public.

## Lý do chọn

- **Express + Prisma:** quen thuộc, ít "phép màu", dễ debug; Prisma cho migration và kiểu dữ liệu rõ ràng.
- **BullMQ:** retry, backoff, rate limit theo nhóm (mỗi site nguồn), job lặp và flow cha–con có sẵn, chỉ cần Redis.
- **Playwright thay Puppeteer:** API ổn định hơn, dùng được luôn để xuất PDF.
- **R2 thay S3:** không tính phí băng thông tải xuống, hợp với ảnh bìa và file EPUB.
- **TipTap:** lưu được cấu trúc đoạn văn dạng JSON, dễ đồng bộ bản gốc và bản dịch theo từng đoạn.