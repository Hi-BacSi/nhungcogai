# Kịch bản UAT `v1.0.0` — Những Cô Gái (Bản đầu · 8 Use Case Must)

> **Mục tiêu:** kiểm thử chấp nhận người dùng (UAT) trước khi gắn tag phát hành `v1.0.0`.
> **Môi trường:** staging (`https://<staging-domain>`) · **Dữ liệu:** giả lập / ẩn danh —
> **TUYỆT ĐỐI không nhập SĐT, họ tên, địa chỉ hay đơn hàng thật của khách** (Nghị định 13/2023/NĐ-CP).
> **Nguồn đối chiếu:** [usecase/use-case.md](usecase/use-case.md) · [man-hinh.md](man-hinh.md) · [phan-quyen.md](phan-quyen.md) · [bang-ma-loi.md](bang-ma-loi.md)

---

## 0. Chuẩn bị trước khi bắt đầu

1. **Kiểm tra staging sống:** `curl -fsS https://<staging-domain>/api/health` → `200` (`database: "up"`); `curl -fsS https://<staging-domain>/login` → `200`.
2. **Lưu ý lô seed hết hạn:** lô seed `SG-20261210-01` đã hết hạn từ **2026-12-19**. Vì vậy **phải chạy `UC-04` (nhập mẻ nấu mới) trước** khi kiểm tra các luồng tạo đơn / xuất kho FEFO (`UC-09`, `UC-14`, `UC-16`). Nếu không có tồn khả dụng, hệ thống sẽ trả `409 BIZ-004`.
3. **Chuẩn bị sẵn dữ liệu thử:** một SĐT giả lập chưa có trong DB (VD `0900111222`), một SĐT khách cũ trong seed, và 2 phiên trình duyệt khác nhau (1 cửa sổ thường + 1 cửa sổ ẩn danh) để test đồng thời `Sale` / `Bếp` / `Shipper`.

### Tài khoản seed theo vai trò

> Mật khẩu lấy từ tài liệu seed nội bộ trên VPS staging (không ghi vào tài liệu này).

| Username | Chức vụ | Phạm vi chi nhánh | Màn hình mặc định |
|---|---|---|---|
| `admin@nhungcogai.local` | Chủ shop (Admin) | Toàn hệ thống (`GLOBAL`) | `/don-hang` |
| `sale.sg@nhungcogai.local` | Sale & CSKH | Sài Gòn (`SG`) | `/don-hang` |
| `bep.sg@nhungcogai.local` | Vận hành chi nhánh (Bếp & Kho) | Sài Gòn (`SG`) | `/me-nau` hoặc `/don-hang` |
| `shipper.sg@nhungcogai.local` | Giao hàng (Shipper nội bộ) | Sài Gòn (`SG`) | `/giao-hang` |
| `ketoan@nhungcogai.local` | Kế toán (chỉ đọc) | Toàn hệ thống (`GLOBAL`) | `/don-hang` |
| `pos.sg@nhungcogai.local` | Sale & CSKH **+** Vận hành chi nhánh (kiêm nhiệm) | Sài Gòn (`SG`) | `/don-hang` (mở `/ban-tai-quay` nếu có) |
| `sale.bl@nhungcogai.local` | Sale & CSKH | Bảo Lộc (`BL`) | `/don-hang` |
| `khoa@nhungcogai.local` | Tài khoản bị khóa (`is_active = false`) | — | — |
| `chuaquyen@nhungcogai.local` | Tài khoản chưa phân quyền | — | — |

---

## 1. Hướng dẫn sử dụng ngắn gọn theo từng vai trò

