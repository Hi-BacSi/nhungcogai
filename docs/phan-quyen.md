# Ma trận Phân quyền — Những Cô Gái (v1.0 + v1.1 + v1.2 + v1.3 + v1.4 + v1.5 + v1.6 + v1.7 + UC-35 Mức 2)

> **Nguồn sự thật về "ai được làm gì, trên dữ liệu nào"** cho **8 Use Case BẢN ĐẦU (Must)**
> theo [pham-vi.md](usecase/pham-vi.md): `UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`,
> `UC-16`, `UC-32` — mở rộng cho **Phạm vi v1.1** (`UC-07`, `UC-31`, `UC-29`, `UC-30`),
> **v1.2** (`UC-25`, `UC-26`), **v1.3** (`UC-35`, `UC-36`), **v1.4** (`UC-37`), **v1.5** (`UC-33`),
> **v1.7** (`UC-38`, `UC-39`), **danh mục nhãn dùng chung `customer_tags` (`UC-35` Mức 2)** và
> log nền `UC-34` (ghi `audit_logs` ở tầng service, **không** có API đọc/sửa/xóa nhật ký).
>
> Tài liệu này không định nghĩa lại luật nghiệp vụ; nó **ánh xạ** luật đã chốt ở
> [usecase/use-case.md](usecase/use-case.md) và [usecase/nghiep-vu.md](usecase/nghiep-vu.md)
> thành ma trận kiểm tra được ở tầng `src/api`.

| | |
|---|---|
| **Phiên bản** | v1.0 + v1.1..v1.7 + UC-35 Mức 2 |
| **Cập nhật lần cuối** | 2026-12-29 |
| **Phạm vi** | 8 UC Must + 4 UC v1.1 + 2 UC v1.2 + 2 UC v1.3 (`UC-35`, `UC-36`) + 1 UC v1.4 + 1 UC v1.5 + 2 UC v1.7 + danh mục nhãn `customer_tags` + log nền `UC-34` |
| **Liên quan** | [use-case.md](usecase/use-case.md) · [nghiep-vu.md](usecase/nghiep-vu.md) · [man-hinh.md](man-hinh.md) · [bang-ma-loi.md](bang-ma-loi.md) · [database/so-do.md](database/so-do.md) · [ADR 001](adr/001-chon-cong-nghe.md) · [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md) |

---

## 1. Nguyên tắc bắt buộc

1. **Một nơi kiểm quyền duy nhất:** mọi kiểm tra phân quyền chạy ở `src/api` — middleware
   **AuthN** (xác thực Access JWT trong cookie `HttpOnly` + trạng thái khóa/thu hồi tài khoản) rồi **AuthZ 2 trục**
   (`Chức vụ (Role)` × `Phạm vi chi nhánh (Branch Scope)`) **trước khi** chạm tầng service.
   `src/web` chỉ ẩn/hiện menu cho tiện dụng, **không** quyết định quyền.
2. **Vi phạm = `AUTH-002` (`403`):** không trả dữ liệu, dùng đúng khuôn phẳng của
   [bang-ma-loi.md](bang-ma-loi.md) v1.2:

   ```json
   {
     "code": "AUTH-002",
     "message": "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
     "details": []
   }
   ```

   Đồng thời ghi **append-only** 1 dòng `audit_logs` với `action_type = 'AUTH_DENIED'`
   (điền `actor_user_id`, `branch_id` nếu xác định được, `entity_type`, `entity_id`).
