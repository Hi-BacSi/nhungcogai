# PRD — Những Cô Gái (v1.0)

> **Cập nhật:** 2026-12-12 · **Trạng thái:** Đã duyệt phạm vi BẢN ĐẦU · **Nguồn:** [nghiep-vu.md](usecase/nghiep-vu.md) · [use-case.md](usecase/use-case.md) · [pham-vi.md](usecase/pham-vi.md) · [danh-sach-no.md](usecase/danh-sach-no.md)

## 1. Mục tiêu sản phẩm & Danh sách vai trò (Actor)

**Mục tiêu:** Xây dựng một nguồn sự thật duy nhất cho vận hành sữa chua nếp cẩm **Những Cô Gái** (mô hình đa sản phẩm, 2 chi nhánh độc lập: Sài Gòn đang chạy, Bảo Lộc chưa khai trương), thay thế 2 nhóm Zalo/Telegram và giấy note tay; khép kín vòng sản xuất – tồn kho FEFO – đơn hàng – thu tiền – báo cáo lãi lỗ tách chi nhánh để 5 founder chia lợi nhuận minh bạch.

**Phân quyền 2 trục:** `Chức vụ (Role)` × `Phạm vi chi nhánh` (kiêm nhiệm multi-role, kiểm tra máy chủ `AUTH-002`; actor phụ Bản sau: *Hệ thống Thời gian*, Không làm: *Đơn vị vận chuyển ngoài*):

| Vai trò (Actor) | Phạm vi chi nhánh | Nhiệm vụ cốt lõi |
|---|---|---|
| **Chủ shop (Admin)** *(5 founder)* | Toàn hệ thống (gộp + tách) | Toàn quyền cấu hình SP/giá/combo, phân quyền, duyệt ngoại lệ, xem lãi lỗ & nhật ký nhạy cảm. |
| **Sale & CSKH** | Chi nhánh gán / Toàn hệ thống | Tạo/sửa/hủy đơn, quản lý gói tháng, nhắc mua lại; chỉ xem tồn khả dụng & giá bán. |
| **Vận hành (Bếp & Kho)** | Bắt buộc 1 chi nhánh | Nhập mẻ nấu, xem tủ lạnh FEFO, ghi hao hụt, nhận soạn đơn, lập phiếu chi nguyên liệu. |
| **Giao hàng (Shipper nội bộ)** | Đơn được giao tại chi nhánh | Giao hàng xe máy, cập nhật trạng thái giao, xác nhận thu tiền mặt/chuyển khoản nộp quỹ. |
| **Kế toán** | Toàn hệ thống (tách chi nhánh) | Đối soát doanh thu/quỹ/hao hụt, duyệt chi phí vận hành & marketing, xem/xuất lãi lỗ. |

## 2. Ba điểm đau cốt lõi (kèm số liệu thực tế)

1. **Mất thời gian, dữ liệu phân tán:** Riêng Sài Gòn nấu **3–4 mẻ/tuần** (**63–64 hộp/mẻ**, mua lắt nhắt Bách Hóa Xanh **250.000đ/mẻ**); đầu ngày dò đơn trên **2 nhóm** (Zalo, Telegram); hóa đơn nguyên liệu và lịch gói tháng **4 tuần** ghi giấy note tay *(chưa đo số phút/ngày)*.
2. **Hay sai / hay quên vận hành:** Tủ lạnh Sài Gòn nạp **189–256 hộp/tuần** chồng **2–3 ngày nấu trước**, hạn **9 ngày** nhưng không quản lý lô và chưa ghi nhận hộp quá hạn/tặng thử/người nhà ăn; lịch gói tháng **4 tuần** (dời tuần/thêm hộp) không có nhắc tự động; nhắc mua lại chia **3 mốc** (**4–5 / 7 / 2–3 ngày**) rải rác ở **5 founder** dễ sót hoặc gọi trùng.
3. **Mù lãi lỗ & thất thoát tiền thật:** Nguyên liệu Sài Gòn tốn **750.000–1.000.000đ/tuần** (rút thẳng từ tiền bán/quỹ chi nhánh) nhưng **chưa từng** gom sổ cuối tuần/tháng để chia lợi nhuận; hộp tặng combo (**4.500đ/hộp** giá vốn: combo 10 tặng 1 = **4.500đ**, combo 20 tặng 3 = **13.500đ**), hao hụt (**4.500đ/hộp**), xăng ship, điện tủ lạnh và chi phí marketing chưa được hạch toán.

## 3. Phạm vi BẢN ĐẦU v1.0 & Nhóm đẩy sang `danh-sach-no.md`

**BẢN ĐẦU v1.0 (Must — 8 UC, 4 đợt phụ thuộc cứng;** *seed 5 founder + 2 chi nhánh SG/BL, giao nội bộ/ghé lấy, ghi log nền `UC-34`* **):**

