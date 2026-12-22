# Kịch bản UAT `v1.2.0` & `v1.3.0` — Những Cô Gái (Chăm sóc khách hàng & Quản lý khách hàng · 4 Use Case)

> **Mục tiêu:** kiểm thử chấp nhận người dùng (UAT) đầy đủ 2 cụm tính năng mới (`v1.2.0` — `UC-25`, `UC-26`; `v1.3.0` — `UC-35`, `UC-36`) trước khi triển khai `v1.3.0` lên Production.
> **Môi trường:** Staging (`https://staging.nhungcogai.com`) — commit `052a863` (đủ 6 migration `001`–`006`, 25 bảng).
> **Dữ liệu:** giả lập / ẩn danh — **TUYỆT ĐỐI không nhập SĐT, họ tên, địa chỉ hay đơn hàng thật của khách** (Nghị định 13/2023/NĐ-CP).
> **Nguồn đối chiếu:** [usecase/use-case.md](usecase/use-case.md) · [man-hinh.md](man-hinh.md) · [phan-quyen.md](phan-quyen.md) · [bang-ma-loi.md](bang-ma-loi.md)

---

## 0. Chuẩn bị trước khi bắt đầu

1. **Kiểm tra Staging sống & đủ schema:**
   - `curl -fsS "https://staging.nhungcogai.com/api/health?check_db=true"` → `200` (`database: "up"`).
   - Xác nhận đủ 6 migration (`001`–`006`) và 25 bảng trong `schema_migrations` / `public` (đã kiểm chứng ngày `22/12/2026`).
2. **Lưu ý tồn kho khả dụng:** trước khi test luồng hoàn tất đơn sinh nhắc chăm sóc (`UC-25`), kiểm tra `/ton-kho` còn lô còn hạn hay không. Nếu lô seed đã hết hạn, chạy trước `UC-04` (nhập mẻ nấu mới) tại chi nhánh `SG` để tránh lỗi `409 BIZ-004` khi tạo đơn.
3. **Chuẩn bị sẵn dữ liệu thử giả lập:**
   - 3–4 số điện thoại giả lập chưa có trong DB (VD `0900222111`, `0900222112`, `0900222113`, `0900222114`).
   - 1 tệp CSV mẫu tải từ nút `Tải file mẫu` trên modal `Nhập từ CSV/Excel` (UTF-8 BOM, 11 cột).
   - 2 phiên trình duyệt khác nhau (cửa sổ thường + cửa sổ ẩn danh) để kiểm tra đồng thời `Admin` và `Sale & CSKH` / vai trò bị chặn.
4. **Ghi chú trạng thái smoke check chỉ đọc (22/12/2026, `052a863`):** đã xác nhận `/cham-soc-khach-hang`, `/khach-hang` (6 bản ghi), `/khach-hang/4` (Hồ sơ 360° Chị Hương) và modal `Nhập từ CSV/Excel` mở/đóng bình thường, 0 lỗi `[APP-000]`/Console/HTTP >= 400. Các thao tác ghi dữ liệu bên dưới chưa chạy.

### Tài khoản seed theo vai trò

> Mật khẩu lấy từ tài liệu seed nội bộ trên VPS staging (không ghi vào tài liệu này).

| Username | Chức vụ | Phạm vi chi nhánh | Màn hình liên quan |
|---|---|---|---|
| `admin@nhungcogai.local` | Chủ shop (Admin) | Toàn hệ thống (`GLOBAL`) | `/cham-soc-khach-hang`, `/khach-hang`, `/khach-hang/[id]` |
| `sale.sg@nhungcogai.local` | Sale & CSKH | Sài Gòn (`SG`) | `/cham-soc-khach-hang`, `/khach-hang` |
| `sale.bl@nhungcogai.local` | Sale & CSKH | Bảo Lộc (`BL`) | `/cham-soc-khach-hang`, `/khach-hang` |
| `bep.sg@nhungcogai.local` | Vận hành chi nhánh (Bếp & Kho) | Sài Gòn (`SG`) | Bị chặn `403 AUTH-002` trên `SCR-15`/`SCR-16` |
| `shipper.sg@nhungcogai.local` | Giao hàng (Shipper nội bộ) | Sài Gòn (`SG`) | Bị chặn `403 AUTH-002` trên `SCR-15`/`SCR-16` |
| `ketoan@nhungcogai.local` | Kế toán (chỉ đọc) | Toàn hệ thống (`GLOBAL`) | Bị chặn `403 AUTH-002` trên `SCR-15`/`SCR-16` |

