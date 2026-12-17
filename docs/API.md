# novelforge — API

REST API của `novelforge-server`. Base URL: `/api/v1`. Dữ liệu vào/ra là JSON (UTF-8).

## Quy ước chung

### Xác thực

- Access token (JWT, 15 phút) gửi qua header: `Authorization: Bearer <accessToken>`.
- Refresh token nằm trong cookie `nf_refresh` (`httpOnly`, `Secure`, `SameSite=Lax`, path `/api/v1/auth`).
- Hết hạn access token → gọi `POST /auth/refresh` để lấy token mới.

### Quyền

URL đặt theo resource (`/novels`, `/chapters`, `/glossary`, `/jobs`...), endpoint công khai và endpoint quản lý nằm chung một router; quyền được quyết định ở từng endpoint, không phải ở prefix. `/me` là tài nguyên cá nhân, `/admin/*` chỉ dành cho Admin (người dùng, AI, nguồn crawl). Vì `/novels/:slug` (công khai) và `/novels/:id` (quản lý) cùng dạng URL, phần đọc dành cho quản lý nằm dưới `/novels/manage` (danh sách, chi tiết, chương mọi trạng thái); các slug `manage`, `featured`, `rankings` được giữ chỗ, không truyện nào được dùng. Translator chỉ thao tác trên truyện được gán, kiểm tra trong service.

Ký hiệu trong bảng: `Public` (không cần đăng nhập), `Reader+` (Reader trở lên), `Translator+` (Translator trở lên), `Translator*` (Translator được gán truyện đó, hoặc Editor/Admin), `Editor+`, `Admin`.

### Phản hồi thành công

```json
{ "data": { ... } }
```

Danh sách có phân trang:

```json
{
  "data": [ ... ],
  "meta": { "nextCursor": "ckx9...", "limit": 20 }
}
```

### Phân trang

- Cursor: `?limit=20&cursor=<nextCursor>` (mặc định 20, tối đa 100).
- Danh sách chương dùng `?from=<số chương>` thay cursor để nhảy nhanh.

### Lỗi

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Dữ liệu không hợp lệ",
    "details": [{ "path": "title", "message": "Bắt buộc" }]
  }
}
```

| HTTP | `code` | Khi nào |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Body/query sai schema Zod |
| 400 | `TOKEN_INVALID` | Token đặt lại mật khẩu sai, hết hạn hoặc đã dùng |
| 401 | `UNAUTHENTICATED` | Thiếu hoặc sai token |
| 401 | `INVALID_CREDENTIALS` | Sai email hoặc mật khẩu |
| 401 | `GOOGLE_TOKEN_INVALID` | Google ID token không hợp lệ hoặc email chưa xác minh |
| 403 | `ACCOUNT_LOCKED` | Tài khoản bị khóa |
| 403 | `ORIGIN_NOT_ALLOWED` | `Origin` không phải `WEB_ORIGIN` (bắt buộc với `/auth/refresh`, `/auth/logout`) |
| 403 | `FORBIDDEN` | Không đủ quyền |
| 404 | `NOT_FOUND` | Không tìm thấy tài nguyên |
| 409 | `CONFLICT` | Trùng (email, slug, thuật ngữ, job đang chạy) |
| 422 | `UNSUPPORTED_SOURCE` | URL crawl không có adapter |
| 429 | `RATE_LIMITED` | Vượt giới hạn |
| 413 | `PAYLOAD_TOO_LARGE` | Body hoặc file tải lên quá lớn (ảnh bìa > 5 MB) |
| 503 | `GOOGLE_LOGIN_DISABLED` | Chưa cấu hình `GOOGLE_CLIENT_ID` |
| 503 | `STORAGE_NOT_CONFIGURED` | Chưa cấu hình Cloudflare R2 (`R2_*`) |
| 500 | `INTERNAL_ERROR` | Lỗi server |

### Job

Endpoint tạo việc chạy lâu trả về `202 Accepted`:

```json
{ "data": { "jobId": "translate:ckx9ab:4", "status": "QUEUED" } }
```

Theo dõi bằng `GET /jobs/:id` hoặc SSE `GET /jobs/:id/stream`.

---

## Auth

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Đăng ký (vai trò Reader) |
| POST | `/auth/login` | Public | Đăng nhập |
| POST | `/auth/google` | Public | Đăng nhập bằng Google (ID token), tự tạo tài khoản Reader nếu chưa có |
| POST | `/auth/refresh` | Cookie | Lấy access token mới, xoay refresh token |
| POST | `/auth/logout` | Cookie | Thu hồi refresh token hiện tại (idempotent, không cần access token còn hạn) |
| POST | `/auth/forgot-password` | Public | Gửi email đặt lại mật khẩu |
| POST | `/auth/reset-password` | Public | Đặt mật khẩu mới bằng token |
| GET | `/auth/me` | Reader+ | Thông tin người dùng hiện tại |

**POST `/auth/login`**

```json
// request
{ "email": "a@example.com", "password": "********" }