| Đợt | Thứ tự Use Case | Nội dung khép vòng |
|---|---|---|
| **Đợt 1 — Nền tảng** | `UC-01` → `UC-02` | Đăng nhập & phân quyền 2 trục → Danh mục SP (hạn 9 ngày, bán 9.000đ, vốn 4.500đ) & combo 5/10/20. |
| **Đợt 2 — Bếp & Tủ lạnh** | `UC-04` → `UC-06` | Nhập mẻ nấu kèm chi phí nguyên liệu, tạo lô +9 ngày → Xem tồn tủ lạnh FEFO, loại lô quá hạn. |
| **Đợt 3 — Đơn & Giao thu** | `UC-09` → `UC-14` → `UC-16` | Tạo/sửa/hủy đơn (tự cộng hộp tặng, freeship đơn đầu) → Soạn chống trùng, xuất FEFO → Thu tiền. |
| **Đợt 4 — Báo cáo** | `UC-32` | Báo cáo lãi lỗ tách riêng Sài Gòn / Bảo Lộc / Tổng cho 5 founder đối chiếu chia lợi nhuận. |

**Nhóm đẩy sang [danh-sach-no.md](usecase/danh-sach-no.md) (17 Use Case ngoài BẢN ĐẦU):**
- **BẢN SAU — Should (10 UC, ưu tiên 1–10):** Hao hụt & chi phí/quỹ (`UC-07`, `UC-29`, `UC-30`, `UC-31`); cụm Gói tháng 4 tuần (`UC-19`, `UC-21`, `UC-22`, `UC-24`); CSKH nhắc mua lại (`UC-25`, `UC-26`).
- **BẢN SAU — Could (6 UC, ưu tiên 11–16):** Cảnh báo hạn tự động (`UC-08`), bảo lưu gói (`UC-23`), giảm giá người quen (`UC-12`), xem nhật ký nhạy cảm (`UC-34`), quản trị tài khoản (`UC-33`), bật/tắt chi nhánh (`UC-03`).
- **KHÔNG LÀM — Won't (1 UC, ưu tiên 17):** `UC-18` (Đơn vị vận chuyển ngoài — mở lại khi chốt đối tác thứ 3 hoặc có COD).

## 4. Luồng vận hành tổng thể của BẢN ĐẦU (End-to-End)

1. **Khởi động & Cấu hình (`UC-01` → `UC-02`):** Founder đăng nhập theo tài khoản seed (Admin + vai trò kiêm nhiệm tại Sài Gòn); xác nhận danh mục sản phẩm, giá bán/vốn và quy tắc hộp tặng combo.
2. **Nấu mẻ & Nhập tủ lạnh (`UC-04` → `UC-06`):** Bếp Sài Gòn nhập mẻ nấu xong (số hộp, chi phí nguyên liệu) → hệ thống tạo lô hạn +9 ngày, tính giá vốn thực tế và hiển thị tồn tủ lạnh theo FEFO (tự loại lô quá hạn khỏi tồn khả dụng).
3. **Lên đơn (`UC-09`):** Sale/Founder tạo đơn tại chi nhánh đang hoạt động → hệ thống tự cộng hộp tặng combo, gắn freeship đơn đầu, kiểm tra tồn khả dụng đúng chi nhánh (đủ → `Chờ soạn`; thiếu → hẹn `Chờ mẻ mới`, không chuyển hàng liên chi nhánh).
4. **Soạn, Giao & Thu tiền (`UC-14` → `UC-16`):** Bếp nhận soạn (chống soạn trùng), tự động trừ kho theo lô FEFO gồm cả hộp tặng để lưu vết giá vốn → giao xe máy nội bộ hoặc khách ghé lấy → xác nhận thực thu tiền mặt/chuyển khoản chốt đơn `Hoàn tất`.
5. **Chốt lãi lỗ (`UC-32`):** Admin mở báo cáo tách riêng Sài Gòn / Bảo Lộc / Tổng tính `Doanh thu thực thu (UC-16) − Giá vốn & nguyên liệu (UC-04, UC-09, UC-14)` (kèm cảnh báo các khoản chi phí Bản sau đang bằng `0`) để 5 founder chia lợi nhuận.

## 5. Bản đồ liên kết tài liệu dự án

| Tài liệu | Vai trò |
|---|---|
| [kien-truc.md](kien-truc.md) | Kiến trúc hệ thống |
| [adr/001-chon-cong-nghe.md](adr/001-chon-cong-nghe.md) | Quyết định chọn công nghệ (ADR 001) |
| [database/so-do.md](database/so-do.md) | Sơ đồ cơ sở dữ liệu |
| [quy-uoc-giao-dien.md](quy-uoc-giao-dien.md) | Quy ước giao diện (UI/UX) |
| [bang-ma-loi.md](bang-ma-loi.md) | Bảng mã lỗi |