| Vai trò | Đường dẫn dùng chính | Việc được làm | Việc bị chặn (`403 AUTH-002`) |
|---|---|---|---|
| **Chủ shop (Admin)** | `/don-hang`, `/don-hang/tao`, `/don-hang/:id`, `/me-nau`, `/ton-kho`, `/san-pham`, `/giao-hang`, `/bao-cao`, `/ban-tai-quay` | Toàn quyền mọi chi nhánh; tạo/sửa/hủy đơn kể cả **đơn đã thu tiền** (bắt buộc lý do); duyệt **Freeship đơn đầu**; tạo/sửa sản phẩm & combo; xem/xuất báo cáo lãi lỗ | Không có (mọi thao tác hợp lệ đều được) |
| **Sale & CSKH** | `/don-hang`, `/don-hang/tao`, `/don-hang/:id`, `/don-hang/:id/sua`, `/san-pham`, `/ton-kho` | Xem/tạo/sửa/hủy đơn **chưa thu tiền** trong chi nhánh mình; tra cứu khách theo SĐT/tên (≥ 3 ký tự); xem tồn khả dụng và giá bán (**ẩn giá vốn**); xem danh mục SP (**ẩn giá vốn**) | Không vào `/me-nau`, `/giao-hang`, `/bao-cao`; không hủy đơn đã thu tiền; không duyệt freeship; không bán POS nếu không kiêm `Vận hành`; thao tác ngoài chi nhánh `SG` |
| **Vận hành chi nhánh (Bếp & Kho)** | `/me-nau`, `/ton-kho`, `/don-hang`, `/don-hang/:id`, `/giao-hang` | Ghi nhận mẻ nấu & nhập lô (khóa cứng 1 chi nhánh `SG`); xem tồn lô FEFO + giá vốn CN mình; nhận soạn đơn (`claim-prep`), xuất kho FEFO (`allocate-fefo`), phân công Shipper; hoàn tủ (`restock`); thu tiền đơn **Khách tự ghé lấy** | Không tạo/sửa/hủy đơn; không vào `/san-pham`, `/bao-cao`; không thu tiền đơn giao tận nơi; không bán POS nếu không kiêm `Sale`; thao tác ngoài chi nhánh `SG`. SĐT/địa chỉ khách trong `/don-hang` bị **che** khi tài khoản chỉ có đơn lẻ `BRANCH_OPS` |
| **Giao hàng (Shipper nội bộ)** | `/giao-hang`, `/don-hang/:id` (chỉ đơn được phân công) | Xem đơn giao được phân công cho mình trong chi nhánh `SG`; bấm **Bắt đầu giao** (`start-delivery`); **Xác nhận thu tiền** (`CASH`/`BANK_TRANSFER`); **Báo giao thất bại** kèm lý do | Không vào `/don-hang` (danh sách chung), `/me-nau`, `/ton-kho`, `/san-pham`, `/bao-cao`; không xem/thao tác đơn của Shipper khác hoặc chi nhánh khác (`403 AUTH-002`); không tự cộng hoàn tủ |
| **Kế toán** | `/san-pham`, `/me-nau`, `/ton-kho`, `/don-hang`, `/don-hang/:id`, `/giao-hang`, `/bao-cao` | Chỉ **đọc** mọi dữ liệu, gồm đầy đủ **giá vốn** và chi tiết đơn (kể cả SĐT/địa chỉ để đối soát); xem & xuất báo cáo lãi lỗ CSV/PDF | Mọi thao tác ghi/sửa/xóa/xuất kho/thu tiền đều bị `403 AUTH-002` (chỉ đọc) |

---

## 2. Bộ kịch bản UAT theo 8 Use Case Must