---

## 1. Ma trận quyền nhanh cho `SCR-15` (`v1.2`) & `SCR-16` (`v1.3`)

| Vai trò | Việc được làm | Việc bị chặn (`403 AUTH-002`) |
|---|---|---|
| **Chủ shop (Admin)** | Xem/tạo/cập nhật kết quả chăm sóc mọi chi nhánh; quản lý hồ sơ khách, tạo khách có `opening_loyalty_stamps`/`has_prior_delivery_history`/`initial_care_due_date`; nhập CSV/Excel (mọi cột); **Ẩn danh khách Cách A** | Không có (mọi thao tác hợp lệ đều được) |
| **Sale & CSKH** | Xem/cập nhật nhắc việc và khách **trong chi nhánh & do mình phụ trách**; tạo/sửa hồ sơ khách trong phạm vi; nhập CSV/Excel cột cơ bản | Không gửi `opening_loyalty_stamps`/`has_prior_delivery_history`/`care_owner_username` người khác/chi nhánh ngoài phạm vi; không sửa khách người khác phụ trách; không gọi ẩn danh khách; thao tác ngoài chi nhánh `SG` (nếu là `sale.sg`) |
| **Vận hành chi nhánh (Bếp & Kho)** | Không truy cập `SCR-15`/`SCR-16` | Chặn hoàn toàn cả 2 màn hình và API tương ứng (`403 AUTH-002` + `AUDIT_DENIED`) |
| **Giao hàng (Shipper nội bộ)** | Không truy cập `SCR-15`/`SCR-16` | Chặn hoàn toàn cả 2 màn hình và API tương ứng (`403 AUTH-002` + `AUDIT_DENIED`) |
| **Kế toán** | Không truy cập `SCR-15`/`SCR-16` (vẫn xem được `/bao-cao` để đối chiếu) | Chặn hoàn toàn cả 2 màn hình và API tương ứng (`403 AUTH-002` + `AUDIT_DENIED`) |

---

## 2. Bộ kịch bản UAT theo 4 Use Case (`v1.2.0` & `v1.3.0`)

### 2.1 `UC-25` — Nhắc gọi khách hàng mua lại (`SCR-15 · /cham-soc-khach-hang`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-25-01` | Sale SG | Vào `/cham-soc-khach-hang`; thử các bộ lọc ưu tiên (`Cần gọi hôm nay`, `Quá hạn chăm sóc`, `Sắp tới`, `Tất cả`), chi nhánh và trạng thái nhắc việc | Tải bình thường, không có `[APP-000]`; lọc đúng dữ liệu trong phạm vi `SG`; nút `Xóa lọc` đặt lại mặc định | ☐ |
| `UAT-25-02` | Sale SG | Tạo đơn combo 10 hộp (giao xe máy hoặc tự ghé lấy), xuất FEFO → thu tiền hoàn tất đơn | Tự sinh đúng 1 lịch nhắc mua lại cách ngày hoàn tất **+5 ngày**, gán người phụ trách = Sale SG; hiển thị đúng trên `SCR-15` | ☐ |
| `UAT-25-03` | Sale SG | Lặp lại với đơn combo 20 hộp (+7 ngày) và đơn lẻ 2 hộp (+3 ngày) | Ngày nhắc mua lại sinh đúng theo số hộp (+7 ngày và +3 ngày) | ☐ |
| `UAT-25-04` | Sale SG | Khách A đã có lịch nhắc sắp tới → tạo và hoàn tất một đơn combo 10 hộp mới trước ngày hẹn | Lịch nhắc cũ không còn hiển thị (`SUPERSEDED`), danh sách chỉ còn lịch nhắc mới (+5 ngày từ ngày đơn mới) | ☐ |
| `UAT-25-05` | Admin | Bật cờ gói tháng `Đang hoạt động` (`has_active_monthly_plan = true`) cho khách B rồi hoàn tất đơn cho khách B | Danh sách nhắc mua lại **không** tạo mục nào cho khách B | ☐ |
| `UAT-25-06` | Sale SG khác / Sale BL | Đăng nhập `sale.sg` (không phụ trách khách A) hoặc `sale.bl` → mở `/cham-soc-khach-hang`; thử gọi trực tiếp đường dẫn chi tiết nhắc việc của khách A | Không hiển thị nhắc việc ngoài phạm vi / không phụ trách; gọi trực tiếp API nhắc việc ngoài phạm vi → `403 AUTH-002` | ☐ |
| `UAT-25-07` | Bếp / Shipper / Kế toán | Đăng nhập lần lượt `bep.sg`, `shipper.sg`, `ketoan` → truy cập trực tiếp `/cham-soc-khach-hang` | Menu ẩn; truy cập trực tiếp hiển thị lỗi `403 AUTH-002`, không hiển thị danh sách nhắc việc | ☐ |

