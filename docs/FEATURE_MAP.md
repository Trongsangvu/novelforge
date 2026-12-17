<!-- Sinh tự động từ docs/features.json bằng `yarn features:render`. Không sửa tay. -->
# Bản đồ tính năng

Tổng 51: ✅ done 17 · 🟨 implemented 9 · ⬜ planned 25

`implemented` = có code nhưng chưa có test chứng minh tiêu chí chấp nhận. Chỉ nâng lên `done` khi test đã có (xem mục Kiểm chứng trong AGENTS.md).

| Mã | Chức năng | Trạng thái | Endpoint | Test |
| --- | --- | --- | --- | --- |
| F-AU-01 | Đăng ký bằng email, mật khẩu | 🟨 implemented | `POST /auth/register` |  |
| F-AU-02 | Đăng nhập | 🟨 implemented | `POST /auth/login`<br>`GET /auth/me` |  |
| F-AU-03 | Làm mới phiên | 🟨 implemented | `POST /auth/refresh` |  |
| F-AU-04 | Đăng xuất | 🟨 implemented | `POST /auth/logout` |  |
| F-AU-05 | Quên / đặt lại mật khẩu | 🟨 implemented | `POST /auth/forgot-password`<br>`POST /auth/reset-password` |  |
| F-AU-07 | Đăng nhập bằng Google | 🟨 implemented | `POST /auth/google` |  |
| F-AU-06 | Admin đổi vai trò, khóa tài khoản | ✅ done | `PATCH /admin/users/:id` | `tests/services/user.service.test.js`<br>`tests/routes/user.routes.test.js` |
| F-AU-08 | Danh sách người dùng | ✅ done | `GET /admin/users` | `tests/services/user.service.test.js`<br>`tests/routes/user.routes.test.js` |
| F-NV-01 | Tạo truyện thủ công | ✅ done | `POST /novels` | `tests/services/novel.service.test.js`<br>`tests/routes/novel.routes.test.js` |
| F-NV-02 | Sửa thông tin, tải ảnh bìa | ✅ done | `PATCH /novels/:id`<br>`POST /novels/:id/cover` | `tests/services/novel.service.test.js`<br>`tests/routes/novel.routes.test.js` |
| F-NV-03 | Xóa truyện | ✅ done | `DELETE /novels/:id` | `tests/services/novel.service.test.js`<br>`tests/routes/novel.routes.test.js` |
| F-NV-04 | Danh sách truyện (dashboard) | ✅ done | `GET /novels/manage`<br>`GET /novels/manage/:id` | `tests/services/novel.service.test.js`<br>`tests/routes/novel.routes.test.js` |
| F-NV-05 | Gán dịch giả, biên tập viên | ✅ done | `PUT /novels/:id/assignees` | `tests/services/novel.service.test.js`<br>`tests/routes/novel.routes.test.js` |
| F-NV-06 | Cấu hình truyện | ✅ done |  | `tests/services/novel.service.test.js`<br>`tests/routes/novel.routes.test.js` |
| F-CH-01 | Danh sách chương | ✅ done | `GET /novels/manage/:id/chapters` | `tests/services/chapter.service.test.js`<br>`tests/routes/chapter.routes.test.js` |
| F-CH-02 | Chi tiết chương | ✅ done | `GET /chapters/:id` | `tests/services/chapter.service.test.js`<br>`tests/routes/chapter.routes.test.js` |
| F-CH-03 | Sửa tiêu đề chương | ✅ done | `PATCH /chapters/:id` | `tests/services/chapter.service.test.js`<br>`tests/routes/chapter.routes.test.js` |
| F-CR-01 | Xem trước từ URL | ⬜ planned |  |  |
| F-CR-02 | Tạo truyện từ URL | ⬜ planned |  |  |
| F-CR-03 | Crawl nội dung chương | ⬜ planned |  |  |
| F-CR-04 | Làm sạch nội dung | ⬜ planned |  |  |
| F-CR-05 | Phát hiện thay đổi | ⬜ planned |  |  |
| F-CR-06 | Kiểm tra chương mới theo lịch | ⬜ planned |  |  |
| F-CR-07 | Nguồn dự phòng | ⬜ planned |  |  |
| F-TR-01 | Dịch AI một hoặc nhiều chương | ⬜ planned |  |  |
| F-TR-02 | Áp dụng glossary | ⬜ planned |  |  |
| F-TR-03 | Dịch lại một đoạn | ⬜ planned |  |  |
| F-TR-04 | Translation Editor song ngữ | ⬜ planned |  |  |
| F-TR-05 | Phiên bản | ⬜ planned |  |  |
| F-TR-06 | Gợi ý thuật ngữ mới | ⬜ planned |  |  |
| F-TR-07 | Chuyển provider dự phòng | ⬜ planned |  |  |
| F-TR-08 | Theo dõi chi phí | ⬜ planned |  |  |
| F-GL-01 | CRUD thuật ngữ | ✅ done | `GET /glossary`<br>`POST /glossary`<br>`PATCH /glossary/:termId`<br>`DELETE /glossary/:termId` | `tests/services/glossary.service.test.js`<br>`tests/routes/glossary.routes.test.js` |
| F-GL-02 | Thêm từ editor | ⬜ planned |  |  |
| F-GL-03 | Nhập / xuất | ⬜ planned |  |  |
| F-GL-04 | Duyệt gợi ý AI | ✅ done |  | `tests/services/glossary.service.test.js`<br>`tests/routes/glossary.routes.test.js` |
| F-WF-01 | Gửi duyệt | ✅ done | `POST /chapters/:id/submit` | `tests/services/chapter.service.test.js`<br>`tests/routes/chapter.routes.test.js` |
| F-WF-02 | Duyệt / trả lại | ✅ done | `POST /chapters/:id/review` | `tests/services/chapter.service.test.js`<br>`tests/routes/chapter.routes.test.js` |
| F-WF-03 | Xuất bản | ⬜ planned |  |  |
| F-RD-01 | Trang chủ | 🟨 implemented | `GET /novels/featured`<br>`GET /novels/rankings`<br>`GET /public/genres`<br>`GET /public/updates` |  |
| F-RD-02 | Trang truyện | 🟨 implemented | `GET /novels`<br>`GET /novels/:slug`<br>`GET /novels/:slug/chapters` |  |
| F-RD-03 | Trang đọc chương | 🟨 implemented | `GET /novels/:slug/chapters/:number` |  |
| F-RD-04 | Lưu vị trí đọc | ✅ done | `PUT /me/progress` | `tests/services/reader.service.test.js`<br>`tests/routes/reader.routes.test.js` |
| F-RD-05 | Bookmark, lịch sử | ✅ done | `GET /me/bookmarks`<br>`PUT /me/bookmarks/:novelId`<br>`DELETE /me/bookmarks/:novelId`<br>`GET /me/history` | `tests/services/reader.service.test.js`<br>`tests/routes/reader.routes.test.js` |
| F-RD-06 | SEO | ⬜ planned |  |  |
| F-EX-01 | Xuất EPUB / PDF / TXT | ⬜ planned |  |  |
| F-EX-02 | Giới hạn | ⬜ planned |  |  |
| F-AD-01 | Danh sách job | ⬜ planned |  |  |
| F-AD-02 | Chạy lại job lỗi | ⬜ planned |  |  |
| F-AD-03 | Quản lý nguồn crawl | ⬜ planned |  |  |
| F-AD-04 | Thông báo | ⬜ planned |  |  |