### 2.1 `UC-01` — Đăng nhập & phiên làm việc (`SCR-01 · /login`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-01-01` | Cả 5 vai trò | Mở `/login`, nhập `admin@nhungcogai.local` + mật khẩu đúng → bấm **Đăng nhập** | Vào màn hình mặc định theo vai trò (`/don-hang`); menu hiển thị đúng các mục của Admin; 2 cookie `ncg_access` + `ncg_refresh` được set `HttpOnly` | ☐ |
| `UAT-01-02` | Không đăng nhập | Nhập sai mật khẩu 1 lần → bấm **Đăng nhập** | Hiện thông báo chung `AUTH-003` ("Tài khoản hoặc mật khẩu không đúng."), không lộ sai ô nào | ☐ |
| `UAT-01-03` | Khóa | Đăng nhập `khoa@nhungcogai.local` | Bị chặn `AUTH-005` ("Tài khoản đã bị khóa…") | ☐ |
| `UAT-01-04` | Chưa phân quyền | Đăng nhập `chuaquyen@nhungcogai.local` | Bị chặn `AUTH-006` ("Tài khoản chưa được phân quyền…") | ☐ |
| `UAT-01-05` | Bất kỳ | Bấm nút **Đăng xuất** trên menu → thử mở lại `/don-hang` | Về `/login`, phiên bị thu hồi (`POST /api/auth/logout`), không quay lại được trang cũ nếu chưa đăng nhập lại | ☐ |
| `UAT-01-06` | Bất kỳ | Đang đăng nhập mở tab mới vào `/login` | Tự động chuyển hướng thẳng về màn hình mặc định theo vai trò (không hiện lại form) | ☐ |

### 2.2 `UC-02` — Sản phẩm & Combo (`SCR-02 · /san-pham`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-02-01` | Admin | Vào `/san-pham` → xem danh sách SP & combo (Combo 5/10/20) | Hiển thị đầy đủ cả **giá bán lẫn giá vốn**; nút **Thêm sản phẩm** và nút sửa hiển thị | ☐ |
| `UAT-02-02` | Admin | Tạo sản phẩm thử (VD `Sữa chua test UAT`, hạn 9 ngày, giá bán `10000`, giá vốn `4500`) | Lưu thành công, SP xuất hiện trong bảng; thử giá `0` hoặc tên trống → báo `VAL-003` / `VAL-001` | ☐ |
| `UAT-02-03` | Admin | Sửa giá bán 1 SP → bấm lưu; thử đổi trạng thái **Ngưng bán** → bật lại **Đang bán** | Cập nhật thành công, trạng thái đổi đúng; SP Ngưng bán không hiện trong ô chọn tạo đơn | ☐ |
| `UAT-02-04` | Sale & CSKH | Đăng nhập `sale.sg@nhungcogai.local` → vào `/san-pham` | Chỉ thấy **giá bán**; **KHÔNG thấy cột/giá vốn**; không có nút thêm/sửa | ☐ |
| `UAT-02-05` | Kế toán | Đăng nhập `ketoan@nhungcogai.local` → vào `/san-pham` | Xem được danh sách **kèm giá vốn**, không có nút thêm/sửa | ☐ |
| `UAT-02-06` | Bếp / Shipper | Đăng nhập `bep.sg@nhungcogai.local` hoặc `shipper.sg@nhungcogai.local` → truy cập trực tiếp `/san-pham` | Menu ẩn; truy cập URL trực tiếp hiển thị thông báo `AUTH-002` (`403`) | ☐ |

### 2.3 `UC-04` — Ghi nhận Mẻ nấu & Nhập lô (`SCR-03 · /me-nau`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-04-01` | Bếp SG | Vào `/me-nau` → chọn SP, nhập ngày nấu = hôm nay, số hộp `30`, chi phí `135000` → bấm **Lưu mẻ nấu** | Tạo lô mới thành công: tự tính **hạn dùng = ngày nấu + 9 ngày**, **giá vốn/hộp = `4.500đ`**, mã lô dạng `SG-YYYYMMDD-xx`; chi nhánh bị khóa cứng `Sài Gòn` | ☐ |
| `UAT-04-02` | Bếp SG | Thử nhập ngày nấu ở **tương lai** → lưu | Báo lỗi `422 VAL-004` ("Ngày đã chọn không hợp lệ…") | ☐ |
| `UAT-04-03` | Bếp SG | Thử số hộp `0` hoặc chi phí `0` → lưu | Báo lỗi `422 VAL-003` ("Giá trị số lượng hoặc số tiền phải lớn hơn 0.") | ☐ |
| `UAT-04-04` | Admin | Vào `/me-nau` → thấy dropdown chi nhánh; tạo mẻ cho `Sài Gòn` | Thành công; nếu bỏ trống chi nhánh → báo `VAL-001` | ☐ |
| `UAT-04-05` | Sale / Shipper | Truy cập trực tiếp `/me-nau` | Bị chặn `403 AUTH-002` | ☐ |
| `UAT-04-06` | Kế toán | Vào `/me-nau` | Xem được lịch sử mẻ nấu + giá vốn, không có nút lưu mẻ | ☐ |