### 2.2 `UC-26` — Cập nhật kết quả chăm sóc khách hàng (`SCR-15 · /cham-soc-khach-hang`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-26-01` | Sale SG (phụ trách) | Mở nhắc việc `PENDING` → chọn kết quả `Khách đặt mua lại` → lưu | Nhắc việc chuyển `Đã hoàn thành`; màn hình hiển thị nút tạo đơn mới với thông tin khách điền sẵn | ☐ |
| `UAT-26-02` | Sale SG (phụ trách) | Mở nhắc việc `PENDING` → chọn `Khách báo vẫn còn hàng`, giữ nguyên ngày gọi lại mặc định → lưu | Nhắc việc cũ chuyển `Đã hoàn thành`; danh sách có nhắc việc mới cách **+2 ngày** (hoặc đúng mốc đã chọn) | ☐ |
| `UAT-26-03` | Sale SG (phụ trách) | Chọn `Khách báo vẫn còn hàng` nhưng xóa trống ngày gọi lại → bấm lưu | Hiển thị lỗi tại trường ngày gọi lại (`VAL-001`/`VAL-004`); không tạo lịch nhắc mới | ☐ |
| `UAT-26-04` | Sale SG (phụ trách) | Chọn `Không hợp khẩu vị`, nhập lý do (VD `chua quá`) → lưu; sau đó thử chọn lại nhưng bỏ trống lý do → lưu | Có lý do: hồ sơ khách đổi trạng thái `Tạm dừng nhắc` (`PAUSED`) và không còn sinh nhắc mới; thiếu lý do: bị chặn lưu, trạng thái không đổi | ☐ |
| `UAT-26-05` | Sale SG (phụ trách) | Chọn kết quả `Không liên lạc được` (nếu có tùy chọn hẹn gọi lại) → lưu; sau đó với khách đang `Tạm dừng nhắc`, dùng chức năng mở lại nhắc (`RESUME`) nếu có trên hồ sơ | Ghi nhận lịch sử đúng; khi mở lại nhắc, khách về `Đang chăm sóc` và có thể nhận nhắc mới | ☐ |
| `UAT-26-06` | Admin | Mở nhắc việc có ngày hẹn đã qua mà chưa cập nhật (VD nhắc của hôm qua) | Hiển thị nhãn `Quá hạn chăm sóc` trong danh sách | ☐ |
| `UAT-26-07` | Admin / Sale SG (phụ trách) | Mở Hồ sơ khách 360° → tab `Lịch sử chăm sóc` | Hiển thị đầy đủ lịch sử các lần chăm sóc: ngày gọi, người gọi, kết quả, ghi chú | ☐ |
| `UAT-26-08` | Bếp / Sale không phụ trách | Tài khoản Bếp cố ghi kết quả chăm sóc; tài khoản Sale SG không phụ trách khách A cố ghi kết quả cho khách A | Bị từ chối `403 AUTH-002`; lịch sử chăm sóc của khách không thay đổi | ☐ |

