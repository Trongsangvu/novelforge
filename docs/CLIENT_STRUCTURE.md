# CLIENT_STRUCTURE.md — Cấu trúc thư mục `client/`

Frontend Next.js (App Router, TypeScript, Tailwind) gọi novelforge-server qua REST (`docs/API.md`). Phạm vi 13 màn hình xem `docs/UI_SCREENS.md`.

Nguyên tắc: **`app/` chỉ chứa route (mỏng)**, logic và UI theo nghiệp vụ nằm trong `features/`, thứ dùng chung nằm trong `components/` và `lib/`. Alias import: `@/*` → `src/*`.

## Cây thư mục

```
client/
├─ public/                         ảnh tĩnh, logo
├─ .env.example                    API_URL, NEXT_PUBLIC_GOOGLE_CLIENT_ID
└─ src/
   ├─ app/                         ROUTE — chỉ ghép layout + gọi feature
   │  ├─ layout.tsx                root layout (font, globals.css)
   │  ├─ globals.css
   │  ├─ (reader)/                 nhóm trang độc giả, có header/footer riêng
   │  │  ├─ layout.tsx
   │  │  ├─ page.tsx                          1. Trang chủ
   │  │  ├─ novels/[slug]/page.tsx            2. Chi tiết truyện
   │  │  ├─ novels/[slug]/chapters/[number]/page.tsx   3. Trang đọc chương
   │  │  └─ library/page.tsx                  4. Tủ truyện
   │  ├─ (auth)/
   │  │  ├─ layout.tsx
   │  │  └─ login/page.tsx                    5. Đăng nhập / Đăng ký
   │  ├─ api/auth/                 route handler: login, google, refresh, renew, logout, clear-session
   │  └─ admin/                    nhóm quản trị, sidebar + kiểm tra quyền
   │     ├─ layout.tsx
   │     ├─ page.tsx                          6. Dashboard · danh sách truyện
   │     ├─ novels/page.tsx                   7. Quản lý truyện
   │     ├─ novels/[id]/chapters/[chapterId]/page.tsx   8. Translation Editor
   │     ├─ crawl/page.tsx                    9. Crawl từ URL
   │     ├─ glossary/page.tsx                 10. Glossary
   │     ├─ jobs/page.tsx                     11. Jobs
   │     ├─ users/page.tsx                    12. Người dùng
   │     └─ exports/page.tsx                  13. Xuất file
   │
   ├─ features/                    theo nghiệp vụ, khớp tên tầng ở BE
   │  └─ <feature>/
   │     ├─ services/<name>-service.ts   gọi BE (server) hoặc route handler (trình duyệt) bằng apiFetch
   │     ├─ types/<name>.ts        kiểu dữ liệu request/response
   │     ├─ schema.ts              validate form phía client (nếu cần)
   │     ├─ hooks.ts               hook dùng api (SWR/React Query nếu chọn)
   │     └─ components/            UI riêng của feature
   │     feature có sẵn: auth, novels, chapters, reader (bookmark, lịch sử),
   │     translation, glossary, crawl, jobs, exports, users
   │
   ├─ components/                  dùng chung, không biết nghiệp vụ
   │  ├─ ui/                       Button, Input, Modal, Table, Tabs, Toast…
   │  └─ layout/                   Header, Footer, AdminSidebar, PageHeader
   │
   ├─ lib/
   │  ├─ api/                      lớp gọi BE (đã có)
   │  │  ├─ fetch.ts               apiFetch: base URL, token, query, ApiError
   │  │  ├─ error.ts               ApiError, fieldErrors, mã lỗi
   │  │  ├─ response.ts            kiểu {data}, {data, meta}, job 202
   │  │  └─ logger.ts              log lỗi phía server
   │  ├─ auth/                     cookies.ts (tên cookie), session.ts (tạo/xóa/đọc phiên), current-user.ts, redirect.ts
   │  └─ utils/                    format ngày, cn(), debounce…
   │
   ├─ configs/                     hằng số cấu hình (fonts.ts, routes, nav menu)
   └─ proxy.ts                     chặn route cần đăng nhập, gia hạn access token hết hạn, kiểm tra vai trò vào /admin
```