### 2.4 `UC-06` — Tồn kho Tủ lạnh FEFO (`SCR-04 · /ton-kho`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-06-01` | Bếp SG | Vào `/ton-kho` → quan sát danh sách lô | Lô sắp xếp **hạn dùng gần nhất trước** (FEFO); lô vừa nhập ở `UAT-04-01` xuất hiện với số hộp `30`; lô seed `SG-20261210-01` gắn nhãn **Đã quá hạn** và **không** cộng vào `Tồn khả dụng để bán` | ☐ |
| `UAT-06-02` | Bếp SG | Kiểm 3 thẻ tóm tắt tồn kho | Số `Tồn khả dụng để bán` = tổng các lô còn hạn (không gồm lô quá hạn); hiển thị đúng trạng thái `Còn hạn` / `Sắp hết hạn` / `Đã quá hạn` | ☐ |
| `UAT-06-03` | Sale & CSKH | Vào `/ton-kho` | Chỉ thấy **tồn khả dụng**; **KHÔNG thấy giá vốn** (`ingredient_cost_vnd`, `unit_actual_cost_vnd`) | ☐ |
| `UAT-06-04` | Admin | Vào `/ton-kho` → đổi bộ lọc chi nhánh `Sài Gòn` / `Bảo Lộc` / `Tất cả` | Lọc đúng từng chi nhánh; không có nút sửa/xóa số lượng tồn trực tiếp | ☐ |
| `UAT-06-05` | Shipper | Truy cập trực tiếp `/ton-kho` | Bị chặn `403 AUTH-002` | ☐ |

