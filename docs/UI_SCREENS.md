# UI_SCREENS.md — Danh sách màn hình cần làm (novelforge-web)

Nguồn: bản thiết kế "novelforge UI/UX" (Claude Design canvas)
https://claude.ai/artifact/5GH2iQFRBKozuXUuQCfxGZ

Frontend nằm ở repo riêng `novelforge-web`. File này chỉ liệt kê phạm vi màn hình để backend (repo này) biết cần cung cấp API nào.

## Tổng kết

| Nhóm                                  | Số màn hình |
| ------------------------------------- | ----------- |
| Trang độc giả (public)                | 5           |
| Trang quản trị                        | 8           |
| **Tổng số màn hình cần xây dựng**     | **13**      |
| Design system (không phải màn hình)   | 1 (Styleguide) |
| Bản so sánh màu (chỉ để chọn, bỏ đi)  | 10 artboard (5 phương án × 2 màn hình) |

Canvas có tổng 24 artboard = 13 màn hình + 1 styleguide + 10 artboard so sánh màu.
Phương án màu gốc là **"Đêm & Vàng"** (trang "Bản gốc"). Phương án E (Tối + Vàng, theo màu VozNovel) gần với bản gốc nhất; các phương án A–D (Indigo, Dark + Teal, Đỏ son, Xanh lá đậm) chỉ có Trang chủ và Translation Editor để so sánh, chưa cần làm nếu chưa chọn.

## Trang độc giả (5)

| #   | Màn hình                | File thiết kế        | Ghi chú                                  |
| --- | ----------------------- | -------------------- | ---------------------------------------- |
| 1   | Trang chủ độc giả       | `Main.dc.html`       | Tương tác; khung 1440 × 2200             |
| 2   | Chi tiết truyện         | `NovelDetail.dc.html`| Tương tác                                |
| 3   | Trang đọc chương        | `Reader.dc.html`     | Tương tác                                |
| 4   | Tủ truyện               | `Library.dc.html`    | Tương tác (bookmark / lịch sử đọc)       |
| 5   | Đăng nhập / Đăng ký     | `Login.dc.html`      | Tương tác                                |

## Trang quản trị (8)

| #   | Màn hình                    | File thiết kế          | Ghi chú                          |
| --- | --------------------------- | ---------------------- | -------------------------------- |
| 6   | Dashboard · Danh sách truyện| `Dashboard.dc.html`    | Tĩnh                             |
| 7   | Quản lý truyện (admin)      | `NovelAdmin.dc.html`   | Tương tác                        |
| 8   | Translation Editor          | `Editor.dc.html`       | Tĩnh                             |
| 9   | Crawl từ URL                | `Crawl.dc.html`        | Tương tác; việc chạy lâu qua queue |
| 10  | Glossary                    | `Glossary.dc.html`     | Tương tác                        |
| 11  | Jobs                        | `Jobs.dc.html`         | Tương tác; theo dõi job BullMQ   |
| 12  | Người dùng                  | `Users.dc.html`        | Tĩnh                             |
| 13  | Xuất file                   | `Exports.dc.html`      | Tương tác; EPUB/PDF/TXT          |

## Không tính là màn hình

- `Styleguide.dc.html` — design system "Đêm & Vàng" (màu, chữ, thành phần). Dùng làm chuẩn cho cả 13 màn hình.
- Các file `Indigo*`, `Dark*`, `Red*`, `Emerald*`, `Gold*` — 10 artboard so sánh màu.

## Lưu ý khi làm

- Tất cả màn hình thiết kế ở khổ desktop 1440px, dạng trang co giãn; cần kiểm tra thêm bản mobile khi làm thật.
- Màn hình admin cần phân quyền theo vai trò (Admin / Translator) khớp `tokenRequired(...roles)` ở backend.
- Chưa có màn hình riêng cho: quên mật khẩu, hồ sơ cá nhân, quản lý nguồn (Source), thể loại, chi tiết/bảng AiUsage, cài đặt AI provider. Nếu cần thì bổ sung vào thiết kế trước khi làm.
