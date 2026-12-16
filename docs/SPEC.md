# novelforge — Đặc tả chức năng (Spec)

## 1. Mục tiêu

novelforge giúp nhóm dịch lấy truyện tiếng Trung từ nhiều nguồn, dịch sang tiếng Việt bằng AI kết hợp biên tập thủ công, rồi xuất bản cho độc giả đọc online hoặc tải EPUB/PDF/TXT.

**Phạm vi MVP:** 1–2 nguồn crawl, dịch Trung → Việt, Translation Editor song ngữ, trang đọc, phân quyền 4 vai trò, xuất file, pipeline tự động.

**Ngoài phạm vi MVP:** bình luận, thanh toán / VIP, app mobile, đa ngôn ngữ nguồn (Anh, Hàn, Nhật).

## 2. Vai trò

| Vai trò | Mô tả |
| --- | --- |
| Khách | Chưa đăng nhập, đọc chương đã xuất bản |
| Reader | Độc giả đã đăng nhập: bookmark, lịch sử đọc, xuất file |
| Translator | Dịch giả: dịch AI, sửa bản dịch, quản lý glossary của truyện được gán |
| Editor | Biên tập viên: duyệt, xuất bản, quản lý truyện, crawl, gán người |
| Admin | Toàn quyền: người dùng, nguồn crawl, cấu hình AI |

### Ma trận quyền

| Hành động | Khách | Reader | Translator | Editor | Admin |
| --- | --- | --- | --- | --- | --- |
| Đọc chương đã xuất bản | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bookmark, lịch sử đọc, xuất file | | ✓ | ✓ | ✓ | ✓ |
| Dịch AI, sửa bản dịch, sửa glossary | | | ✓ (truyện được gán) | ✓ | ✓ |
| Duyệt và xuất bản chương | | | | ✓ | ✓ |
| Tạo/sửa/xóa truyện, crawl, gán người | | | | ✓ | ✓ |
| Quản lý nguồn crawl, API key AI, người dùng | | | | | ✓ |

## 3. Chức năng

Mỗi chức năng có mã để tham chiếu trong issue và commit (ví dụ `feat(F-TR-03): dịch lại một đoạn`).

### 3.1 Tài khoản (F-AU)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-AU-01 | Đăng ký bằng email, mật khẩu | Email duy nhất; mật khẩu ≥ 8 ký tự; tài khoản mới là Reader |
| F-AU-02 | Đăng nhập | Trả access token; refresh token đặt trong cookie httpOnly; sai 5 lần/phút → chặn tạm |
| F-AU-03 | Làm mới phiên | Refresh token xoay vòng; token cũ dùng lại → thu hồi cả chuỗi |
| F-AU-04 | Đăng xuất | Thu hồi refresh token hiện tại |
| F-AU-05 | Quên / đặt lại mật khẩu | Link đặt lại hết hạn sau 30 phút |
| F-AU-07 | Đăng nhập bằng Google | Chỉ chấp nhận Google ID token hợp lệ (đúng client ID, còn hạn) và email đã xác minh; email chưa có → tạo tài khoản Reader không mật khẩu; email đã có → liên kết với tài khoản đó; tài khoản bị khóa không đăng nhập được; trả phiên giống đăng nhập thường |
| F-AU-06 | Admin đổi vai trò, khóa tài khoản | Tài khoản bị khóa không đăng nhập được, phiên hiện tại bị thu hồi; admin không tự đổi vai trò hay tự khóa mình |
| F-AU-08 | Danh sách người dùng | Admin xem, lọc theo vai trò, tìm theo email/tên hiển thị, phân trang |

### 3.2 Quản lý truyện (F-NV)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-NV-01 | Tạo truyện thủ công | Bắt buộc tên gốc, tên dịch; slug tự sinh từ tên dịch, không trùng |
| F-NV-02 | Sửa thông tin, tải ảnh bìa | Bìa ≤ 5 MB, chuyển WebP, lưu R2 |
| F-NV-03 | Xóa truyện | Hỏi xác nhận; xóa chương, bản dịch, glossary liên quan |
| F-NV-04 | Danh sách truyện (dashboard) | Lọc theo trạng thái, thể loại, người phụ trách; tìm theo tên gốc/tên dịch; hiển thị tiến độ dịch x/y chương |
| F-NV-05 | Gán dịch giả, biên tập viên | Translator chỉ thấy và sửa truyện được gán |
| F-NV-06 | Cấu hình truyện | Provider mặc định, văn phong, bật/tắt tự động dịch |