### 2.5 `UC-09` — Tạo, cập nhật, hủy đơn hàng & Bán tại quầy POS (`SCR-05/06/07/10`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-09-01` | Sale SG | Vào `/don-hang` → xem danh sách; lọc theo trạng thái / chi nhánh / ngày | Hiển thị đơn của chi nhánh `SG`; có mã đơn, khách, tổng hộp, nhãn `Freeship đơn đầu`, trạng thái, người soạn; không thấy đơn ngoài phạm vi | ☐ |
| `UAT-09-02` | Sale SG | Bấm **Tạo đơn mới** (`/don-hang/tao`) → gõ ≥ 3 ký tự tên/SĐT khách → chọn gợi ý (tối đa 5 khách) | Hộp gợi ý hiện đúng `Tên · SĐT · x/5 lần`; bấm chọn tự điền tên, SĐT, địa chỉ, tiến độ tích điểm; gõ `< 3` ký tự → `400 VAL-006` | ☐ |
| `UAT-09-03` | Sale SG | Tạo đơn cho **khách mới** (SĐT giả lập `0900111222`), chọn `Nhân viên đi xe máy giao`, ≥ 5 hũ, hẹn giao sau 1–2 giờ → lưu | Lưu thành công sang trạng thái **Chờ soạn** (`WAITING_PREP`), tự gắn nhãn **Freeship đơn đầu** (`phí ship khách = 0đ`), tổng tiền đúng | ☐ |
| `UAT-09-04` | Sale SG | Tạo tiếp đơn thứ 2 cho cùng SĐT `0900111222` trong cùng ngày tại `SG` → lưu | Bị chặn `409 BIZ-011` ("Số điện thoại này đã có đơn đang chờ soạn trong hôm nay…") | ☐ |
| `UAT-09-05` | Sale SG | Tạo đơn cho khách đang ở thẻ **4/5 lần** (có trong seed), chọn ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền → lưu | Tự động gắn **Đơn thứ 5 → Tặng 2 hũ** (`loyalty_bonus_quantity = 2`, 0đ); lưu đơn **không** đổi số dư thẻ (vẫn `4/5`) | ☐ |
| `UAT-09-06` | Sale SG | Mở đơn chưa khóa → bấm **Sửa** (`/don-hang/:id/sua`), đổi ghi chú/số lượng → lưu | Cập nhật thành công, tính lại tổng tiền/phí ship; thử sửa đơn `Hoàn tất` → `409 BIZ-007` | ☐ |
| `UAT-09-07` | Sale SG | Hủy 1 đơn **chưa thu tiền** (`UNPAID`) | Hủy thành công (`CANCELLED`); nếu đơn đã xuất kho thì tồn được hoàn lại | ☐ |
| `UAT-09-08` | Sale SG | Thử hủy 1 đơn **đã thu tiền** (`PAID`) | Bị chặn `403 AUTH-002` | ☐ |
| `UAT-09-09` | Admin | Mở đơn đã thu tiền → bấm **Hủy đơn** không nhập lý do → nhập lý do → xác nhận; thử nút **Duyệt Freeship** không nhập lý do → nhập lý do | Thiếu lý do → `422 BIZ-010`; có lý do → thành công và ghi `audit_logs` | ☐ |
| `UAT-09-10` | POS kiêm nhiệm (`pos.sg@nhungcogai.local`) | Mở `/ban-tai-quay` → bật `Khách vãng lai` → chọn món 1 chạm → chọn `Tiền mặt` → bấm **Thu tiền & Xuất tủ ngay** | 1 giao dịch: tạo đơn `SELF_PICKUP`, trừ kho FEFO, chốt `PAID` + `COMPLETED`, hiện banner mã đơn, giỏ tự xóa trắng; khách vãng lai `customer_id = NULL`, không tích điểm | ☐ |
| `UAT-09-11` | Sale đơn lẻ (`sale.sg@nhungcogai.local`) | Truy cập `/ban-tai-quay` hoặc gọi `POST /api/orders/counter-sales` | Menu ẩn; bị chặn `403 AUTH-002` (thiếu đồng thời vai trò Vận hành) | ☐ |
| `UAT-09-12` | Sale BL (`sale.bl@nhungcogai.local`) | Cố xem/tạo đơn cho chi nhánh `SG` (truyền `branch_id = 1`) | Bị chặn `403 AUTH-002` (ngoài phạm vi chi nhánh) | ☐ |

