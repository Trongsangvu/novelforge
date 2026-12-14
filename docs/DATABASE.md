# novelforge — Database

PostgreSQL 16, quản lý schema bằng Prisma. File schema: `prisma/schema.prisma`.

## Nguyên tắc

- Khóa chính dạng `cuid()` (chuỗi), không lộ thứ tự bản ghi.
- Mọi bảng chính có `createdAt`, `updatedAt`.
- Trong DB, tên bảng, cột, enum đều là `snake_case` (bảng số nhiều: `chapters`, `novel_sources`…), map bằng `@map`/`@@map` trong Prisma schema. Code JS và tài liệu này vẫn dùng tên model/field camelCase (`Chapter.novelId` = cột `chapters.novel_id`).
- Nội dung gốc (`ChapterContent`) và bản dịch (`Translation`) tách bảng: một chương có nhiều phiên bản dịch, chỉ một bản `isCurrent = true`.
- Xóa truyện → xóa dây chuyền (cascade) chương, nội dung, bản dịch, glossary.
- Không lưu file trong DB: ảnh bìa và file xuất nằm ở Cloudflare R2, DB chỉ lưu key.

## Sơ đồ quan hệ

```mermaid
erDiagram
    User ||--o{ NovelAssignee : "được gán"
    User ||--o{ RefreshToken : có
    User ||--o{ Bookmark : có
    User ||--o{ ReadingProgress : có
    User ||--o{ Translation : "dịch/sửa"
    Novel ||--o{ NovelAssignee : có
    Novel ||--o{ NovelGenre : có
    Genre ||--o{ NovelGenre : có
    Novel ||--o{ NovelSource : "lấy từ"
    Source ||--o{ NovelSource : có
    Novel ||--o{ Chapter : có
    Novel ||--o{ GlossaryTerm : có
    Novel ||--o{ ExportFile : có
    Chapter ||--o| ChapterContent : "nội dung gốc"
    Chapter ||--o{ Translation : "phiên bản dịch"
    Novel ||--o{ Bookmark : ""
    Chapter ||--o{ ReadingProgress : ""
```

## Bảng

| Bảng | Vai trò |
| --- | --- |
| `User` | Tài khoản, vai trò (ADMIN, EDITOR, TRANSLATOR, READER). `passwordHash` null nếu chỉ đăng nhập bằng Google; `googleId` (duy nhất) là `sub` của tài khoản Google |
| `RefreshToken` | Refresh token đã hash, để thu hồi khi đăng xuất |
| `PasswordResetToken` | Token đặt lại mật khẩu đã hash, dùng một lần, hết hạn sau 30 phút |
| `Novel` | Truyện: tên gốc, tên dịch, tác giả, bìa, trạng thái |
| `Genre`, `NovelGenre` | Thể loại, quan hệ nhiều–nhiều với truyện |
| `NovelAssignee` | Dịch giả / biên tập viên phụ trách từng truyện |
| `Source` | Website nguồn crawl và adapter tương ứng |
| `NovelSource` | URL của truyện trên một nguồn, nguồn chính/dự phòng |
| `Chapter` | Chương: số thứ tự, tiêu đề, trạng thái quy trình |
| `ChapterContent` | Nội dung gốc đã làm sạch + hash để phát hiện thay đổi |
| `Translation` | Bản dịch theo phiên bản, lưu JSON TipTap |
| `GlossaryTerm` | Từ điển tên riêng theo truyện |
| `Bookmark`, `ReadingProgress` | Đánh dấu và vị trí đọc của độc giả |
| `ExportFile` | File EPUB/PDF/TXT đã xuất |
| `Job` | Log job nền (bổ sung cho dữ liệu trong Redis) |
| `AiUsage` | Token đã dùng theo provider, truyện, tháng |

## Trạng thái chương

```mermaid
stateDiagram-v2
    [*] --> RAW: crawl xong
    RAW --> TRANSLATING: tạo job dịch
    TRANSLATING --> MACHINE_TRANSLATED: AI dịch xong
    TRANSLATING --> RAW: lỗi dịch
    MACHINE_TRANSLATED --> EDITING: dịch giả mở sửa
    EDITING --> REVIEW: gửi duyệt
    REVIEW --> EDITING: trả lại
    REVIEW --> PUBLISHED: editor duyệt
    PUBLISHED --> EDITING: sửa sau xuất bản
```