### 3.2a Quản lý chương (F-CH)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-CH-01 | Danh sách chương | Mọi trạng thái, sắp theo số chương; lọc theo trạng thái, bắt đầu từ `from`, phân trang; Translator chỉ xem truyện được gán |
| F-CH-02 | Chi tiết chương | Trả nội dung gốc và bản dịch hiện tại (nếu có); Translator không được gán truyện → 403 |
| F-CH-03 | Sửa tiêu đề chương | Chỉ đổi tiêu đề dịch, không đổi trạng thái hay nội dung; Translator chỉ sửa truyện được gán |

### 3.3 Crawl (F-CR)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-CR-01 | Xem trước từ URL | Dán URL → nhận diện adapter → trả tên, tác giả, mô tả, số chương; URL không hỗ trợ → báo lỗi rõ |
| F-CR-02 | Tạo truyện từ URL | Lưu metadata và danh sách chương (trạng thái RAW, chưa có nội dung) |
| F-CR-03 | Crawl nội dung chương | Chọn khoảng chương (ví dụ 1–200); tạo job; tôn trọng `rateLimitMs` của nguồn |
| F-CR-04 | Làm sạch nội dung | Bỏ quảng cáo, watermark, khoảng trắng thừa; chuẩn hóa UTF-8 |
| F-CR-05 | Phát hiện thay đổi | Nội dung có hash trùng → không ghi đè, không dịch lại |
| F-CR-06 | Kiểm tra chương mới theo lịch | Mỗi 30–60 phút với truyện `watching = true`; chương mới → crawl; nếu bật tự động dịch → tạo job dịch |
| F-CR-07 | Nguồn dự phòng | Nguồn chính lỗi 3 lần liên tiếp → thử nguồn dự phòng |

### 3.4 Dịch (F-TR)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-TR-01 | Dịch AI một hoặc nhiều chương | Tạo job; chương chuyển TRANSLATING → MACHINE_TRANSLATED; lưu thành phiên bản mới |
| F-TR-02 | Áp dụng glossary | Tên riêng trong glossary luôn ra đúng bản dịch đã chọn (dùng placeholder) |
| F-TR-03 | Dịch lại một đoạn | Chọn đoạn trong editor → dịch lại bằng provider đã chọn → thay đoạn đó, giữ phần còn lại |
| F-TR-04 | Translation Editor song ngữ | Bản gốc trái, bản dịch phải, căn theo đoạn; tự lưu sau 3 giây không gõ |
| F-TR-05 | Phiên bản | Mỗi lần lưu thủ công hoặc dịch AI tạo phiên bản; xem, so sánh, khôi phục phiên bản cũ |
| F-TR-06 | Gợi ý thuật ngữ mới | Sau khi dịch, AI liệt kê tên riêng chưa có trong glossary → lưu `approved = false` chờ duyệt |
| F-TR-07 | Chuyển provider dự phòng | Lỗi 429 / hết hạn mức → thử provider kế tiếp trong `AI_FALLBACK_PROVIDERS` |
| F-TR-08 | Theo dõi chi phí | Ghi token vào `AiUsage`; admin xem theo tháng, provider, truyện |

### 3.5 Glossary (F-GL)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-GL-01 | CRUD thuật ngữ | Gốc (Trung) không trùng trong một truyện; có loại: nhân vật, địa danh, môn phái, chiêu thức, vật phẩm, danh xưng |
| F-GL-02 | Thêm từ editor | Bôi đen chữ trong bản gốc → "Thêm vào glossary", gợi ý Hán Việt từ VietPhrase |
| F-GL-03 | Nhập / xuất | Nhập CSV hoặc file VietPhrase `中文=Tiếng Việt`; xuất CSV |
| F-GL-04 | Duyệt gợi ý AI | Chấp nhận / sửa / bỏ từng thuật ngữ gợi ý |

### 3.6 Quy trình biên tập (F-WF)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-WF-01 | Gửi duyệt | Translator chuyển EDITING → REVIEW; chương ở trạng thái khác → 409 |
| F-WF-02 | Duyệt / trả lại | Editor chuyển REVIEW → PUBLISHED hoặc → EDITING kèm ghi chú (bắt buộc khi trả lại); chương không ở REVIEW → 409; Translator không được duyệt |
| F-WF-03 | Xuất bản | Đặt `publishedAt`; trang đọc cập nhật (revalidate ISR) trong vòng 1 phút |