### 2.6 `UC-14` — Soạn & Giao đơn hàng (`SCR-07 · /don-hang/:id`, `SCR-08 · /giao-hang`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-14-01` | Bếp SG | Mở đơn `Chờ soạn` vừa tạo ở `UAT-09-03` → bấm **Nhận soạn** (`claim-prep`) | Đơn chuyển `PREPARING`, gán người soạn = Bếp SG; khối thông tin khách hiển thị **SĐT/địa chỉ bị che** (tài khoản Bếp đơn lẻ) | ☐ |
| `UAT-14-02` | Admin / Bếp thứ 2 | Mở cùng đơn đang `PREPARING` do người khác nhận → bấm **Nhận soạn** | Bị chặn `409 BIZ-006` kèm tên người đang soạn (chống soạn trùng) | ☐ |
| `UAT-14-03` | Bếp SG | Trên đơn `PREPARING` → chọn `Nhân viên đi xe máy giao`, gán Shipper `shipper.sg@nhungcogai.local` → bấm **Xác nhận xuất FEFO** (`allocate-fefo`) | Trừ kho theo FEFO từ lô còn hạn (bỏ qua lô quá hạn), trừ đủ cả hộp tặng combo + 2 hũ tặng tích điểm; đơn chuyển `READY_FOR_DELIVERY`; hiển thị lịch sử xuất lô | ☐ |
| `UAT-14-04` | Bếp SG | Tạo đơn `Khách tự ghé lấy` (`SELF_PICKUP`) rồi xuất FEFO tương tự | Xuất FEFO thành công, đơn `READY_FOR_DELIVERY`, không gán Shipper | ☐ |
| `UAT-14-05` | Shipper SG | Vào `/giao-hang` | Chỉ thấy các đơn `INTERNAL_BIKE` được phân công cho mình; không thấy đơn của Shipper khác hay chi nhánh khác | ☐ |
| `UAT-14-06` | Shipper SG | Bấm **Bắt đầu giao** (`start-delivery`) trên đơn được phân công | Đơn chuyển `DELIVERING`; thời gian/lịch sử trạng thái ghi nhận Shipper | ☐ |
| `UAT-14-07` | Shipper SG | Trên đơn đang `DELIVERING` → bấm **Báo giao thất bại** không nhập lý do → nhập lý do (`Khách không nghe máy`) | Thiếu lý do → `422 BIZ-010`; có lý do → đơn `DELIVERY_FAILED`; **tồn kho chưa tự cộng lại** | ☐ |
| `UAT-14-08` | Bếp SG | Mở đơn `DELIVERY_FAILED` → bấm **Xác nhận hoàn tủ** (`restock`) | Cộng lại tồn đúng lô cũ (`RETURN_RESTOCK`), ghi `audit_logs.INVENTORY_RETURNED`; thử hoàn lần 2 → `409 BIZ-007` | ☐ |
| `UAT-14-09` | Shipper khác / Bếp | Shipper SG cố mở đơn của Shipper khác hoặc đơn chi nhánh BL; Bếp cố bấm **Bắt đầu giao** | Bị chặn `403 AUTH-002` | ☐ |

### 2.7 `UC-16` — Thu tiền đơn hàng (`SCR-08 · /giao-hang`, `SCR-07 · /don-hang/:id`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-16-01` | Shipper SG | Trên đơn `DELIVERING` được phân công → chọn `Tiền mặt`, nhập đúng số tiền thực thu → bấm **Xác nhận thu tiền** (`POST /api/orders/:id/payments`) | Đơn chuyển **Đã thanh toán (`PAID`) + Hoàn tất (`COMPLETED`)**; ghi nhận `order_payments`; doanh thu cập nhật sang `SCR-09` | ☐ |
| `UAT-16-02` | Shipper SG | Thu tiền đơn có ≥ 5 hũ *Sữa chua nếp cẩm* trả tiền của khách thường (đang `x/5`) | Thẻ tích điểm **+1 lần** (tối đa `4/5`); ghi `customer_loyalty_ledgers` loại `EARN` | ☐ |
| `UAT-16-03` | Shipper SG | Thu tiền **đơn thứ 5** (đơn ở `UAT-09-05`, khách đang `4/5`, có 2 hũ tặng) | Ghi cặp `EARN +1` + `REDEEM -5`, thẻ về **`0/5`**; thông báo hoàn tất có tặng 2 hũ | ☐ |
| `UAT-16-04` | Shipper SG | Thử thu tiền lại đơn vừa `PAID` | Bị chặn `409 BIZ-008` ("Đơn hàng này đã được thu tiền trước đó.") | ☐ |
| `UAT-16-05` | Bếp SG | Trên đơn `SELF_PICKUP` (`READY_FOR_DELIVERY` tại `SG`) → chọn phương thức + số tiền → thu tiền | Thành công: `PAID` + `COMPLETED`, tích điểm đúng luật | ☐ |
| `UAT-16-06` | Bếp SG | Cố thu tiền đơn `INTERNAL_BIKE` (giao tận nơi) | Bị chặn `403 AUTH-002` (Bếp chỉ thu đơn Khách tự ghé lấy) | ☐ |
| `UAT-16-07` | Sale / Kế toán | Cố gọi thu tiền (`POST /api/orders/:id/payments`) | Bị chặn `403 AUTH-002` | ☐ |