3. **Multi-role = OR, phạm vi = AND:** một tài khoản kiêm nhiệm nhiều chức vụ
   ([`user_branch_roles`](database/so-do.md#34-user_branch_roles--bảng-trung-gian-phân-quyền-2-trục-users--roles--branches))
   được hợp nhất quyền theo phép **OR** trên từng endpoint — nhưng mỗi chức vụ chỉ có hiệu lực
   **đúng trong phạm vi chi nhánh gắn với nó**. Ví dụ founder mang `ADMIN` (`GLOBAL`) +
   `BRANCH_OPS` (Sài Gòn) + `SHIPPER` (Sài Gòn): thao tác mẻ nấu ở Bảo Lộc vẫn bị `AUTH-002`
   nếu không có nhánh nào cấp quyền `BRANCH_OPS` cho Bảo Lộc.
4. **Đúng 3 giá trị trong mọi ô của ma trận** (không thêm chú thích vào trong ô):

   | Giá trị | Nghĩa kỹ thuật ở `src/api` |
   |---|---|
   | `Được` | Qua cổng AuthZ; không lọc thêm dòng dữ liệu nào theo chủ sở hữu |
   | `Không (trả 403)` | Bị chặn ngay ở AuthZ → `AUTH-002` + `audit_logs.AUTH_DENIED` |
   | `Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu)` | Qua cổng AuthZ **nhưng** service bắt buộc thêm điều kiện lọc theo `branch_id` / `assigned_shipper_user_id`; bản ghi ngoài phạm vi trả `AUTH-002` và không lộ dữ liệu |

   > Ô `Chỉ bản ghi của mình …` **không** đồng nghĩa "chỉ dữ liệu mình tạo": nội dung lọc cụ thể
   > của từng vai trò nằm ở **Mục 3**.

5. **Nhật ký thao tác nhạy cảm (`UC-34`)** luôn ghi nền ở tầng service cho: đổi giá bán/giá vốn/cấu
   hình combo (`UC-02`), hủy đơn đã thu tiền (`UC-09`), ghi đè freeship (`UC-09`), xuất/nhập hoàn
   kho FEFO (`UC-14`), truy cập bị từ chối (`AUTH-002`). Bảng `audit_logs` là **append-only**
   (`CHECK (deleted_at IS NULL)`) — không endpoint nào ở v1.0 được đọc/sửa/xóa.

---

## 2. Ma trận phân quyền 2 chiều (8 UC Must × 5 chức vụ)

> 5 chức vụ lấy nguyên văn từ [nghiep-vu.md Mục 1.0](usecase/nghiep-vu.md): **Chủ shop (Admin)**,
> **Sale & CSKH**, **Vận hành chi nhánh (Bếp & Kho)**, **Giao hàng (Shipper nội bộ)**, **Kế toán**.
> Cột **Chức năng / Endpoint dự kiến** là hợp đồng dự kiến — chi tiết payload/response sẽ chốt ở
> [api.md](api.md) (Bước 3.3b), **không** đổi quyền đã chốt tại đây.

### 2.1 `UC-01` — Đăng nhập & phiên làm việc

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-01` | Đăng nhập (`POST /api/auth/login`) | Được | Được | Được | Được | Được |
| `UC-01` | Đăng xuất (`POST /api/auth/logout`) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-01` | Xem phiên & bộ quyền hiện tại (`GET /api/auth/me`) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-01` | Lấy danh sách chi nhánh được phép (`GET /api/branches`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |

### 2.2 `UC-02` — Sản phẩm & Combo

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-02` | Xem danh mục sản phẩm & combo (`GET /api/products` — `SCR-02`) | Được | Được | Không (trả 403) | Không (trả 403) | Được |
| `UC-02` | Danh sách SP rút gọn cho ô chọn (`GET /api/products/options` — chỉ `id`, `name`, `shelf_life_days`) | Được | Được | Được | Không (trả 403) | Được |
| `UC-02` | Tạo sản phẩm (`POST /api/products`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-02` | Cập nhật sản phẩm / giá bán / giá vốn (`PATCH /api/products/:id`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-02` | Đổi trạng thái Đang bán / Ngưng bán (`PATCH /api/products/:id/status`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-02` | Tạo cấu hình combo (`POST /api/products/:id/combos`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-02` | Cập nhật cấu hình combo (`PATCH /api/combos/:id`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.3 `UC-04` & `UC-06` — Mẻ nấu, Tồn kho tủ lạnh FEFO

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-04` | Xem lịch sử mẻ nấu (`GET /api/batches` — `SCR-03`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-04` | Ghi nhận mẻ nấu & nhập lô (`POST /api/batches`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-06` | Xem tồn kho tủ lạnh theo lô FEFO (`GET /api/inventory/batches` — `SCR-04`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |

### 2.4 `UC-09` — Tạo, cập nhật, hủy đơn hàng

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-09` | Tra cứu khách theo SĐT, lịch sử mua hàng & thẻ tích điểm (`GET /api/customers` — `SCR-06`) | Được | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-09` | Xem danh sách đơn hàng (`GET /api/orders` — `SCR-05`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-09` | Xem chi tiết đơn hàng (`GET /api/orders/:id` — `SCR-07`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-09` | Tạo đơn hàng mới (`POST /api/orders` — `SCR-06`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-09` | Bán nhanh tại quầy — tạo đơn `SELF_PICKUP`, xuất kho FEFO và thu tiền trong **1 giao dịch** (`POST /api/orders/counter-sales` — `SCR-10`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-09` | Cập nhật đơn hàng chưa khóa (`PATCH /api/orders/:id`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-09` | Duyệt ghi đè Freeship đơn đầu (`POST /api/orders/:id/override-freeship`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-09` | Hủy đơn chưa thu tiền (`POST /api/orders/:id/cancel` khi `payment_status = 'UNPAID'`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-09` | Hủy đơn đã thu tiền (`POST /api/orders/:id/cancel` khi `payment_status = 'PAID'`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.5 `UC-14` — Soạn & giao đơn hàng

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-14` | Nhận soạn đơn, chống soạn trùng (`POST /api/orders/:id/claim-prep`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-14` | Xuất kho FEFO → Sẵn sàng giao & phân công Shipper (`POST /api/orders/:id/allocate-fefo`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-14` | Xem danh sách đơn giao & chờ thu tiền (`GET /api/deliveries` — `SCR-08`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-14` | Bắt đầu giao (`POST /api/orders/:id/start-delivery`) | Được | Không (trả 403) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) |
| `UC-14` | Báo giao thất bại (`POST /api/orders/:id/fail-delivery`) | Được | Không (trả 403) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) |
| `UC-14` | Xác nhận nhập hoàn hàng lại tủ (`POST /api/orders/:id/restock` — `RETURN_RESTOCK`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |

### 2.6 `UC-16` — Thu tiền đơn hàng

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-16` | Xác nhận thu tiền & Hoàn tất đơn (`POST /api/orders/:id/payments`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) |

### 2.7 `UC-32` — Báo cáo lãi lỗ

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-32` | Xem báo cáo lãi lỗ Sài Gòn / Bảo Lộc / Tổng (`GET /api/reports/pnl` — `SCR-09`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-32` | Xuất báo cáo lãi lỗ CSV/PDF (`GET /api/reports/pnl/exports`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |

### 2.9 `UC-31` — Theo dõi thu chi quỹ chi nhánh *(v1.1 · mở rộng Mức 2)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-31` | Xem tổng hợp số dư quỹ (`GET /api/cashbook/summary` — `SCR-12`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-31` | Xem danh sách dòng tiền sổ quỹ (`GET /api/cashbook/entries` — `SCR-12`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-31` | Nhập số dư đầu kỳ / bù trừ sổ quỹ (`POST /api/cashbook/opening-balances` — `SCR-12`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-31` | Xem danh sách phiếu nộp tiền thu hộ (`GET /api/cod-remittances` — `SCR-12`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-31` | Ghi nhận nộp tiền thu hộ (`POST /api/cod-remittances` — `SCR-12`) | Được | Không (trả 403) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) |

### 2.10 `UC-29` — Ghi nhận chi phí vận hành chi nhánh *(v1.1 · mở rộng Mức 2)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-29` | Xem danh sách phiếu chi vận hành (`GET /api/operating-expenses` — `SCR-13`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-29` | Lập phiếu chi vận hành (`POST /api/operating-expenses` — `SCR-13`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-29` | Duyệt phiếu chi vận hành (`POST /api/operating-expenses/:id/approve`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-29` | Từ chối phiếu chi vận hành (`POST /api/operating-expenses/:id/reject`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-29` | Sửa phiếu chi vận hành ở mọi trạng thái, không giới hạn thời gian (`PATCH /api/operating-expenses/:id` — `SCR-13`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-29` | Xóa mềm phiếu chi vận hành ở mọi trạng thái, không giới hạn thời gian (`DELETE /api/operating-expenses/:id` — `SCR-13`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.12 `UC-25` — Nhắc gọi khách hàng mua lại *(v1.2)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-25` | Xem danh sách nhắc gọi khách mua lại (`GET /api/care-reminders` — `SCR-15`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-25` | Xem chi tiết nhắc việc & lịch sử đơn gần nhất (`GET /api/care-reminders/:id`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.13 `UC-26` — Cập nhật kết quả chăm sóc khách hàng *(v1.2)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-26` | Cập nhật kết quả chăm sóc khách hàng (`POST /api/care-reminders/:id/outcomes`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-26` | Xem hồ sơ & lịch sử chăm sóc khách hàng (`GET /api/customers/:id/care-history`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-26` | Thêm ghi chú bổ sung chăm sóc khách (`POST /api/customers/:id/care-notes`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-26` | Bật lại chăm sóc khách (`POST /api/customers/:id/resume-care`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.14 `UC-35` & `UC-36` — Quản lý khách hàng *(v1.3)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-35` | Xem danh sách khách hàng phân trang (`GET /api/customers/directory` — `SCR-16`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-35` | Lấy danh sách nhân sự có thể phụ trách khách (`GET /api/customers/care-owners` — `SCR-16`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-35` | Tạo hồ sơ khách hàng mới (`POST /api/customers`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-35` | Xem Hồ sơ khách 360° (`GET /api/customers/:id` — `SCR-16`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-35` | Cập nhật hồ sơ khách hàng (`PATCH /api/customers/:id`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-36` | Ẩn danh khách hàng Cách A (`POST /api/customers/:id/anonymize`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-36` | Tải file CSV mẫu nhập khách hàng (`GET /api/customers/import-template`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-36` | Xem trước & lưu nạp danh sách khách sẵn có (`POST /api/customers/imports`) | Được | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-35` | Xem danh mục nhãn khách hàng dùng chung (`GET /api/customer-tags` — `SCR-16`) | Được | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-35` | Tạo nhãn khách hàng dùng chung (`POST /api/customer-tags` — `SCR-16`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-35` | Sửa tên / bật-tắt Ngưng dùng nhãn khách hàng (`PATCH /api/customer-tags/:id` — `SCR-16`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.15 `UC-37` — Nhập tay đơn hàng lịch sử *(v1.4)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-37` | Nhập tay đơn hàng lịch sử (`POST /api/orders/historical` — `SCR-17`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.16 `UC-33` — Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ *(v1.5)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-33` | Xem danh sách tài khoản nhân sự (`GET /api/users` — `SCR-18`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-33` | Lấy danh mục chức vụ chuẩn (`GET /api/users/roles` — `SCR-18`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-33` | Xem chi tiết tài khoản & bộ quyền (`GET /api/users/:id` — `SCR-18`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-33` | Tạo tài khoản nhân sự mới & gán chức vụ (`POST /api/users`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-33` | Cập nhật thông tin & phân quyền chức vụ (`PATCH /api/users/:id`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-33` | Khóa / mở khóa tài khoản nhân sự (`PATCH /api/users/:id/status`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-33` | Đặt lại mật khẩu nhân sự (`POST /api/users/:id/reset-password`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-33` | Thu hồi toàn bộ phiên đang mở của nhân sự (`POST /api/users/:id/revoke-sessions`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

### 2.17 `UC-38` & `UC-39` — Kho nguyên liệu & Định mức công thức *(v1.7)*

| Use Case | Chức năng / Endpoint dự kiến | Chủ shop (Admin) | Sale & CSKH | Vận hành chi nhánh (Bếp & Kho) | Giao hàng (Shipper nội bộ) | Kế toán |
|---|---|---|---|---|---|---|
| `UC-38` | Xem danh mục nguyên liệu (`GET /api/ingredients`) | Được | Không (trả 403) | Được | Không (trả 403) | Được |
| `UC-38` | Tạo/sửa danh mục nguyên liệu (`POST /api/ingredients`, `PATCH /api/ingredients/:id`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |
| `UC-38` | Xem tồn kho & lô nhập nguyên liệu (`GET /api/ingredient-stock`, `GET /api/ingredient-receipts` — `SCR-19`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-38` | Nhập kho nguyên liệu (`POST /api/ingredient-receipts` — `SCR-19`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-38` | Sửa phiếu nhập kho nguyên liệu trong 60 phút / sửa Ghi chú sau 60 phút (`PATCH /api/ingredient-receipts/:id` — `SCR-19`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-38` | Xóa mềm phiếu nhập kho nguyên liệu trong 60 phút (`DELETE /api/ingredient-receipts/:id` — `SCR-19`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-38` | Kiểm kê điều chỉnh tồn nguyên liệu (`POST /api/ingredient-stock/adjustments`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Không (trả 403) |
| `UC-39` | Xem định mức công thức (`GET /api/recipes`, `GET /api/recipes/:id` — `SCR-20`) | Được | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) | Không (trả 403) | Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu) |
| `UC-39` | Tạo/sửa định mức công thức (`POST /api/recipes`, `PATCH /api/recipes/:id` — `SCR-20`) | Được | Không (trả 403) | Không (trả 403) | Không (trả 403) | Không (trả 403) |

---

## 3. Chi tiết kiểm phạm vi dữ liệu (row-level) & lọc trường nhạy cảm (field-level)

> Mỗi ô `Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu)` ở Mục 2 được hiện thực **đúng một**
> quy tắc dưới đây. Thiếu điều kiện lọc = lỗi bảo mật (rò rỉ chéo chi nhánh / chéo shipper).

### 3.1 Chủ shop (Admin)

- Phạm vi bắt buộc `scope_type = 'GLOBAL'` (`roles.is_global_scope_required = true`); mọi endpoint
  đọc/ghi đều `Được`, gộp cả hai chi nhánh hoặc lọc tách theo `branch_id` (`SCR-04`, `SCR-09`).
- Duy nhất được **hủy đơn đã thu tiền** (`UC-09` E9) và **duyệt ghi đè freeship** (`UC-09` E10) —
  cả hai bắt buộc nhập lý do (`BIZ-010` khi thiếu) và ghi `audit_logs`.
- Duy nhất được **nhập tay đơn hàng lịch sử** (`UC-37`, `POST /api/orders/historical`) và **hủy đơn hàng lịch sử** (`POST /api/orders/:id/cancel` kèm lý do bắt buộc `BIZ-010`, không hoàn kho FEFO, không ghi bút toán đảo sổ quỹ), ghi `audit_logs.HISTORICAL_ORDER_CREATED` / `ORDER_PAID_CANCELLED`.
- Duy nhất được **quản trị tài khoản nhân sự và phân quyền** (`UC-33`, `SCR-18`): tạo/cập nhật/khóa-mở khóa tài khoản, đặt lại mật khẩu, thu hồi phiên `user_sessions`, gán multi-role × phạm vi chi nhánh; chặn gỡ chức vụ `ADMIN` cuối cùng, khóa `ADMIN` đang hoạt động cuối cùng hoặc tự khóa chính mình (`409 BIZ-022`); mọi thay đổi (kể cả của chính Admin đang thao tác — `E8`) đều ghi `audit_logs` (`USER_CREATED`, `USER_UPDATED`, `USER_STATUS_CHANGED`, `USER_PASSWORD_RESET`, `USER_SESSIONS_REVOKED`); khóa tài khoản hoặc đặt lại mật khẩu thu hồi ngay toàn bộ phiên đang mở.
- Duy nhất được **nhập số dư đầu kỳ / bù trừ sổ quỹ chi nhánh** (`UC-31`, `POST /api/cashbook/opening-balances`, `source_type = 'OPENING_BALANCE'`): bắt buộc nhập lý do `note` (`422 BIZ-010` khi trống), ghi `audit_logs.CASHBOOK_OPENING_BALANCE`, chặn `OUT` vượt quá số dư kênh hiện tại (`409 BIZ-015`); 4 vai trò còn lại gọi endpoint này trả `403 AUTH-002` + `AUTH_DENIED`; giữ nguyên `E7` chặn sửa tay trực tiếp trên `/api/cashbook/summary` và `/api/cashbook/entries`.
- Duy nhất được **Sửa / Xóa mềm phiếu chi vận hành** (`UC-29`, `PATCH`/`DELETE /api/operating-expenses/:id`) ở mọi trạng thái (`PENDING_APPROVAL`, `APPROVED`, `REJECTED`), **không giới hạn thời gian**; 4 vai trò còn lại (`ACCOUNTANT`, `BRANCH_OPS`, `SALE_CSKH`, `SHIPPER`) trả `403 AUTH-002` + `audit_logs.AUTH_DENIED`; ghi `OPERATING_EXPENSE_UPDATED` / `OPERATING_EXPENSE_DELETED`, và nếu phiếu `APPROVED` dùng `BRANCH_FUND` thì ghi bút toán bù trừ/hoàn quỹ `OPERATING_EXPENSE_REVERSAL` (`source_id = NULL`) kèm kiểm số dư kênh (`409 BIZ-015`) khi phát sinh `OUT` mới.
- Trên `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`: luôn lọc `user_sessions.user_id = req.user.id`.

### 3.2 Sale & CSKH

- **Đơn hàng (`UC-09`)** — theo xác nhận của Chủ dự án ngày 2026-12-14: được **xem/sửa/hủy mọi đơn
  thuộc chi nhánh được gán**, không giới hạn "đơn mình tạo". Điều kiện bắt buộc:
  `orders.branch_id ∈ { chi nhánh mà tài khoản có chức vụ SALE_CSKH }` (hoặc mọi chi nhánh khi
  `scope_type = 'GLOBAL'`). Tạo đơn cho chi nhánh ngoài phạm vi → `AUTH-002` (`UC-09` E12).
- Vẫn bị chặn **hủy đơn đã thu tiền** (`UC-09` E9) và **ghi đè freeship** (`UC-09` E10) — hai thao tác
  này chỉ `Admin`.
- **Tồn kho (`UC-06`)** — chỉ thấy `Tồn khả dụng để bán` và số hộp; ẩn `ingredient_cost_vnd`,
  `unit_ref_cost_vnd`, `unit_actual_cost_vnd`, `batch_allocations.unit_actual_cost_vnd`.
- **Sản phẩm (`UC-02`)** — chỉ thấy `unit_sale_price_vnd`; **ẩn** `unit_ref_cost_vnd` ở
  `GET /api/products` (khớp `UC-02` TC-08).
- **Bán tại quầy (`POST /api/orders/counter-sales` — `SCR-10`)** — endpoint này cần **đồng thời** 2 vai trò `Sale & CSKH` + `Vận hành chi nhánh` trên cùng tài khoản (multi-role) trong đúng phạm vi chi nhánh đang thao tác; tài khoản chỉ có `Sale & CSKH` đơn lẻ → `AUTH-002`. Với khách **vãng lai không SĐT** (`customer_id = NULL`) thì không gọi `/api/customers` và không ghi sổ cái tích điểm.
- **Thẻ tích điểm (`UC-09`)** — được gọi `GET /api/customers?q=...` khi nhân viên nhập
  SĐT **hoặc tên khách** tại `SCR-06`.
  - **Chuẩn hóa tự động (`q`)** trước khi truy vấn: bỏ khoảng trắng, dấu chấm, gạch nối, ngoặc;
    `+84xxxxxxxxx` / `84xxxxxxxxx` → `0xxxxxxxxx`; so khớp tên bằng `LOWER()` + bỏ dấu tiếng Việt
    (`đ` → `d`) để gõ `chi thao` vẫn ra `Chị Thảo`.
  - **Ba kiểu khớp:** đúng 10 số SĐT (khách cũ, trả kèm lịch sử đơn), **tiền tố SĐT**, **4 số cuối**,
    hoặc **tên gần đúng** (dùng chỉ mục GIN `pg_trgm` ở `so-do.md` Mục 5).
  - Response chỉ trả: hồ sơ khách (`full_name`, `phone` chuẩn hóa), `loyalty_stamp_count`
    (dùng chung toàn hệ thống, không hết hạn) và **các đơn gần nhất của chính SĐT đó** (`order_code`,
    `created_at`, `paid_quantity`, `status`).
  - **Chốt chặn bảo mật (NĐ 13/2023/NĐ-CP, chống dò quét SĐT):** `q` **tối thiểu 3 ký tự** (ngắn hơn →
    `VAL-006`), vượt ngưỡng tần suất → `APP-003` (`429`), **tối đa 5 kết quả** mỗi lần gọi, không trả tổng số khách khớp và không hỗ trợ phân
    trang — mỗi lần gõ lại là một lần gọi mới, có giới hạn tần suất ở tầng API.
  - `Vận hành chi nhánh`, `Giao hàng`, `Kế toán` được gọi endpoint này → `AUTH-002`; vai trò khác bị
    chặn hoàn toàn.
- **Chăm sóc khách hàng (`UC-25`, `UC-26` v1.2):** với `UC-25`, chỉ xem được lịch nhắc mua lại và chi tiết nhắc việc của khách có `care_reminders.assigned_sale_user_id = req.user.id` **và** `care_reminders.branch_id` thuộc phạm vi chi nhánh được gán chức vụ `SALE_CSKH` (hoặc mọi chi nhánh khi `scope_type = 'GLOBAL'`). Với 3 route `/api/customers/:id/*` (`care-history`, `care-notes`, `resume-care`) và `POST /api/care-reminders/:id/outcomes`, `Sale & CSKH` phải thỏa **đồng thời**: `customers.care_owner_user_id === req.user.id` **và** chi nhánh của khách / nhắc việc thuộc phạm vi chi nhánh `SALE_CSKH` (hoặc `scope_type = 'GLOBAL'`). Vi phạm bất kỳ điều kiện nào → `403 AUTH-002` + ghi `audit_logs.AUTH_DENIED` (`UC-25` E4 / `UC-26` E7 / `TC-106` / `TC-113`).
- **Quản lý khách hàng (`UC-35`, `UC-36` v1.3):**
  - `GET /api/customers/directory` & `GET /api/customers/:id`: `Sale & CSKH` chỉ xem được khách có `primary_branch_id` thuộc phạm vi chi nhánh được gán (hoặc mọi chi nhánh nếu `scope_type = 'GLOBAL'`); yêu cầu chi nhánh ngoài phạm vi → `403 AUTH-002` + `AUTH_DENIED`.
  - `POST /api/customers`, `GET /api/customers/import-template`, `POST /api/customers/imports`: `Sale & CSKH` chỉ được tạo/nhập khách vào chi nhánh thuộc phạm vi; **không** được truyền `opening_loyalty_stamps` (`403 AUTH-002` + `AUTH_DENIED`).
  - `PATCH /api/customers/:id`: `Sale & CSKH` chỉ được sửa khách thỏa **đồng thời** `customers.care_owner_user_id === req.user.id` **và** `primary_branch_id` thuộc phạm vi chi nhánh; bị chặn đổi `care_owner_user_id` hoặc `has_prior_delivery_history` (chỉ `ADMIN`, nếu cố gửi → `403 AUTH-002` + `AUTH_DENIED`).
  - `POST /api/customers/:id/anonymize`: chỉ `ADMIN`; `Sale & CSKH` và các vai trò khác → `403 AUTH-002` + `AUTH_DENIED`.
  - `GET /api/customers/care-owners`: chỉ `ADMIN`; `Sale & CSKH` và các vai trò khác → `403 AUTH-002` + `AUTH_DENIED`.
  - Danh mục nhãn dùng chung (`customer_tags`): `GET /api/customer-tags` mở cho `ADMIN` và `SALE_CSKH` (chỉ đọc, dùng cho bộ lọc và form tạo/sửa khách); `POST /api/customer-tags` và `PATCH /api/customer-tags/:id` chỉ `ADMIN` — `SALE_CSKH` và 3 vai trò khác cố gọi → `403 AUTH-002` + `AUTH_DENIED`.
- Trên `GET /api/branches`: chỉ trả chi nhánh thuộc phạm vi chức vụ (`AUTH-002` nếu truyền
  `branchId` ngoài phạm vi).

### 3.3 Vận hành chi nhánh (Bếp & Kho)

- **Bắt buộc đúng 1 chi nhánh** (`roles.is_single_branch_required = true`, `scope_type = 'BRANCH'`).
  Mọi endpoint `batches`, `inventory`, `orders`, `deliveries`, `payments`, `restock` phải lọc
  `branch_id = <chi nhánh của chức vụ>`; truyền `branchId` khác → `AUTH-002`.
  `UC-04` bỏ qua `branch_id` trong payload và **lấy từ phiên** (`UC-04` E6/TC-25).
- **`UC-06`**: xem đầy đủ lô và giá vốn **của đúng chi nhánh mình**; không chỉnh sửa số lượng tồn
  trực tiếp (`E3`).
- **`UC-09` / `UC-14`**: xem đơn `Chờ soạn` / `Chờ mẻ mới` / `Sẵn sàng giao` của chi nhánh mình và
  nhận soạn; **không** tạo/sửa/hủy đơn (`E12`).
- **Bảo vệ dữ liệu cá nhân khách (theo [yeu-cau.md](yeu-cau.md) Q4):** ở `GET /api/orders` và
  `GET /api/orders/:id`, **che** `customer_phone_snapshot` và `delivery_address_snapshot` — chỉ mở
  đầy đủ khi tài khoản đó **kiêm thêm** `ADMIN`, `SALE_CSKH` hoặc `SHIPPER` (hợp nhất quyền OR, Mục
  1 điều 3).
- **`GET /api/deliveries` & `POST /api/orders/:id/payments`**: chỉ áp dụng đơn
  `delivery_method = 'SELF_PICKUP'` của chi nhánh mình; đơn `INTERNAL_BIKE` → `AUTH-002`
  (`UC-14` E9 / TC-61). Không kiêm `SHIPPER` thì **không** được chuyển `Đang giao`/`Hoàn tất`.
- **`POST /api/orders/:id/restock`** (xác nhận ngày 2026-12-14): chỉ với đơn `DELIVERY_FAILED` thuộc
  chi nhánh mình, sau khi kiểm hàng **còn nguyên và còn hạn**; ghi `batch_allocations` dòng
  `allocation_type = 'RETURN_RESTOCK'` + `audit_logs.INVENTORY_RETURNED`. `SHIPPER` chỉ được báo
  `Giao thất bại`, **không** tự cộng lại tồn.

- **`UC-07` (v1.1):** được xem & ghi nhận hao hụt/điều chỉnh cho lô thuộc đúng chi nhánh mình (`branch_id` lấy từ phiên; truyền `branch_id` chi nhánh khác hoặc lô chi nhánh khác → `AUTH-002`, ghi `audit_logs.AUTH_DENIED`).
- **`UC-31` (v1.1):** chỉ xem số dư quỹ & dòng tiền của đúng chi nhánh mình; **không** được ghi nhận nộp tiền thu hộ (`POST /api/cod-remittances` → `AUTH-002`).
- **`UC-29` (v1.1):** được lập phiếu chi vận hành trong đúng 1 chi nhánh mình; bị chặn duyệt/từ chối phiếu chi (`POST .../approve`, `POST .../reject` → `AUTH-002`).
- **`UC-38` (v1.7, Mức 2):** được xem tồn/lô, nhập kho, kiểm kê điều chỉnh, và **sửa/xóa mềm phiếu nhập kho trong vòng 60 phút đầu** (sau 60 phút chỉ được sửa `Ghi chú`) trên đúng chi nhánh mình (`branch_id` khóa cứng theo phiên; thao tác phiếu hoặc truyền chi nhánh khác → `403 AUTH-002` + `audit_logs.AUTH_DENIED`); bị chặn tạo/sửa danh mục nguyên liệu và sửa định mức (`UC-39`) → `AUTH-002`.
- **`UC-39` (v1.7):** chỉ xem định mức đúng chi nhánh mình và áp định mức khi tạo mẻ (`UC-04`), không sửa.
- **`UC-30` (v1.1):** bị chặn hoàn toàn (`AUTH-002`, ẩn menu).
- **Bán tại quầy (`SCR-10`)** — `Vận hành chi nhánh` chỉ gọi được `POST /api/orders/counter-sales` khi tài khoản **kiêm thêm** `Sale & CSKH`; chỉ có `Vận hành` đơn lẻ → `AUTH-002` (vì bán tại quầy vừa tạo đơn vừa xuất kho vừa thu tiền).

### 3.4 Giao hàng (Shipper nội bộ)

- Mọi endpoint đơn/giao/thu tiền bắt buộc **hai** điều kiện:
  `orders.assigned_shipper_user_id = req.user.id` **và** `orders.branch_id` thuộc phạm vi chức vụ.
  Đơn người khác → `AUTH-002` và **không** trả tên/SĐT/địa chỉ khách (`UC-14` TC-58).
- Không thấy `SCR-05` danh sách đơn chung (`GET /api/orders` → `AUTH-002`); chỉ dùng `SCR-08`
  (`GET /api/deliveries`).
- Được **báo giao thất bại** (`POST /api/orders/:id/fail-delivery`) nhưng **không** được cộng
  hoàn tủ — chuyển về Bếp/Admin xác nhận (`3.3`).
- **`UC-31` (v1.1 — Sổ quỹ):** chỉ được xem danh sách `cod_remittances` của **chính mình**
  (`shipper_user_id = req.user.id`) trong đúng chi nhánh làm việc và tạo phiếu nộp tiền thu hộ
  cho chi nhánh mình. Gọi `GET /api/cashbook/summary`, `GET /api/cashbook/entries` hoặc xem/nộp
  thu hộ cho chi nhánh/shipper khác → `AUTH-002` (không lộ số dư quỹ, chi phí chi nhánh hoặc
  khoản thu hộ người khác).
- **`UC-07`, `UC-29`, `UC-30` (v1.1):** bị chặn hoàn toàn (`AUTH-002`).
- **`UC-25`, `UC-26` (v1.2):** bị chặn hoàn toàn (`AUTH-002`, ghi `audit_logs.AUTH_DENIED`, ẩn menu).

### 3.5 Kế toán

- **Phạm vi bắt buộc: đúng 1 chi nhánh duy nhất** (`scope_type = 'BRANCH'`, `is_single_branch_required = true`, `is_global_scope_required = false` — v1.6 `1B`). Mọi endpoint tài chính & đối soát (`UC-32`, `UC-31`, `UC-29`, `UC-30`, `UC-07`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `GET /api/branches`) phải lọc `branch_id = <chi nhánh của chức vụ>`; truyền/xem chi nhánh khác → `403 AUTH-002` + `audit_logs.AUTH_DENIED`. Duy nhất `Chủ shop (Admin)` xem số liệu tổng thể nhiều chi nhánh và khối `Tổng hợp` (`2A`).
- **Chỉ đọc trên các phân hệ v1.0 & `UC-32`:** mọi thao tác ghi/sửa/xóa trên đơn, tồn kho, sản phẩm, báo cáo lãi lỗ (`UC-32` E5) và ghi hao hụt (`UC-07`) trả `AUTH-002` và số liệu không đổi. **Riêng v1.1:** `Kế toán` được **duyệt / từ chối** phiếu chi vận hành (`UC-29` — chỉ phiếu chi thuộc đúng chi nhánh được gán) và **ghi nhận** chi phí marketing (`UC-30` — chỉ khoản chi phân bổ 100% vào chi nhánh mình); được xem/đối soát `UC-07`, `UC-31` (sổ quỹ, nộp thu hộ), `UC-29`, `UC-30` trên đúng 1 chi nhánh được gán (`4A`).
- **`UC-32` (`SCR-09` — `2A`):** `GET /api/reports/pnl` chỉ trả đúng 1 khối chi nhánh được gán (`branches` lọc theo phạm vi) và **`total: null`** (chặn hoàn toàn khối `Tổng hợp` với `Kế toán`); cảnh báo `E4` chỉ tính trên chi nhánh đó; tệp xuất CSV/PDF (`GET /api/reports/pnl/exports`) chỉ chứa chi nhánh được gán, không có cột/dòng `Tổng hợp`.
- **`UC-30` (`SCR-14` — `3A` + Bẫy 2):** `Kế toán` chỉ được tạo khoản chi Marketing phân bổ 100% vào chi nhánh mình (gửi bất kỳ phân bổ nào sang chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED`); khi gọi `GET /api/marketing-expenses`, chỉ trả và cộng tổng theo phần phân bổ thuộc chi nhánh mình — **tuyệt đối không lộ `total_amount_vnd` gốc của khoản chi đa chi nhánh** do `Admin` nhập.
- **`UC-29`, `UC-31` (v1.1):** duyệt/từ chối phiếu chi vận hành và xem số dư/dòng tiền sổ quỹ đúng 1 chi nhánh được gán; cố duyệt/xem chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED`.
- **`UC-02` (`SCR-02` — `5A`):** giữ nguyên `Được` (chỉ xem) ở `GET /api/products` và `GET /api/products/options` kèm giá vốn tham chiếu (`products.unit_ref_cost_vnd`) vì là dữ liệu dùng chung toàn hệ thống, không gắn `branch_id`.
- **`UC-38` & `UC-39` (v1.7):** `Kế toán` chỉ xem/đối soát tồn kho, lô nhập, phiếu nhập, giá vốn và định mức trên đúng 1 chi nhánh được gán; chặn mọi thao tác ghi nhập kho/kiểm kê/tạo-sửa định mức (`AUTH-002` + `AUTH_DENIED`).
- Được xem **đầy đủ giá vốn** (`products.unit_ref_cost_vnd`, `production_batches.ingredient_cost_vnd`,
  `production_batches.unit_actual_cost_vnd`, `batch_allocations.unit_actual_cost_vnd`) để đối soát trong phạm vi chi nhánh.
- **`UC-25`, `UC-26` (v1.2):** bị chặn hoàn toàn (`AUTH-002`, ghi `audit_logs.AUTH_DENIED`).
- `GET /api/orders/:id` (**chi tiết đơn**) — `Kế toán` xem được chi tiết từng đơn **thuộc đúng 1 chi nhánh được gán** (kể cả `customer_phone_snapshot` / `delivery_address_snapshot`) để đối soát số liệu [UC-32](usecase/use-case.md) với từng đơn thật; đơn chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED`; vẫn **chỉ đọc**, mọi thao tác ghi trả `AUTH-002`.

### 3.6 Bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP)

- Bản đầu dùng **16 bảng** của [database/so-do.md](database/so-do.md) — 15 bảng gốc cộng
  `customer_loyalty_ledgers` phục vụ Thẻ tích điểm (xác nhận
  2026-12-14). Ba trường tùy chọn đã nêu ở [yeu-cau.md](yeu-cau.md) Q4 — `email` khách, `ngày sinh`
  khách, `ảnh chụp chuyển khoản` — **chưa** bổ sung ở v1.0, chuyển sang **Bản sau** cùng lúc với
  `UC-34` màn hình tra cứu và `UC-07` hao hụt.
- Quyền xóa dữ liệu theo "Cách A" (`Khách đã ẩn danh`, giữ số tiền để không lệch báo cáo) **đã chính thức triển khai ở v1.3 (`UC-36`, `POST /api/customers/:id/anonymize`)** — chỉ `ADMIN`, bắt buộc nhập lý do (`BIZ-010`) và ghi `audit_logs.CUSTOMER_ANONYMIZED`. Song song đó, danh bạ quản trị (`GET /api/customers/directory`) chỉ mở cho `ADMIN` và `SALE_CSKH` (lọc theo chi nhánh), vẫn giữ nguyên chốt chặn chống dò quét SĐT (`q ≥ 3`, tối đa 5 kết quả, rate limit) trên `GET /api/customers` của `UC-09`.

---

## 4. Kiểm tra chéo

| Kiểm tra | Kết quả |
|---|---|
| Đủ 8 UC Must có hàng trong ma trận | `UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32` — đủ 8/8 |
| Mỗi ô vai trò chỉ chứa 1 trong 3 giá trị chuẩn | Xem lệnh kiểm chứng ở nhật ký phiên (`grep` đếm ô lạ = 0) |
| Không rò rỉ UC Bản sau còn lại (`UC-03`, `UC-08`, `UC-12`, `UC-18`, `UC-19..24`, `UC-34` màn hình) | Không có hàng nào; `UC-07`, `UC-29`, `UC-30`, `UC-31` thuộc Phạm vi v1.1 đã có 13 hàng endpoint, `UC-25`, `UC-26` thuộc Phạm vi v1.2 đã có 6 hàng endpoint, `UC-35`, `UC-36` thuộc Phạm vi v1.3 đã có 11 hàng endpoint, `UC-37` thuộc Phạm vi v1.4 đã có 1 hàng endpoint và `UC-33` thuộc Phạm vi v1.5 đã có 8 hàng endpoint |
| Khớp ma trận menu [man-hinh.md Mục 2.2](man-hinh.md) | Khớp 10 mục menu chia 3 nhóm (v1.0 7 mục + v1.1 gộp `SCR-11`, `SCR-12` và `SCR-13`+`SCR-14` dưới mục `Chi phí` kèm thanh tab lọc theo quyền); `UC-02` cho `Vận hành` vẫn ẩn menu nhưng mở `GET /api/products/options` để chọn SP khi nhập mẻ |
| Khớp bảng mã lỗi v1.3 | Vi phạm quyền = `AUTH-002` (`403`); thiếu lý do = `BIZ-010` (`422`); trùng soạn = `BIZ-006`; lô hết/vượt tồn = `BIZ-014` (`409`); quỹ không đủ = `BIZ-015` (`409`); tổng phân bổ marketing lệch = `BIZ-016` (`422`) |

---

## 5. Lịch sử thay đổi

| Ngày | Thay đổi | ADR liên quan |
|---|---|---|
| 2026-12-14 | Ban hành v1.0: ma trận 8 UC Must × 5 chức vụ (30 hàng endpoint dự kiến), quy tắc row-level/field-level, chốt Sale xử lý mọi đơn trong phạm vi chi nhánh, chỉ Bếp/Admin được hoàn tủ, giữ ERD 15 bảng cho Bản đầu | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Chốt `Kế toán` = `Được` với `GET /api/orders/:id` (chi tiết đơn, gồm SĐT khách) để đối soát từng đơn; Mục 3.5 không còn mục treo trước khi viết `docs/api.md` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Bổ sung **Thẻ tích điểm**: thêm 1 hàng endpoint `GET /api/customers` (30 → 31 hàng) chỉ cho `Admin` & `Sale & CSKH`; cập nhật Mục 3.6 lên 16 bảng | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Bổ sung **Bán tại quầy — POS gọn `SCR-10`**: thêm endpoint `POST /api/orders/counter-sales` (31 → **32 endpoint**), quy định tài khoản phải kiêm đồng thời `Sale & CSKH` + `Vận hành chi nhánh`, cho phép khách vãng lai `customer_id = NULL` (không tích điểm, không ảnh hưởng `Freeship đơn đầu`) |
| 2026-12-15 | **Chuẩn hóa 4 đường dẫn theo [api.md](api.md) Mục 1.2 (5 nguyên tắc REST)** — giữ nguyên **100%** cột phân quyền, chỉ đổi hình dạng path: `GET /api/customers/lookup` → `GET /api/customers`; `POST /api/orders/counter-sale` → `POST /api/orders/counter-sales`; `POST /api/orders/:id/delivery-failed` → `POST /api/orders/:id/fail-delivery`; `GET /api/reports/pnl/export` → `GET /api/reports/pnl/exports` | |
| 2026-12-21 | **Nâng lên v1.1 (Phạm vi v1.1):** bổ sung 4 UC (`UC-07`, `UC-31`, `UC-29`, `UC-30`) với **13 endpoint mới** (32 → **45 hàng quyền**); chốt `OQ-002` quyền nhập `UC-30` chỉ cho `Admin` & `Kế toán`; xác định quyền ghi duyệt phiếu chi (`UC-29`) & nhập marketing (`UC-30`) của `Kế toán` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-21 | **Nâng lên v1.2 (`UC-25`):** bổ sung 2 hàng quyền (`GET /api/care-reminders`, `GET /api/care-reminders/:id` — 45 → **47 hàng quyền**) và quy tắc lọc theo người phụ trách chính cho `Sale & CSKH` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-21 | **Bổ sung `UC-26` (v1.2):** thêm 4 hàng quyền (`POST /api/care-reminders/:id/outcomes`, `GET /api/customers/:id/care-history`, `POST /api/customers/:id/care-notes`, `POST /api/customers/:id/resume-care` — 47 → **51 hàng quyền**) và quy tắc kiểm tra đồng thời `care_owner_user_id` + phạm vi chi nhánh cho `Sale & CSKH` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-22 | **Nâng lên v1.3 (`UC-35`, `UC-36` — Quản lý khách hàng):** thêm 7 hàng quyền (`GET /api/customers/directory`, `POST /api/customers`, `GET /api/customers/:id`, `PATCH /api/customers/:id`, `POST /api/customers/:id/anonymize`, `GET /api/customers/import-template`, `POST /api/customers/imports` — 51 → **58 hàng quyền**); chốt `Sale & CSKH` xem theo chi nhánh & chỉ sửa khách mình phụ trách, chỉ `ADMIN` đổi người phụ trách / khởi tạo tích điểm / ẩn danh Cách A | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-22 | **Nâng lên v1.4 (`UC-37` — Nhập tay đơn hàng lịch sử):** thêm 1 hàng quyền (`POST /api/orders/historical` — 58 → **59 hàng quyền**); chỉ `ADMIN` được nhập và hủy đơn hàng lịch sử, 4 vai trò còn lại trả `403 AUTH-002` + `AUDIT_DENIED` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-23 | **Nâng lên v1.5 (`UC-33` — Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ):** thêm 8 hàng quyền (`GET /api/users`, `GET /api/users/roles`, `GET /api/users/:id`, `POST /api/users`, `PATCH /api/users/:id`, `PATCH /api/users/:id/status`, `POST /api/users/:id/reset-password`, `POST /api/users/:id/revoke-sessions` — 59 → **67 hàng quyền**); chỉ `ADMIN` được thao tác, 4 vai trò còn lại trả `403 AUTH-002` + `AUTH_DENIED` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-23 | **Nâng lên v1.6 (`ACCOUNTANT` bắt buộc 1 chi nhánh — `1B`/`2A`/`3A`/`4A`/`5A`/`6A`):** đổi cột `Kế toán` từ `Được` → `Chỉ bản ghi của mình (cần kiểm phạm vi dữ liệu)` tại `GET /api/branches`, `GET /api/batches`, `GET /api/inventory/batches`, `GET /api/orders`, `GET /api/orders/:id`, `GET /api/deliveries`, `GET /api/reports/pnl`, `GET /api/reports/pnl/exports`; viết lại Mục 3.5 (chặn `Tổng hợp` ở `UC-32`, `UC-30` không lộ `total_amount_vnd` gốc khoản chi đa chi nhánh, giữ `Được` ở `UC-02`) | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-24 | **Nâng lên v1.7 (Kho nguyên liệu & Định mức công thức — `1B–8A`):** thêm Mục 2.17 với 7 hàng quyền (`UC-38`, `UC-39` — 67 → **74 hàng quyền**); `ADMIN` toàn quyền + tạo/sửa danh mục & định mức; `BRANCH_OPS` đúng 1 chi nhánh nhập kho/kiểm kê/xem/áp định mức, không sửa định mức; `ACCOUNTANT` đúng 1 chi nhánh chỉ xem; `SALE_CSKH`/`SHIPPER` chặn `403 AUTH-002` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-29 | **Bổ sung danh mục nhãn khách hàng dùng chung (`UC-35`, Mức 2):** thêm 3 hàng quyền (`GET /api/customer-tags`, `POST /api/customer-tags`, `PATCH /api/customer-tags/:id` — 74 → **77 hàng quyền**); `GET` mở cho `ADMIN` & `SALE_CSKH`, `POST/PATCH` chỉ `ADMIN` (`SALE_CSKH` và 3 vai trò khác trả `403 AUTH-002` + `AUTH_DENIED`) | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-29 | **Bổ sung nhập số dư đầu kỳ / bù trừ sổ quỹ (`UC-31`, Mức 2):** thêm hàng quyền `POST /api/cashbook/opening-balances` (bổ sung Mục 2.9 cho đủ 5 endpoint `UC-31` — 77 → **78 hàng quyền tính cả 5 hàng `UC-31`**); chỉ `ADMIN` được gọi, `ACCOUNTANT`/`BRANCH_OPS`/`SHIPPER`/`SALE_CSKH` trả `403 AUTH-002` + `AUTH_DENIED` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-30 | **Bổ sung sửa/xóa mềm phiếu nhập kho trong 60 phút (`UC-38`, Mức 2):** thêm 2 hàng quyền `PATCH /api/ingredient-receipts/:id` và `DELETE /api/ingredient-receipts/:id` (78 → **80 hàng quyền**); `ADMIN` và `BRANCH_OPS` đúng chi nhánh được gọi (sau 60 phút chỉ sửa `note`), `ACCOUNTANT`/`SALE_CSKH`/`SHIPPER` trả `403 AUTH-002` | [ADR 001](adr/001-chon-cong-nghe.md) |
| 2026-12-30 | **Bổ sung Admin sửa/xóa mềm phiếu chi vận hành (`UC-29`, Mức 2):** thêm Mục 2.10 và 2 hàng quyền `PATCH /api/operating-expenses/:id` và `DELETE /api/operating-expenses/:id` (80 → **82 hàng quyền**); chỉ `ADMIN` được sửa/xóa mềm ở mọi trạng thái, không giới hạn thời gian; 4 vai trò còn lại trả `403 AUTH-002` + `AUTH_DENIED` | [ADR 001](adr/001-chon-cong-nghe.md) |