### 2.3 `UC-35` — Quản lý hồ sơ & danh sách khách hàng (`SCR-16 · /khach-hang`, `/khach-hang/[id]`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-35-01` | Admin / Sale SG | Vào `/khach-hang` → xem phân trang & 4 chỉ số động (`Tổng đơn`, `Tổng hộp`, `Tổng chi tiêu`, `Ngày mua gần nhất`); thử các bộ lọc (chi nhánh, nguồn khách, nhãn, trạng thái chăm sóc, lâu chưa mua, tìm tên/SĐT); mở `/don-hang/tao` gõ ≥ 3 ký tự để tra cứu nhanh khách | Danh sách hiển thị đúng theo `meta` phân trang và chỉ số từ đơn `COMPLETED`; bộ lọc hoạt động đúng; tra cứu nhanh `GET /api/customers?q=...` vẫn giới hạn tối đa 5 khách và `q ≥ 3` ký tự, hiển thị ghi chú khách nếu có | ☐ |
| `UAT-35-02` | Sale SG | Bấm `+ Thêm khách hàng` → nhập SĐT giả lập `0900222111`, tên, nguồn khách, nhãn (≤ 5), ghi chú (≤ 500 ký tự), không chọn chi nhánh → lưu | Tự gán chi nhánh `Sài Gòn` (`SG`), lưu thành công, ghi `audit_logs.CUSTOMER_CREATED`; khách mới hiển thị trên danh sách | ☐ |
| `UAT-35-03` | Admin / Sale SG | Thử tạo khách mới trùng SĐT `0900222111` đã tồn tại | Bị chặn `409 BIZ-018` kèm gợi ý mở hồ sơ khách hiện có; không tạo bản ghi trùng | ☐ |
| `UAT-35-04` | Admin | Tạo khách `0900222112` với `has_prior_delivery_history = true`; tạo khách `0900222113` với `false`; lần lượt tạo đơn giao xe máy (`INTERNAL_BIKE`) đầu tiên cho cả 2 khách | Khách `true` **không** được tự gắn `Freeship đơn đầu`; khách `false` vẫn được gắn `Freeship đơn đầu` như bình thường | ☐ |
| `UAT-35-05` | Admin / Sale SG | Admin tạo khách với `opening_loyalty_stamps = 3` và lý do hợp lệ; sau đó Sale SG thử tạo khách gửi trường `opening_loyalty_stamps` | Admin: lưu `loyalty_stamp_count = 3`, ghi 1 dòng `customer_loyalty_ledgers` (`OPENING_BALANCE`, `+3`) và `audit_logs.LOYALTY_OPENING_BALANCE`; Sale SG: bị từ chối `403 AUTH-002` + `AUDIT_DENIED` | ☐ |
| `UAT-35-06` | Admin | Tạo khách với `initial_care_due_date` hợp lệ | Tự sinh nhắc gọi đầu tiên (`source_order_id = NULL`) và hiển thị trên `/cham-soc-khach-hang` cho đúng người phụ trách | ☐ |
| `UAT-35-07` | Sale SG (phụ trách) | Mở Hồ sơ 360° của khách do mình phụ trách → kiểm tra 3 tab `Đơn hàng` / `Thẻ tích điểm` / `Lịch sử chăm sóc`; bấm `Sửa hồ sơ`, cập nhật ghi chú/nhãn → lưu | 3 tab hiển thị đầy đủ; sửa hồ sơ lưu thành công, dữ liệu cập nhật ngay trên trang | ☐ |
| `UAT-35-08` | Sale không phụ trách / Sale BL / Bếp / Shipper / Kế toán | Sale SG Y (không phụ trách khách A) hoặc `sale.bl` cố sửa hồ sơ khách A (`PATCH /api/customers/:id`); 3 vai trò Bếp/Shipper/Kế toán truy cập `/khach-hang` | Bị từ chối `403 AUTH-002` + `AUDIT_DENIED`; không trả/không hiển thị dữ liệu khách ngoài phạm vi | ☐ |

### 2.4 `UC-36` — Nhập danh sách khách hàng sẵn có & Ẩn danh khách Cách A (`SCR-16`)