### 2.8 `UC-32` — Báo cáo Lãi lỗ (`SCR-09 · /bao-cao`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-32-01` | Admin / Kế toán | Vào `/bao-cao` → chọn kỳ (VD từ ngày đầu tháng đến hôm nay) → bấm **Xem báo cáo** | Hiển thị 3 khối tách biệt **Sài Gòn**, **Bảo Lộc**, **Tổng hợp** (`Doanh thu thực thu − Giá vốn & nguyên liệu`), kèm banner cảnh báo **E4** (chi phí Bản sau mặc định `0đ`) | ☐ |
| `UAT-32-02` | Admin / Kế toán | Đối chiếu delta trước–sau 1 đơn vừa thu tiền ở `UAT-16-01` (ghi lại số trước khi thu → thu tiền → tải lại báo cáo) | `Doanh thu thực thu` tăng đúng bằng số tiền đơn; `Giá vốn` tăng đúng bằng giá vốn lô FEFO đã xuất; `Lợi nhuận ròng` = hiệu hai số | ☐ |
| `UAT-32-03` | Admin / Kế toán | Bấm **Xuất CSV** và **Xuất PDF** | Tải về tệp `bao-cao-lai-lo-<from>_<to>.csv` / `.pdf`; mở được, tiếng Việt có dấu hiển thị đúng, số liệu khớp trên màn hình; ghi `audit_logs.REPORT_EXPORTED` | ☐ |
| `UAT-32-04` | Admin / Kế toán | Chọn `Từ ngày > Đến ngày` → bấm **Xem báo cáo** | Báo lỗi `422 VAL-005` ("Khoảng thời gian không hợp lệ…") | ☐ |
| `UAT-32-05` | Sale / Bếp / Shipper | Truy cập trực tiếp `/bao-cao` | Menu ẩn; bị chặn `403 AUTH-002` | ☐ |
| `UAT-32-06` | Kế toán | Thử bất kỳ thao tác ghi (tạo/sửa SP, tạo mẻ, sửa đơn) | Tất cả bị chặn `403 AUTH-002`; số liệu không đổi | ☐ |

---

## 3. Phiếu tổng hợp & ký duyệt UAT `v1.0.0`

| | |
|---|---|
| **Ngày chạy UAT** | `21 / 12 / 2026` |
| **Môi trường** | `staging (https://staging.nhungcogai.com) — commit 2f03c48 (PR #27)` |
| **Người kiểm thử** | `Chủ dự án (kiểm thử thực tế trên điện thoại qua 6 lượt, phủ trọn 8/8 UC Must)` |
| **Tổng số test case** | **57** (`UC-01`: 6 · `UC-02`: 6 · `UC-04`: 6 · `UC-06`: 5 · `UC-09`: 12 · `UC-14`: 9 · `UC-16`: 7 · `UC-32`: 6) |
| **Kết quả** | `6/6 lượt Đạt (UC-01, UC-02, UC-04 lô SG-20261221-01, UC-06, UC-09 đơn #ORD-SG-20261221-001 + POS 18.000đ, UC-14, UC-16 45.000đ, UC-32 63.000đ + CSV/PDF) · Lỗi còn mở: 0` |
| **Lỗi chặn (blocker)** | `Không có (2 lỗi nhỏ phát hiện lúc UAT — che địa chỉ chi tiết cho Bếp ở maskAddress và menu POS còn comingSoon: true — đã vá tại PR #27 / 2f03c48 và kiểm lại Đạt trên điện thoại)` |
| **Kết luận** | ☑ **Đạt** — đủ điều kiện gắn tag `v1.0.0` · ☐ **Chưa đạt** — cần sửa và chạy lại |

> **Quy tắc:** Bất kỳ test case nào ở cột `Kết quả` là **Lỗi** thuộc luồng chính (tạo đơn, xuất FEFO, thu tiền, phân quyền `403`) ⇒ **Chưa đạt**, không gắn tag `v1.0.0` cho đến khi sửa và kiểm lại.