// 200
{
  "data": {
    "accessToken": "eyJhbGciOi...",
    "user": { "id": "ckx1", "email": "a@example.com", "displayName": "An", "role": "TRANSLATOR" }
  }
}
```

Chi tiết khác (đều trả `{ data }`):

- `POST /auth/register` body `{ email, password (8–128 ký tự), displayName }` → `201`, cùng dạng với login và đặt cookie `nf_refresh`; email trùng → `409 CONFLICT`.
- `POST /auth/google` body `{ idToken }` (Google ID token lấy từ Google Identity Services ở frontend) → `200`, cùng dạng với login và đặt cookie `nf_refresh`. Token sai/hết hạn/sai client ID hoặc email Google chưa xác minh → `401 GOOGLE_TOKEN_INVALID`; tài khoản bị khóa → `403 ACCOUNT_LOCKED`; chưa cấu hình `GOOGLE_CLIENT_ID` → `503 GOOGLE_LOGIN_DISABLED`. Email đã có tài khoản thì được liên kết với Google; tài khoản tạo bằng Google không có mật khẩu (dùng quên mật khẩu để đặt nếu cần). Rate limit 20/IP/phút.
- `POST /auth/login`, `POST /auth/refresh` đặt cookie `nf_refresh`; refresh xoay vòng, dùng lại token đã xoay → thu hồi mọi phiên của người dùng và trả `401`.
- `GET /auth/me` → `{ user }`.
- `POST /auth/forgot-password` body `{ email }` luôn trả `{ accepted: true }`; link đặt lại hết hạn sau 30 phút. `POST /auth/reset-password` body `{ token, password }` → `{ reset: true }` và thu hồi mọi phiên.
- Rate limit (Redis, theo phút): login 5/email + 20/IP, register 10/IP, forgot-password 3/email + 10/IP → `429 RATE_LIMITED` kèm `Retry-After`.

---

## Truyện công khai (trang đọc)

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/novels` | Public | Danh sách truyện (`?genre=&status=&sort=updated\|popular&q=&limit=&cursor=`) |
| GET | `/novels/featured` | Public | Truyện nổi bật cho carousel trang chủ |
| GET | `/novels/rankings` | Public | Bảng xếp hạng (`?period=day\|week\|month&limit=`) |
| GET | `/novels/:slug` | Public | Chi tiết truyện |
| GET | `/novels/:slug/chapters` | Public | Mục lục (chỉ chương đã xuất bản, `?from=&limit=`) |
| GET | `/novels/:slug/chapters/:number` | Public | Nội dung chương đã xuất bản |
| GET | `/public/genres` | Public | Danh sách thể loại |
| GET | `/public/updates` | Public | Chương vừa xuất bản (khối "Vừa dịch xong", `?limit=`) |