## Schema Prisma đầy đủ

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  ADMIN
  EDITOR
  TRANSLATOR
  READER
}

enum UserStatus {
  ACTIVE
  LOCKED
}

enum NovelStatus {
  ONGOING
  COMPLETED
  PAUSED
}

enum ChapterStatus {
  RAW
  TRANSLATING
  MACHINE_TRANSLATED
  EDITING
  REVIEW
  PUBLISHED
}

enum AssigneeRole {
  TRANSLATOR
  EDITOR
}

enum TermCategory {
  CHARACTER
  PLACE
  SECT
  SKILL
  ITEM
  TITLE
  OTHER
}

enum ExportFormat {
  EPUB
  PDF
  TXT
}

enum JobStatus {
  QUEUED
  RUNNING
  COMPLETED
  FAILED
}

model User {
  id           String     @id @default(cuid())
  email        String     @unique
  passwordHash String?
  googleId     String?    @unique
  displayName  String
  role         Role       @default(READER)
  status       UserStatus @default(ACTIVE)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  refreshTokens RefreshToken[]
  passwordResets PasswordResetToken[]
  assignments   NovelAssignee[]
  translations  Translation[]
  bookmarks     Bookmark[]
  progresses    ReadingProgress[]
}

model RefreshToken {
  id        String    @id @default(cuid())
  userId    String
  tokenHash String    @unique
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model PasswordResetToken {
  id        String    @id @default(cuid())
  userId    String
  tokenHash String    @unique
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime  @default(now())
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model Novel {
  id            String      @id @default(cuid())
  originalTitle String
  title         String
  slug          String      @unique
  author        String?
  description   String?
  coverKey      String?     // key trên R2
  status        NovelStatus @default(ONGOING)
  autoTranslate Boolean     @default(false)
  defaultProvider String?   // "gemini", "claude"...
  style         String?     // "tiên hiệp", "đô thị"... đưa vào prompt
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt

  genres     NovelGenre[]
  assignees  NovelAssignee[]
  sources    NovelSource[]
  chapters   Chapter[]
  glossary   GlossaryTerm[]
  exports    ExportFile[]
  bookmarks  Bookmark[]
  progresses ReadingProgress[]

  @@index([status, updatedAt])
}

model Genre {
  id     String       @id @default(cuid())
  name   String       @unique
  slug   String       @unique
  novels NovelGenre[]
}

model NovelGenre {
  novelId String
  genreId String
  novel   Novel @relation(fields: [novelId], references: [id], onDelete: Cascade)
  genre   Genre @relation(fields: [genreId], references: [id], onDelete: Cascade)

  @@id([novelId, genreId])
}

model NovelAssignee {
  novelId String
  userId  String
  role    AssigneeRole
  novel   Novel @relation(fields: [novelId], references: [id], onDelete: Cascade)
  user    User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([novelId, userId, role])
}

model Source {
  id          String        @id @default(cuid())
  name        String
  baseUrl     String        @unique
  adapterKey  String        // khớp với key trong integrations/sources/registry.js
  enabled     Boolean       @default(true)
  rateLimitMs Int           @default(2000)
  createdAt   DateTime      @default(now())
  novels      NovelSource[]
}

model NovelSource {
  id            String    @id @default(cuid())
  novelId       String
  sourceId      String
  sourceUrl     String
  isPrimary     Boolean   @default(true)
  watching      Boolean   @default(true) // có kiểm tra chương mới theo lịch không
  lastCheckedAt DateTime?
  novel         Novel     @relation(fields: [novelId], references: [id], onDelete: Cascade)
  source        Source    @relation(fields: [sourceId], references: [id])

  @@unique([novelId, sourceId])
  @@index([watching, lastCheckedAt])
}

model Chapter {
  id            String        @id @default(cuid())
  novelId       String
  number        Int
  originalTitle String?
  title         String?
  status        ChapterStatus @default(RAW)
  sourceUrl     String?
  publishedAt   DateTime?
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt

  novel        Novel           @relation(fields: [novelId], references: [id], onDelete: Cascade)
  content      ChapterContent?
  translations Translation[]
  progresses   ReadingProgress[]

  @@unique([novelId, number])
  @@index([novelId, status])
  @@index([novelId, publishedAt])
}

model ChapterContent {
  chapterId String   @id
  rawHtml   String?
  cleanText String
  hash      String   // sha256 của cleanText
  charCount Int
  crawledAt DateTime @default(now())
  chapter   Chapter  @relation(fields: [chapterId], references: [id], onDelete: Cascade)
}

model Translation {
  id           String   @id @default(cuid())
  chapterId    String
  version      Int
  content      Json     // tài liệu TipTap
  plainText    String   // để tìm kiếm và xuất TXT
  provider     String?  // null nếu người dịch tay
  model        String?
  translatorId String?
  isCurrent    Boolean  @default(false)
  note         String?
  createdAt    DateTime @default(now())

  chapter    Chapter @relation(fields: [chapterId], references: [id], onDelete: Cascade)
  translator User?   @relation(fields: [translatorId], references: [id], onDelete: SetNull)

  @@unique([chapterId, version])
  @@index([chapterId, isCurrent])
}

model GlossaryTerm {
  id        String       @id @default(cuid())
  novelId   String
  source    String       // tiếng Trung
  target    String       // tiếng Việt
  hanViet   String?
  category  TermCategory @default(OTHER)
  note      String?
  approved  Boolean      @default(true) // false = AI gợi ý, chờ duyệt
  createdAt DateTime     @default(now())
  updatedAt DateTime     @updatedAt
  novel     Novel        @relation(fields: [novelId], references: [id], onDelete: Cascade)

  @@unique([novelId, source])
  @@index([novelId, approved])
}

model Bookmark {
  userId    String
  novelId   String
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  novel     Novel    @relation(fields: [novelId], references: [id], onDelete: Cascade)

  @@id([userId, novelId])
}

model ReadingProgress {
  userId    String
  novelId   String
  chapterId String
  position  Float    @default(0) // 0..1, tỉ lệ cuộn trong chương
  updatedAt DateTime @updatedAt
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  novel     Novel    @relation(fields: [novelId], references: [id], onDelete: Cascade)
  chapter   Chapter  @relation(fields: [chapterId], references: [id], onDelete: Cascade)

  @@id([userId, novelId])
  @@index([userId, updatedAt])
}

model ExportFile {
  id          String       @id @default(cuid())
  novelId     String
  requestedBy String?
  format      ExportFormat
  fromChapter Int
  toChapter   Int
  r2Key       String?
  status      JobStatus    @default(QUEUED)
  error       String?
  createdAt   DateTime     @default(now())
  finishedAt  DateTime?
  novel       Novel        @relation(fields: [novelId], references: [id], onDelete: Cascade)

  @@index([novelId, createdAt])
}

model Job {
  id         String    @id          // trùng jobId của BullMQ
  queue      String
  type       String
  status     JobStatus @default(QUEUED)
  payload    Json
  attempts   Int       @default(0)
  progress   Int       @default(0)  // 0..100
  error      String?
  createdBy  String?
  createdAt  DateTime  @default(now())
  startedAt  DateTime?
  finishedAt DateTime?

  @@index([queue, status])
  @@index([createdAt])
}

model AiUsage {
  id        String   @id @default(cuid())
  provider  String
  model     String?
  novelId   String?
  month     String   // "2026-12"
  inTokens  Int      @default(0)
  outTokens Int      @default(0)
  requests  Int      @default(0)

  @@unique([provider, model, novelId, month])
}
```

## Index và hiệu năng

- Danh sách chương công khai: `Chapter(novelId, publishedAt)` + phân trang cursor theo `number`.
- Dashboard lọc theo trạng thái: `Chapter(novelId, status)`.
- Scheduler tìm truyện cần kiểm tra: `NovelSource(watching, lastCheckedAt)`.
- Tìm kiếm toàn văn tiếng Việt (giai đoạn sau): cột `tsvector` trên `Translation.plainText` hoặc dùng Meilisearch.

## Seed

`prisma/seed.js` tạo:

- 1 tài khoản admin lấy từ biến môi trường `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`.
- Danh sách thể loại: Tiên hiệp, Huyền huyễn, Đô thị, Ngôn tình, Lịch sử, Kiếm hiệp, Khoa huyễn, Đồng nhân.
- Các `Source` tương ứng với adapter đã viết.

## Migration

- Dev: `yarn prisma migrate dev --name <ten>`
- Production: `yarn prisma migrate deploy` (chạy trong `deploy.sh` trước khi restart PM2).
- Backup hằng ngày: `pg_dump` → nén → upload R2, giữ 14 bản.