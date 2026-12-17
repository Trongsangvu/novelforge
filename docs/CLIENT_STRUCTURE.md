# CLIENT_STRUCTURE.md — Cấu trúc thư mục `client/`

Frontend Next.js (App Router, TypeScript, Tailwind) gọi novelforge-server qua REST (`docs/API.md`). Phạm vi 13 màn hình xem `docs/UI_SCREENS.md`.

Nguyên tắc: **`app/` chỉ chứa route (mỏng)**, logic và UI theo nghiệp vụ nằm trong `features/`, thứ dùng chung nằm trong `components/` và `lib/`. Alias import: `@/*` → `src/*`.

## Cây thư mục

```
client/
├─ public/                         ảnh tĩnh, logo
├─ .env.example                    NEXT_PUBLIC_API_URL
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
   │     ├─ api.ts                 hàm gọi BE bằng apiFetch (1 endpoint = 1 hàm)
   │     ├─ types.ts               kiểu dữ liệu request/response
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
   │  ├─ auth/                     giữ access token trong bộ nhớ, tự refresh, hook useUser
   │  └─ utils/                    format ngày, cn(), debounce…
   │
   ├─ configs/                     hằng số cấu hình (fonts.ts, routes, nav menu)
   └─ proxy.ts                     (tuỳ chọn) chặn /admin khi chưa đăng nhập
```

## Quy tắc

1. **`app/` mỏng:** `page.tsx` chỉ lấy params, gọi feature, render component. Không viết `fetch` hay nghiệp vụ trong đây.
2. **Gọi BE chỉ qua `lib/api/fetch.ts`** (từ `features/*/api.ts`). Không dùng `fetch` trực tiếp tới BE ở component.
3. **Feature không import chéo nhau.** Cần dùng chung thì đưa lên `components/`, `lib/` hoặc truyền qua props.
4. **`components/ui` không import `features/`.**
5. **Auth:** access token (JWT 15 phút) giữ trong bộ nhớ, không lưu `localStorage`. Refresh token là cookie `nf_refresh` do BE đặt; `apiFetch` đã gửi `credentials: "include"`. Hết hạn → gọi `POST /auth/refresh` rồi thử lại một lần.
6. **Phân quyền UI** chỉ để ẩn/hiện; quyền thật do BE quyết định (`403 FORBIDDEN`).
7. **Việc chạy lâu** (crawl, dịch, xuất file): BE trả `202 { jobId }`. Client theo dõi bằng `GET /jobs/:id` hoặc SSE `GET /jobs/:id/stream` ở feature `jobs`.
8. **Phân trang** theo cursor (`meta.nextCursor`, `limit`), danh sách chương dùng `?from=`.
9. Tên file: `kebab-case` cho file thường, `PascalCase` cho component (`NovelCard.tsx`). Đường dẫn route theo tiếng Anh, chữ hiển thị theo tiếng Việt.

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