Quy ước chung của nhóm này (không cần đăng nhập, trả `{ data }` hoặc `{ data, meta }`):

- Truyện chỉ hiện ra khi có ít nhất một chương `PUBLISHED`; truyện chưa có chương xuất bản → `404 NOT_FOUND` ở mọi endpoint theo `:slug`. Chỉ chương `PUBLISHED` được trả, chương khác → `404`.
- `GET /novels` trả `{ data, meta }` (cursor, xem Phân trang). `genre` là `slug` thể loại; `q` tìm không phân biệt hoa thường trong `title`, `originalTitle`, `author`; `sort` mặc định `updated` (theo `updatedAt` của truyện, mới nhất trước), `popular` = nhiều lượt đánh dấu (bookmark) nhất trước. Mỗi truyện: `id`, `slug`, `title`, `author`, `status`, `coverUrl`, `genres: [{ name, slug }]`, `publishedChapters`, `updatedAt`.
- `GET /novels/featured` trả tối đa 10 truyện (cùng dạng như trên), chọn theo số lượt bookmark.
- `GET /novels/rankings` mặc định `period=week`, `limit=10` (tối đa 50). Xếp theo số độc giả khác nhau có vị trí đọc được cập nhật trong 1 / 7 / 30 ngày gần nhất. Mỗi phần tử: `{ rank, readers, novel }`.
- `GET /novels/:slug` trả dạng truyện ở trên cộng `originalTitle`, `description`, `firstChapter`, `latestChapter` (`{ number, title, publishedAt }`, dùng cho "đọc từ đầu" / chương mới nhất).
- `GET /novels/:slug/chapters` trả `{ data, meta }` sắp theo `number` tăng dần từ `from` (mặc định 1), `limit` mặc định 20, tối đa 100; `meta`: `{ nextFrom, limit }`. Mỗi phần tử: `number`, `title`, `publishedAt`.
- `GET /novels/:slug/chapters/:number`: `translator` là tên người dịch bản hiện tại (`null` nếu bản AI chưa ai sửa), `editor` là biên tập viên được gán cho truyện (`null` nếu chưa gán); `prev`/`next` là số chương đã xuất bản liền kề hoặc `null`.
- `GET /public/genres` trả `[{ id, name, slug }]` theo tên. `GET /public/updates` trả `[{ novel: { slug, title, coverUrl }, chapter: { number, title, publishedAt } }]`, mới xuất bản trước, `limit` mặc định 20, tối đa 100.

**GET `/novels/:slug/chapters/:number`**

```json
{
  "data": {
    "novel": { "slug": "kiem-khach-phuong-bac", "title": "Kiếm Khách Phương Bắc" },
    "chapter": {
      "number": 212,
      "title": "Tuyết rơi trên đỉnh Hàn Sơn",
      "content": { "type": "doc", "content": [ ... ] },
      "publishedAt": "2026-12-13T01:20:00Z",
      "translator": "An",
      "editor": "Bình"
    },
    "prev": 211,
    "next": 213
  }
}
```

---