| Mã TC | Vai trò | Các bước bấm thử | Kết quả mong đợi | Kết quả (Đạt/Lỗi) |
|---|---|---|---|---|
| `UAT-36-01` | Admin / Sale SG | Vào `/khach-hang` → bấm `Nhập từ CSV/Excel` → bấm tải file mẫu CSV | Tải được tệp mẫu UTF-8 BOM đủ 11 cột (`phone`, `full_name`, `default_address`, `primary_branch_id`, `care_owner_username`, `source_channel`, `tags`, `note`, `has_prior_delivery_history`, `opening_loyalty_stamps`, `opening_loyalty_reason`) kèm 1 dòng ví dụ | ☐ |
| `UAT-36-02` | Admin | Chuẩn bị CSV gồm 3 dòng hợp lệ mới (SĐT giả lập `0900222114`, `0900222115`, `0900222116`) + 1 dòng trùng SĐT khách cũ đang thiếu ghi chú; tải lên để `PREVIEW` | Bảng xem trước báo đúng số dòng hợp lệ / trùng SĐT / lỗi (nếu có) trước khi commit | ☐ |
| `UAT-36-03` | Admin | Chọn chiến lược trùng `FILL_EMPTY` → bấm `COMMIT` | Tạo đúng 3 khách mới; khách trùng chỉ được điền bổ sung các trường đang trống, **không ghi đè** đơn hàng/điểm tích/trạng thái chăm sóc; ghi `audit_logs.CUSTOMER_IMPORTED` | ☐ |
| `UAT-36-04` | Admin | Thử import tệp rỗng, tệp chỉ có dòng lỗi (không có dòng hợp lệ nào) hoặc tệp > 500 dòng → chạy `COMMIT` | Bị chặn `422 BIZ-019`; không tạo bản ghi nào | ☐ |
| `UAT-36-05` | Sale SG | Tải CSV có điền cột `opening_loyalty_stamps` (hoặc `has_prior_delivery_history`) → chạy `PREVIEW`/`COMMIT` | Bị từ chối `403 AUTH-002` + `AUDIT_DENIED`; không lưu dữ liệu | ☐ |
| `UAT-36-06` | Admin | Mở Hồ sơ 360° của một khách đã có 2 đơn hoàn tất (VD khách `4` — Chị Hương hoặc khách thử nghiệm có đơn) → ghi lại doanh thu `UC-32` tại `/bao-cao` → bấm `Ẩn danh khách`, thử bỏ trống lý do → lưu, sau đó nhập lý do hợp lệ → xác nhận; thử bấm `Sửa hồ sơ` hoặc `Ẩn danh khách` lần 2 | Thiếu lý do: `422 BIZ-010`; có lý do: hồ sơ đổi tên `"Khách đã ẩn danh"`, xóa SĐT/địa chỉ/ghi chú/nhãn, `is_anonymized = true`, đóng mọi nhắc `PENDING`, ghi `audit_logs.CUSTOMER_ANONYMIZED`; **2 đơn cũ và doanh thu `/bao-cao` (`UC-32`) giữ nguyên không lệch**; thử sửa/ẩn danh lại → `409 BIZ-018` | ☐ |
| `UAT-36-07` | Sale SG / vai trò khác | Đăng nhập `sale.sg` → mở hồ sơ khách → kiểm tra nút `Ẩn danh khách` bị ẩn; thử gọi trực tiếp `POST /api/customers/:id/anonymize` (hoặc dùng DevTools/API client) | Bị từ chối `403 AUTH-002` + `AUDIT_DENIED`; khách không bị ẩn danh | ☐ |

---

## 3. Phiếu tổng hợp & ký duyệt UAT `v1.2.0` & `v1.3.0`

| | |
|---|---|
| **Ngày chạy UAT** | `___ / ___ / 2026` |
| **Môi trường** | `staging (https://staging.nhungcogai.com) — commit 052a863` |
| **Người kiểm thử** | `________________________` |
| **Tổng số test case** | **30** (`UC-25`: 7 · `UC-26`: 8 · `UC-35`: 8 · `UC-36`: 7) |
| **Smoke check trước đó (chỉ đọc)** | `22/12/2026 — Đạt: /cham-soc-khach-hang (0 bản ghi, lọc OK), /khach-hang (6 bản ghi, modal CSV mở/đóng OK), /khach-hang/4 (Hồ sơ 360° đủ 3 tab), 0 lỗi Console/HTTP >= 400` |
| **Kết quả full UAT** | ☐ **Đạt** — đủ điều kiện deploy `v1.3.0` lên Production · ☐ **Chưa đạt** — cần sửa và chạy lại |
| **Lỗi chặn (blocker)** | `________________________` |
| **Kết luận** | ☐ **Đạt** · ☐ **Chưa đạt** |

> **Quy tắc:** Bất kỳ test case nào ở cột `Kết quả` là **Lỗi** thuộc luồng chính (tạo/sửa khách, nhập CSV, ẩn danh giữ nguyên doanh thu `UC-32`, cập nhật chăm sóc, phân quyền `403 AUTH-002`) ⇒ **Chưa đạt**, không deploy `v1.3.0` lên Production cho đến khi sửa và kiểm lại.