## Quy tắc

1. **`app/` mỏng:** `page.tsx` chỉ lấy params, gọi feature, render component. Không viết `fetch` hay nghiệp vụ trong đây.
2. **Gọi BE chỉ qua `lib/api/fetch.ts`** (từ `features/*/api.ts`). Không dùng `fetch` trực tiếp tới BE ở component.
3. **Feature không import chéo nhau.** Cần dùng chung thì đưa lên `components/`, `lib/` hoặc truyền qua props.
4. **`components/ui` không import `features/`.**
5. **Auth (BFF):** trình duyệt không giữ token và không gọi thẳng BE. `apiFetch` ở server gọi BE (`API_URL`), ở trình duyệt gọi route handler của app (`/api/*`). Đăng nhập: `app/api/auth/{login,google}` → `authService` → BE → `createSession` đặt cookie `httpOnly` trên origin FE: `nf_session` (access JWT), `nf_role` (chỉ để điều hướng), `nf_refresh` (path `/api/auth`), cùng `nf_expires_at` (không httpOnly, giờ hết hạn access token) và `nf_remember` (`0` → cookie phiên). Các cookie sống bằng refresh token, access token hết hạn thì: `proxy.ts` chuyển tới `/api/auth/renew` (refresh rồi quay lại trang), hoặc `SessionRefresher` tự gọi `POST /api/auth/refresh` trước hạn 1 phút. BE yêu cầu header `Origin` = `WEB_ORIGIN` khi refresh/logout, nên route handler gửi `Origin` (`getOrigin`, `SITE_URL`). Server component dùng `getCurrentUser`/`requireUser`/`withSession` (`lib/auth/current-user.ts`); 401 → `/api/auth/clear-session`.
6. **Phân quyền UI** chỉ để ẩn/hiện; quyền thật do BE quyết định (`403 FORBIDDEN`).
7. **Việc chạy lâu** (crawl, dịch, xuất file): BE trả `202 { jobId }`. Client theo dõi bằng `GET /jobs/:id` hoặc SSE `GET /jobs/:id/stream` ở feature `jobs`.
8. **Phân trang** theo cursor (`meta.nextCursor`, `limit`), danh sách chương dùng `?from=`.
9. Tên file: `kebab-case` cho mọi file, kể cả component (`novel-card.tsx`; tên export vẫn là PascalCase). Đường dẫn route theo tiếng Anh, chữ hiển thị theo tiếng Việt.

## Ánh xạ màn hình → feature

| Màn hình | Route | Feature chính |
| --- | --- | --- |
| Trang chủ | `/` | `novels` |
| Chi tiết truyện | `/novels/[slug]` | `novels`, `chapters` |
| Trang đọc chương | `/novels/[slug]/chapters/[number]` | `reader`, `chapters` |
| Tủ truyện | `/library` | `reader` |
| Đăng nhập / Đăng ký | `/login` | `auth` |
| Dashboard | `/admin` | `novels` |
| Quản lý truyện | `/admin/novels` | `novels` |
| Translation Editor | `/admin/novels/[id]/chapters/[chapterId]` | `translation` |
| Crawl | `/admin/crawl` | `crawl`, `jobs` |
| Glossary | `/admin/glossary` | `glossary` |
| Jobs | `/admin/jobs` | `jobs` |
| Người dùng | `/admin/users` | `users` |
| Xuất file | `/admin/exports` | `exports`, `jobs` |

## Hiện trạng

Đã có: `app/` (mặc định của create-next-app), `configs/fonts.ts`, `lib/api/*`. Các thư mục còn lại tạo khi làm từng màn hình, không tạo sẵn thư mục rỗng.