## Độc giả

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/me/bookmarks` | Reader+ | Truyện đã đánh dấu (`?limit=&cursor=`) |
| PUT | `/me/bookmarks/:novelId` | Reader+ | Đánh dấu truyện |
| DELETE | `/me/bookmarks/:novelId` | Reader+ | Bỏ đánh dấu |
| GET | `/me/history` | Reader+ | Đọc gần đây (kèm tiến độ, `?limit=&cursor=`) |
| PUT | `/me/progress` | Reader+ | Lưu vị trí đọc |

**PUT `/me/progress`**

```json
{ "novelId": "ckx2", "chapterId": "ckx3", "position": 0.42 }
```

- Mọi endpoint `/me/*` cần đăng nhập (mọi vai trò) và chỉ đọc/ghi dữ liệu của chính người gọi.
- `GET /me/bookmarks` trả `{ data, meta }` (cursor = `novelId`), mới đánh dấu trước. Mỗi phần tử: `{ bookmarkedAt, novel }` với `novel` cùng dạng thẻ truyện của `GET /novels`.
- `PUT /me/bookmarks/:novelId` → `{ novelId, bookmarked: true }`; gọi lại không đổi gì. Truyện không tồn tại hoặc chưa có chương xuất bản → `404 NOT_FOUND`.
- `DELETE /me/bookmarks/:novelId` → `{ novelId, bookmarked: false }`; bỏ đánh dấu chưa có cũng không lỗi.
- `PUT /me/progress` mỗi truyện lưu một vị trí (ghi đè lần trước). `position` từ 0 đến 1 (tỉ lệ cuộn trong chương). `chapterId` phải là chương `PUBLISHED` của `novelId`, nếu không → `404`; `position` ngoài khoảng → `400`. Trả `{ novelId, chapterId, position, updatedAt }`.
- `GET /me/history` trả `{ data, meta }` (cursor = `novelId`), đọc gần nhất trước. Mỗi phần tử: `{ novel, chapter: { id, number, title }, position, readAt }`; frontend dùng để mở lại đúng chương và vị trí cuộn.

---

## Quản lý truyện

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/novels/manage` | Translator+ | Danh sách (Translator chỉ thấy truyện được gán); `?status=&genreId=&assignee=me&q=&limit=&cursor=` |
| POST | `/novels` | Editor+ | Tạo truyện |
| GET | `/novels/manage/:id` | Translator* | Chi tiết + thống kê tiến độ |
| PATCH | `/novels/:id` | Editor+ | Sửa thông tin, cấu hình dịch |
| DELETE | `/novels/:id` | Editor+ | Xóa truyện |
| POST | `/novels/:id/cover` | Editor+ | Tải ảnh bìa (`multipart/form-data`, field `file`) |
| PUT | `/novels/:id/assignees` | Editor+ | Gán người phụ trách |

**POST `/novels`**

```json
// request
{
  "originalTitle": "北方剑客",
  "title": "Kiếm Khách Phương Bắc",
  "author": "...",
  "genreIds": ["g1", "g2"],
  "status": "ONGOING",
  "defaultProvider": "gemini",
  "style": "tiên hiệp",
  "autoTranslate": true
}

// 201
{ "data": { "id": "ckx2", "slug": "kiem-khach-phuong-bac", ... } }
```

**PUT `/novels/:id/assignees`**

```json
{ "assignees": [ { "userId": "u1", "role": "TRANSLATOR" }, { "userId": "u2", "role": "EDITOR" } ] }
```

Chi tiết khác (đều trả `{ data }`):

- `POST /novels` bắt buộc `originalTitle`, `title`; tùy chọn `author`, `description`, `genreIds`, `status` (mặc định `ONGOING`), `defaultProvider` (một khóa AI provider hoặc `null`), `style`, `autoTranslate` (mặc định `false`). `slug` sinh từ `title` (bỏ dấu), trùng thì thêm hậu tố `-2`, `-3`…; `slug` không đổi khi sửa tên. `genreIds` không tồn tại → `400 VALIDATION_ERROR`.
- `GET /novels/manage` trả `{ data, meta }` (cursor, xem Phân trang). Mỗi truyện có `genres`, `assignees`, `coverUrl` và `progress`: `{ totalChapters, translatedChapters, publishedChapters, byStatus }`. "Đã dịch" = chương ở trạng thái `MACHINE_TRANSLATED`, `EDITING`, `REVIEW` hoặc `PUBLISHED`. Translator luôn chỉ thấy truyện được gán; Editor/Admin thấy tất cả, thêm `assignee=me` để chỉ xem truyện mình phụ trách. `q` tìm không phân biệt hoa thường trong `originalTitle` và `title`.
- `GET /novels/manage/:id` dùng cùng dạng với phần tử danh sách; Translator không được gán → `403 FORBIDDEN`.
- `PATCH /novels/:id` nhận một phần các trường của POST (ít nhất một); `genreIds` thay thế toàn bộ thể loại.
- `DELETE /novels/:id` → `{ deleted: true }`; xóa kèm chương, bản dịch, glossary, file xuất, đánh dấu (cascade trong DB) và ảnh bìa trên R2. Hộp thoại xác nhận do frontend hiển thị trước khi gọi.
- `POST /novels/:id/cover`: `multipart/form-data`, field `file`, JPEG/PNG/WebP/GIF ≤ 5 MB (quá lớn → `413`, không phải ảnh → `400`). Ảnh được xoay theo EXIF, thu nhỏ tối đa 1200×1800, chuyển WebP, lưu `covers/{novelId}.webp` trên R2; trả truyện với `coverUrl` (có `?v=` để làm mới cache CDN).
- `PUT /novels/:id/assignees` thay thế toàn bộ danh sách (mảng rỗng = bỏ hết). Chỉ gán tài khoản đang hoạt động có đúng vai trò: slot `TRANSLATOR` cần tài khoản Translator, slot `EDITOR` cần tài khoản Editor; sai → `400 VALIDATION_ERROR` kèm `details`.

---

## Chương

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/novels/manage/:id/chapters` | Translator* | Danh sách chương mọi trạng thái (`?status=&from=&limit=`) |
| GET | `/chapters/:id` | Translator* | Chi tiết: nội dung gốc + bản dịch hiện tại |
| PATCH | `/chapters/:id` | Translator* | Sửa tiêu đề |
| POST | `/chapters/:id/submit` | Translator* | EDITING → REVIEW |
| POST | `/chapters/:id/review` | Editor+ | Duyệt hoặc trả lại |

**POST `/chapters/:id/review`**

```json
{ "action": "approve" }
// hoặc
{ "action": "reject", "note": "Xưng hô của Lăng Phong với sư phụ chưa thống nhất" }
```

- `GET /novels/manage/:id/chapters` trả `{ data, meta }`, sắp theo `number` tăng dần, bắt đầu từ `from` (mặc định 1), `limit` mặc định 20, tối đa 100. `meta`: `{ nextFrom, limit }` (`nextFrom` là số chương đầu trang sau, `null` nếu hết). Mỗi phần tử: `id`, `novelId`, `number`, `originalTitle`, `title`, `status`, `publishedAt`, `updatedAt`. Truyện không tồn tại → `404`; Translator không được gán → `403 FORBIDDEN`.
- `GET /chapters/:id` trả thêm `sourceUrl`, `createdAt`, `content` (`cleanText`, `hash`, `charCount`, `crawledAt`; `null` nếu chưa crawl nội dung) và `translation` (bản `isCurrent`, `null` nếu chưa dịch). Không trả `rawHtml`.
- `PATCH /chapters/:id` body `{ "title" }` (bắt buộc, ≤ 300 ký tự), chỉ đổi tiêu đề.
- `POST /chapters/:id/submit` chỉ khi chương đang `EDITING`, chuyển sang `REVIEW`; trạng thái khác → `409 CONFLICT`.
- `POST /chapters/:id/review` chỉ khi chương đang `REVIEW`, trạng thái khác → `409 CONFLICT`. `approve` → `PUBLISHED` và đặt `publishedAt` (giữ nguyên nếu đã từng xuất bản). `reject` → `EDITING`, `note` bắt buộc và được lưu vào `note` của bản dịch hiện tại.
- Các endpoint trả về chương dạng tóm tắt (như phần tử danh sách) sau khi đổi.

---

## Bản dịch

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| POST | `/chapters/translate` | Translator* | Tạo job dịch AI cho nhiều chương |
| GET | `/chapters/:id/translations` | Translator* | Danh sách phiên bản |
| GET | `/translations/:translationId` | Translator* | Nội dung một phiên bản |
| POST | `/chapters/:id/translations` | Translator* | Lưu phiên bản mới (sửa tay) |
| PATCH | `/chapters/:id/translations/draft` | Translator* | Tự lưu bản nháp (không tạo phiên bản) |
| POST | `/translations/:translationId/restore` | Translator* | Khôi phục phiên bản cũ thành bản hiện tại |
| POST | `/translate/segment` | Translator* | Dịch lại một đoạn (đồng bộ, không qua queue) |

**POST `/chapters/translate`**

```json
// request
{ "novelId": "ckx2", "chapterIds": ["c1", "c2", "c3"], "provider": "gemini" }

// 202
{ "data": { "jobIds": ["translate:c1:4", "translate:c2:2", "translate:c3:1"] } }
```

**POST `/translate/segment`**

```json
// request
{
  "novelId": "ckx2",
  "text": "“你来迟了，”雾中传来一个声音。",
  "previousContext": "Lăng Phong đứng trước cổng đá...",
  "provider": "claude"
}

// 200
{ "data": { "text": "“Ngươi đến muộn,” một giọng nói vang lên từ phía sau làn sương.", "provider": "claude", "usage": { "inTokens": 412, "outTokens": 58 } } }
```

---

## Glossary

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/glossary` | Translator* | Danh sách của một truyện (`?novelId=&category=&approved=&q=`) |
| POST | `/glossary` | Translator* | Thêm thuật ngữ vào một truyện (`novelId` trong body) |
| PATCH | `/glossary/:termId` | Translator* | Sửa / duyệt gợi ý (`approved: true`) |
| DELETE | `/glossary/:termId` | Translator* | Xóa |
| POST | `/glossary/import` | Translator* | Nhập CSV hoặc VietPhrase (`multipart/form-data`, kèm field `novelId`) |
| GET | `/glossary/export` | Translator* | Xuất CSV của một truyện (`?novelId=`) |
| GET | `/glossary/suggest-hanviet` | Translator+ | Gợi ý Hán Việt (`?text=凌风`) |

**POST `/glossary`**

```json
{ "novelId": "clx...", "source": "凌风", "target": "Lăng Phong", "hanViet": "Lăng Phong", "category": "CHARACTER", "note": "Nhân vật chính" }
```

- `novelId` bắt buộc (body với POST, query với GET). `source`, `target` bắt buộc (≤ 200 ký tự); `hanViet`, `note` tùy chọn; `category` thuộc `CHARACTER | PLACE | SECT | SKILL | ITEM | TITLE | OTHER` (mặc định `OTHER`). Thành công → `201` với thuật ngữ vừa tạo (`approved: true`).
- `source` không được trùng trong cùng một truyện → `409 CONFLICT` kèm `details` (áp dụng cả khi `PATCH` đổi `source`).
- `GET` trả toàn bộ thuật ngữ của truyện dạng `{ data: [...] }`, sắp theo loại rồi theo `source`. `?approved=false` lấy các gợi ý AI chờ duyệt; `?q=` tìm trong `source`/`target`, không phân biệt hoa thường.
- `PATCH` nhận một phần các trường của POST cùng `approved` (ít nhất một). Duyệt gợi ý: `{ "approved": true }`; sửa rồi duyệt: gửi kèm các trường cần sửa. Bỏ gợi ý: `DELETE`.
- `DELETE` → `{ deleted: true }`.
- Translator không được gán truyện → `403 FORBIDDEN`; thuật ngữ/truyện không tồn tại → `404`.
- Các endpoint nhập/xuất CSV và gợi ý Hán Việt trong bảng trên chưa được cài đặt (F-GL-02, F-GL-03).

---

## Crawl

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| POST | `/crawl/preview` | Editor+ | Xem trước metadata từ URL (đồng bộ) |
| POST | `/crawl` | Editor+ | Tạo truyện mới từ URL và crawl |
| POST | `/novels/:id/crawl` | Editor+ | Crawl thêm chương cho truyện có sẵn |
| GET | `/admin/sources` | Editor+ | Danh sách nguồn |
| PATCH | `/admin/sources/:id` | Admin | Bật/tắt, đổi rate limit |

**POST `/crawl/preview`**

```json
// request
{ "url": "https://site-a.example/book/12345" }

// 200
{
  "data": {
    "adapter": "site-a",
    "originalTitle": "北方剑客",
    "author": "...",
    "description": "...",
    "chapterCount": 340,
    "existingNovelId": null
  }
}
```

**POST `/crawl`**

```json
// request
{ "url": "https://site-a.example/book/12345", "title": "Kiếm Khách Phương Bắc", "fromChapter": 1, "toChapter": 50, "watch": true }

// 202
{ "data": { "novelId": "ckx2", "jobId": "crawl-novel:ckx2" } }
```

---

## Jobs

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/jobs` | Translator+ | Danh sách (`?queue=&status=&mine=true`) |
| GET | `/jobs/:id` | Translator+ | Chi tiết, tiến độ, lỗi |
| GET | `/jobs/:id/stream` | Translator+ | SSE tiến độ (`event: progress`, `event: done`, `event: failed`) |
| POST | `/jobs/:id/retry` | Editor+ | Chạy lại job lỗi |

---

## Xuất file

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| POST | `/exports` | Reader+ | Tạo yêu cầu xuất |
| GET | `/exports/:id` | Reader+ (người tạo) | Trạng thái + link tải khi xong |

**POST `/exports`**

```json
// request
{ "novelId": "ckx2", "format": "EPUB", "fromChapter": 1, "toChapter": 100 }

// 202
{ "data": { "exportId": "ex1", "status": "QUEUED" } }

// GET /exports/ex1 khi xong
{ "data": { "status": "COMPLETED", "downloadUrl": "https://...r2...?X-Amz-Expires=86400", "expiresAt": "2026-12-14T02:00:00Z" } }
```

---

## Quản trị

| Method | Path | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/admin/users` | Admin | Danh sách người dùng (`?role=&q=&limit=&cursor=`) |
| PATCH | `/admin/users/:id` | Admin | Đổi vai trò, khóa/mở khóa |
| GET | `/admin/ai/usage` | Admin | Token đã dùng (`?month=2026-12&provider=`) |
| GET | `/admin/ai/providers` | Admin | Provider đang bật, thứ tự dự phòng, trạng thái kết nối |

**PATCH `/admin/users/:id`**

```json
{ "role": "TRANSLATOR", "status": "LOCKED" }
```

- `GET /admin/users` trả `{ data, meta }` (cursor, mới tạo trước). `role` ∈ `ADMIN|EDITOR|TRANSLATOR|READER`; `q` tìm không phân biệt hoa thường trong `email` và `displayName`. Mỗi phần tử: `id`, `email`, `displayName`, `role`, `status`, `createdAt`, `updatedAt` (không trả mật khẩu hay token).
- `PATCH /admin/users/:id` nhận `role` và/hoặc `status` (`ACTIVE|LOCKED`), ít nhất một; trả tài khoản sau khi đổi. Khóa tài khoản thu hồi mọi refresh token và có hiệu lực ngay (access token được kiểm tra với DB mỗi request). Admin không được đổi chính mình → `403 FORBIDDEN`; không tìm thấy → `404`.

---

## Giới hạn tốc độ

| Nhóm | Giới hạn |
| --- | --- |
| `/auth/login`, `/auth/register` | 5 request/phút/IP |
| API công khai | 120 request/phút/IP |
| `/translate/segment` | 30 request/phút/người dùng |
| `/exports` (POST) | 5 lần/ngày với Reader |

## Tài liệu tương tác

Sinh OpenAPI 3.1 từ các schema Zod (`zod-to-openapi`), phục vụ Swagger UI tại `/api/docs` ở môi trường dev.