### 3.7 Đọc truyện (F-RD)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-RD-01 | Trang chủ | Truyện nổi bật, mới cập nhật, vừa dịch xong, bảng xếp hạng ngày/tuần/tháng, thể loại |
| F-RD-02 | Trang truyện | Thông tin, mục lục phân trang, nút đọc từ đầu / đọc tiếp |
| F-RD-03 | Trang đọc chương | Chỉ hiện chương PUBLISHED; chỉnh cỡ chữ, font, nền Tối / Giấy / Sepia; chuyển chương bằng nút và phím ← → |
| F-RD-04 | Lưu vị trí đọc | Người đã đăng nhập: lưu chương và vị trí cuộn; mở lại → tiếp tục đúng chỗ |
| F-RD-05 | Bookmark, lịch sử | Danh sách truyện đã đánh dấu và đọc gần đây |
| F-RD-06 | SEO | URL dạng `/truyen/{slug}/chuong-{n}`; có title, description, sitemap |

### 3.8 Xuất file (F-EX)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-EX-01 | Xuất EPUB / PDF / TXT | Chọn khoảng chương đã xuất bản; tạo job; xong → link tải R2 hết hạn sau 24 giờ |
| F-EX-02 | Giới hạn | Reader tối đa 5 lần xuất/ngày; mỗi lần tối đa 500 chương |

### 3.9 Jobs và quản trị (F-AD)

| Mã | Chức năng | Tiêu chí chấp nhận |
| --- | --- | --- |
| F-AD-01 | Danh sách job | Lọc theo loại, trạng thái; xem tiến độ, lỗi |
| F-AD-02 | Chạy lại job lỗi | Một nút; không tạo job trùng |
| F-AD-03 | Quản lý nguồn crawl | Bật/tắt nguồn, chỉnh rate limit |
| F-AD-04 | Thông báo | Báo trong app khi job của mình xong hoặc lỗi |

## 4. Yêu cầu phi chức năng

| Nhóm | Yêu cầu |
| --- | --- |
| Hiệu năng | API đọc chương p95 < 300 ms; trang đọc SSR/ISR có cache CDN |
| Ổn định | Job idempotent (`jobId` cố định theo chương + phiên bản); retry có backoff |
| Bảo mật | Mật khẩu argon2; JWT ngắn hạn; cookie httpOnly; kiểm tra quyền ở backend cho mọi endpoint; rate limit đăng nhập |
| Khả năng truy cập | Tương phản chữ ≥ 4.5:1; vùng bấm ≥ 44px; điều hướng được bằng bàn phím; tôn trọng `prefers-reduced-motion` |
| Responsive | Dùng tốt ở 375px, 768px, 1024px, 1440px |
| Dữ liệu | Backup PostgreSQL hằng ngày lên R2, giữ 14 bản |
| Pháp lý | Trang gửi yêu cầu gỡ bản quyền; gỡ nội dung trong 72 giờ khi có khiếu nại hợp lệ |

## 5. Luồng chính

### Crawl → dịch → xuất bản

```mermaid
sequenceDiagram
    actor E as Editor
    participant API
    participant Q as Redis/BullMQ
    participant W as Worker
    participant AI as AI provider
    actor T as Translator

    E->>API: POST /admin/crawl (URL, chương 1–50)
    API->>Q: thêm job crawl-novel
    Q->>W: crawl-novel
    W->>W: lấy metadata + danh sách chương, tạo job crawl-chapter
    W->>API: lưu Chapter (RAW) + ChapterContent
    E->>API: POST /admin/chapters/translate (50 chương)
    API->>Q: thêm job translate-chapter
    Q->>W: translate-chapter
    W->>AI: chunk + glossary + prompt
    AI-->>W: bản dịch
    W->>API: lưu Translation, chương = MACHINE_TRANSLATED
    T->>API: sửa trong editor, gửi duyệt
    E->>API: duyệt → PUBLISHED
```

## 6. Lộ trình

| Giai đoạn | Nội dung | Ước tính |
| --- | --- | --- |
| 1. Nền tảng | Repo, Docker, Prisma, auth, CRUD truyện/chương, layout dashboard | 1–2 tuần |
| 2. Crawl | Adapter đầu tiên, BullMQ, worker, màn Crawl và Jobs | 1–2 tuần |
| 3. Dịch | Provider abstraction, glossary, editor TipTap, phiên bản | 2–3 tuần |
| 4. Đọc & xuất bản | Trang đọc, bookmark, quy trình duyệt, phân quyền theo truyện | 1–2 tuần |
| 5. Tự động & hoàn thiện | Checker theo lịch, tự dịch, xuất file, thông báo, giám sát | 1–2 tuần |

Ước tính cho một người làm bán thời gian.

## 7. Câu hỏi còn mở

- Nguồn crawl đầu tiên là website nào?
- Truyện công khai cho mọi người hay chỉ dùng nội bộ trong giai đoạn đầu (liên quan bản quyền)?
- Ngân sách tháng cho AI trả phí là bao nhiêu?