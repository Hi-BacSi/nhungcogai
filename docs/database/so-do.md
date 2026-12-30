# Sơ đồ dữ liệu — Những Cô Gái (v1.0 + v1.1 + v1.2 + v1.3 + v1.4 + v1.5 + v1.7)

> Nguồn sự thật về **dữ liệu được lưu những gì và quan hệ ra sao** cho **8 Use Case BẢN ĐẦU** (`UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32`) kèm log nền `UC-34`, **mở rộng cho 4 Use Case Phạm vi v1.1** (`UC-07`, `UC-31`, `UC-29`, `UC-30`), **Phạm vi v1.2 (`UC-25`, `UC-26`)**, **Phạm vi v1.3 (`UC-35`, `UC-36`)**, **Phạm vi v1.4 (`UC-37`)**, **Phạm vi v1.5 (`UC-33`)** và **Phạm vi v1.7 (`UC-38`, `UC-39`)**
> v1.0 đã tạo migration `001_init_auth_and_audit` và `002_init_orders_and_catalog`; v1.1 tạo **migration `003_v1_1_losses_cashbook_expenses`**; v1.2 tạo **migration `004_v1_2_care_reminders`** và **`005_v1_2_customer_care_logs`**; v1.3 tạo **migration `006_v1_3_customer_management`**; v1.4 tạo **`007_v1_4_historical_orders`**; v1.5 tạo **`008_v1_5_user_management`**; v1.6 tạo **`009_v1_6_accountant_branch_scope`**; v1.7 tạo **`010_v1_7_ingredient_inventory_recipes`**; nâng cấp danh mục nhãn `UC-35` Mức 2 tạo **`011_v1_3_customer_tags`** (thuần bổ sung, không sửa `001`–`010`, tương thích ngược 100% khi rollback container). Mọi thay đổi cấu trúc trái với [ADR 001](../adr/001-chon-cong-nghe.md) phải có ADR mới trước khi viết migration.

| | |
|---|---|
| **Phiên bản** | 1.7 (Bản đầu + Đợt nâng cấp v1.1 + v1.2 + v1.3 + v1.4 + v1.5 + v1.6 + v1.7) |
| **Cập nhật lần cuối** | 2026-12-29 |
| **Hệ quản trị** | PostgreSQL 16 (theo [ADR 001](../adr/001-chon-cong-nghe.md)) |
| **Múi giờ chuẩn** | `timestamptz` (lưu UTC, hiển thị/tính ngày theo `Asia/Ho_Chi_Minh`) |

---

## 1. Danh sách bảng & quan hệ `1-n`, `n-n` (suy từ 8 UC BẢN ĐẦU)

Hệ thống hiện gồm **31 bảng** (16 bảng v1.0 + **6 bảng mới bổ sung ở v1.1**: `inventory_losses`, `cashbook_entries`, `cod_remittances`, `operating_expenses`, `marketing_expenses`, `marketing_expense_allocations` + **2 bảng mới bổ sung ở v1.2**: `care_reminders`, `customer_care_logs` + **6 bảng mới bổ sung ở v1.7**: `ingredients`, `ingredient_receipts`, `ingredient_stock_movements`, `product_recipes`, `recipe_items`, `production_batch_ingredients` + **1 bảng mới bổ sung cho UC-35 Mức 2**: `customer_tags`). `UC-32` (Báo cáo lãi lỗ) tổng hợp trực tiếp từ `order_payments`, `orders`, `production_batches`, `batch_allocations`, `inventory_losses`, `operating_expenses`, `marketing_expense_allocations` theo chi nhánh, chưa cần bảng tổng hợp riêng.

| # | Tên bảng | Use Case liên quan | Vai trò | Số dòng dự kiến (v1.0) | Ghi chú |
|---|---|---|---|---|---|
| 1 | `branches` | `UC-01`, `UC-04`, `UC-06`, `UC-09`, `UC-32` | Danh mục chi nhánh độc lập (`SG`, `BL`) | 2 | Seed sẵn SG (`ACTIVE`) và BL (`NOT_OPENED`) |
| 2 | `roles` | `UC-01` | 5 chức vụ chuẩn (`ADMIN`, `SALE_CSKH`, `BRANCH_OPS`, `SHIPPER`, `ACCOUNTANT`) | 5 | Seed sẵn cố định |
| 3 | `users` | `UC-01`, `UC-04`, `UC-09`, `UC-14`, `UC-16` | Tài khoản nhân sự / 5 founder | 5–20 | Mật khẩu băm, khóa tạm 15 phút nếu sai 5 lần |
| 4 | `user_branch_roles` | `UC-01` | **Bảng trung gian `n-n`**: gán đa chức vụ (`multi-role`) × phạm vi chi nhánh | 5–40 | Thực thi phân quyền 2 trục (`GLOBAL` hoặc `BRANCH`) |
| 5 | `user_sessions` | `UC-01` | Phiên làm việc & Refresh Token (cookie `HttpOnly`, cặp với Access JWT 15 phút) | ~50/tháng | Thu hồi ngay khi tài khoản bị khóa |
| 6 | `products` | `UC-02`, `UC-04`, `UC-09` | Danh mục sản phẩm (hạn chuẩn, giá bán, giá vốn tham chiếu) | 1–20 | Hỗ trợ đa sản phẩm về sau |
| 7 | `product_combos` | `UC-02`, `UC-09` | Cấu hình combo theo sản phẩm (combo 5/10/20 & hộp tặng) | 3–30 | Tự cộng hộp tặng kèm khi lên đơn |
| 8 | `production_batches` | `UC-04`, `UC-06`, `UC-14`, `UC-32` | Mẻ nấu & lô tồn tủ lạnh FEFO | 15–30/tháng | Chụp cứng chi phí nguyên liệu & giá vốn thực tế |
| 9 | `customers` | `UC-09`, `UC-16`, `UC-25`, `UC-26`, `UC-35`, `UC-36` | Hồ sơ khách hàng định danh theo SĐT + **số dư Thẻ tích điểm** + hồ sơ mở rộng (chi nhánh chính, nguồn khách, nhãn, ghi chú, cờ đã từng mua giao hàng, ẩn danh Cách A) | 100–2.000 | Phục vụ tra cứu lịch sử mua (Thẻ tích điểm), `Freeship đơn đầu`, danh bạ quản trị & người phụ trách |
| 10 | `orders` | `UC-09`, `UC-14`, `UC-16`, `UC-32` | Đơn hàng chi nhánh (gồm snapshot khách, trạng thái, người soạn/giao) | 100–500/ngày (tải đỉnh) | Độc lập theo chi nhánh; chống soạn trùng |
| 11 | `order_items` | `UC-09`, `UC-14`, `UC-32` | Chi tiết sản phẩm/combo trong đơn (tách hộp tính tiền & hộp tặng) | 1–5 dòng/đơn | Chụp cứng đơn giá bán & giá vốn tham chiếu lúc tạo |
| 12 | `order_status_histories` | `UC-09`, `UC-14` | Lịch sử đổi trạng thái đơn tách bạch (append-only) | 3–6 dòng/đơn | Lưu vết người đổi, trạng thái cũ → mới, lý do |
| 13 | `batch_allocations` | `UC-14`, `UC-32` | **Bảng trung gian `n-n`**: lịch sử xuất FEFO / nhập hoàn giữa `order_items` và `production_batches` | 1–3 dòng/`order_item` | Chụp cứng `unit_actual_cost_vnd` của lô tại lúc xuất |
| 14 | `order_payments` | `UC-16`, `UC-32` | Chứng từ thực thu tiền đơn hàng (`CASH` / `BANK_TRANSFER`) | 1 dòng/đơn đã thu | Chi nhánh lấy qua `order_id → orders.branch_id`; đầu vào doanh thu `UC-32` |
| 15 | `audit_logs` | Log nền `UC-34` (gắn `UC-01`, `UC-02`, `UC-09`, `UC-14`, `UC-16`) | Nhật ký thao tác nhạy cảm & truy cập bị từ chối `AUTH-002` | Tăng dần (append-only) | Không có API sửa/xóa |
| 16 | `customer_loyalty_ledgers` | `UC-09`, `UC-16` | **Sổ cái Thẻ tích điểm** (append-only): cộng/trừ/hoàn lần tích theo từng đơn | 1–2 dòng/đơn đủ điều kiện | `customers.loyalty_stamp_count` là cache đồng bộ cùng transaction |
| 17 | `inventory_losses` | `UC-07`, `UC-32` | **Sổ hao hụt & xuất không thu tiền** (append-only): ghi nhận xuất hộp theo lô và bút toán điều chỉnh mới | 1–5 dòng/tuần | Trừ tồn lô `FOR UPDATE`, tính thiệt hại theo `unit_actual_cost_vnd`
| 18 | `cashbook_entries` | `UC-31`, `UC-32` | **Sổ quỹ thu chi chi nhánh** (append-only): dòng tiền vào/ra tách `CASH`/`BANK_TRANSFER` | 5–30 dòng/ngày | Gom tự động từ thu đơn, mẻ nấu, phiếu chi, marketing, nộp thu hộ; v1.7 thêm `INGREDIENT_RECEIPT`
| 19 | `cod_remittances` | `UC-31` | **Phiếu nộp tiền thu hộ của Shipper** (append-only): đối chiếu thực nộp và chênh lệch | 1–3 dòng/ngày | `variance_vnd` cột sinh tự động; bắt buộc `note` khi lệch
| 20 | `operating_expenses` | `UC-29`, `UC-31`, `UC-32` | **Phiếu chi vận hành chi nhánh**: lập `Chờ duyệt` → duyệt/từ chối | 3–10 phiếu/tháng | Duyệt từ `BRANCH_FUND` trừ quỹ chi nhánh & cộng chi phí `UC-32`
| 21 | `marketing_expenses` | `UC-30`, `UC-31`, `UC-32` | **Khoản chi marketing theo chi nhánh** (đầu phiếu tổng) | 1–5 khoản/tháng | Kèm các dòng phân bổ theo từng chi nhánh
| 22 | `marketing_expense_allocations` | `UC-30`, `UC-32` | **Bảng phân bổ chi phí marketing** (append-only, 1-n từ đầu phiếu sang chi nhánh) | 1–2 dòng/phiếu | Tổng phân bổ phải bằng tổng khoản chi |
| 23 | `care_reminders` | `UC-25`, `UC-26` | **Lịch nhắc gọi khách hàng mua lại** (`PENDING` → `COMPLETED` / `SUPERSEDED` / `CANCELLED`) | 3–20 dòng/ngày | Tự tạo trong transaction hoàn tất đơn theo 5 mốc số hộp; tối đa 1 nhắc `PENDING`/khách; hỗ trợ nhắc nối tiếp (`parent_reminder_id`)
| 24 | `customer_care_logs` | `UC-26` | **Lịch sử chăm sóc khách hàng** (append-only): 4 kết quả chăm sóc, ghi chú bổ sung, bật lại chăm sóc | 1–3 dòng/khách/tháng | Lưu ngày gọi, người gọi, kết quả, lý do khẩu vị, ngày hẹn lại; khóa ghi 1 kết quả/nhắc việc |
| 25 | `ingredients` | `UC-38`, `UC-39` | **Danh mục nguyên liệu** (đường, muối, sữa đặc, sữa tươi, hũ đựng, nếp cẩm) | 6–30 | Đơn vị nhập (`kg`, `hộp`, `hũ`); unique active theo `code` và `LOWER(name)` |
| 26 | `ingredient_receipts` | `UC-38`, `UC-04` | **Phiếu nhập kho = lô nhập FIFO** theo chi nhánh (`remaining_quantity`, `unit_cost_vnd`) | 5–20/tháng | Không quản lý hạn dùng nguyên liệu (`8A`); index FIFO `(branch_id, ingredient_id, received_date ASC, created_at ASC, id ASC)` |
| 27 | `ingredient_stock_movements` | `UC-38`, `UC-04` | **Sổ xuất/nhập/điều chỉnh nguyên liệu** (append-only) | 5–30/tháng | `RECEIPT` / `ISSUE_BATCH` / `ADJUSTMENT`; unique chống ghi trùng theo `(production_batch_id, ingredient_receipt_id, movement_type)` |
| 28 | `product_recipes` | `UC-39`, `UC-04` | **Định mức công thức theo `(chi nhánh, sản phẩm)`** | 1–5 | `standard_output_quantity` mặc định 63; sửa trực tiếp (`5A`) |
| 29 | `recipe_items` | `UC-39` | **Dòng nguyên liệu của định mức** | 4–15 | `quantity_per_batch NUMERIC(12,3) > 0`; unique active `(recipe_id, ingredient_id)` |
| 30 | `production_batch_ingredients` | `UC-04`, `UC-32` | **Snapshot nguyên liệu/lô đã xuất của mẻ** (append-only) | 4–15/mẻ | Lưu `quantity_used`, `unit_cost_vnd`, `total_cost_vnd` theo từng lô FIFO (`1B`) |
| 31 | `customer_tags` | `UC-35`, `UC-36` | **Danh mục nhãn khách hàng dùng chung** (thay `PRESET_CUSTOMER_TAGS`) | 8–50 | Seed sẵn 8 nhãn; unique active `LOWER(TRIM(name))`; không xóa cứng (`is_active = false`) |

### Bảng tóm tắt các quan hệ `1-n` và `n-n`

| Quan hệ | Bảng cha / Bảng liên kết | Bảng con / Bảng trung gian | Ý nghĩa nghiệp vụ |
|---|---|---|---|
| `n-n` | `users` ↔ `roles` (× `branches`) | `user_branch_roles` | 1 tài khoản mang nhiều chức vụ với phạm vi chi nhánh khác nhau |
| `1-n` | `users` → `user_sessions` | `user_sessions` | 1 tài khoản có nhiều phiên đăng nhập (web/iOS) |
| `1-n` | `products` → `product_combos` | `product_combos` | 1 sản phẩm có nhiều gói combo (5 / 10 / 20 hộp) |
| `1-n` | `branches`, `products`, `users` → `production_batches` | `production_batches` | 1 chi nhánh / sản phẩm có nhiều mẻ nấu tạo thành nhiều lô FEFO |
| `1-n` | `branches`, `customers`, `users` → `orders` | `orders` | 1 chi nhánh / khách hàng có nhiều đơn hàng |
| `1-n` | `orders`, `products`, `product_combos` → `order_items` | `order_items` | 1 đơn có nhiều dòng sản phẩm/combo |
| `1-n` | `orders`, `users` → `order_status_histories` | `order_status_histories` | 1 đơn có chuỗi lịch sử chuyển trạng thái tách bạch |
| `n-n` | `order_items` ↔ `production_batches` | `batch_allocations` | 1 dòng đơn có thể xuất từ nhiều lô FEFO; 1 lô cấp cho nhiều đơn |
| `1-n` | `orders`, `users` → `order_payments` | `order_payments` | 1 đơn gắn bản ghi thu tiền thực thu tách bạch |
| `1-n` | `users`, `branches` → `audit_logs` | `audit_logs` | 1 nhân sự / chi nhánh phát sinh nhiều dòng nhật ký nhạy cảm |
| `1-n` | `customers`, `orders`, `branches`, `users` → `customer_loyalty_ledgers` | `customer_loyalty_ledgers` | 1 khách / đơn / chi nhánh / nhân sự phát sinh nhiều dòng sổ cái tích điểm |
| `1-n` | `branches`, `production_batches`, `users` → `inventory_losses` | `inventory_losses` | 1 chi nhánh / lô / người ghi phát sinh nhiều bản ghi hao hụt; 1 bản ghi gốc có thể có bút toán điều chỉnh |
| `1-n` | `branches`, `users` → `cashbook_entries` | `cashbook_entries` | 1 chi nhánh phát sinh nhiều dòng thu/chi quỹ |
| `1-n` | `branches`, `users` → `cod_remittances` | `cod_remittances` | 1 chi nhánh / shipper phát sinh nhiều phiếu nộp tiền thu hộ |
| `1-n` | `branches`, `users` → `operating_expenses` | `operating_expenses` | 1 chi nhánh phát sinh nhiều phiếu chi vận hành |
| `1-n` | `users` → `marketing_expenses` | `marketing_expenses` | 1 nhân sự phát sinh nhiều khoản chi marketing |
| `1-n` | `marketing_expenses`, `branches` → `marketing_expense_allocations` | `marketing_expense_allocations` | 1 khoản chi marketing phân bổ cho nhiều chi nhánh |
| `1-n` | `branches`, `customers`, `orders`, `users` → `care_reminders` | `care_reminders` | 1 khách / đơn hoàn tất / chi nhánh / Sale phụ trách sinh ra các lịch nhắc gọi mua lại |
| `1-n` | `care_reminders` → `care_reminders` | `care_reminders` | 1 nhắc việc có thể sinh nhắc nối tiếp (`parent_reminder_id`) khi khách còn hàng hoặc chưa liên lạc được |
| `1-n` | `branches`, `customers`, `care_reminders`, `users` → `customer_care_logs` | `customer_care_logs` | 1 khách / nhắc việc / người gọi phát sinh nhiều dòng lịch sử chăm sóc |
| `1-n` | `branches`, `ingredients` → `ingredient_receipts` | `ingredient_receipts` | 1 chi nhánh / nguyên liệu có nhiều phiếu nhập (lô FIFO) |
| `1-n` | `branches`, `ingredients`, `ingredient_receipts`, `production_batches`, `users` → `ingredient_stock_movements` | `ingredient_stock_movements` | Mỗi lần nhập/xuất/điều chỉnh nguyên liệu là 1 dòng sổ cái |
| `1-n` | `branches`, `products`, `users` → `product_recipes` | `product_recipes` | 1 chi nhánh / sản phẩm có định mức công thức |
| `1-n` | `product_recipes`, `ingredients` → `recipe_items` | `recipe_items` | 1 định mức gồm nhiều dòng nguyên liệu |
| `1-n` | `production_batches`, `ingredients`, `ingredient_receipts`, `product_recipes` → `production_batch_ingredients` | `production_batch_ingredients` | Snapshot lô nguyên liệu xuất FIFO cho 1 mẻ nấu |

---

## 2. Quy ước chuẩn & nguyên tắc thiết kế

- **Đặt tên tiếng Anh chữ thường (`snake_case`):** tên bảng số nhiều (`orders`); khóa chính luôn là `id` (`BIGSERIAL`); khóa ngoại dạng `<tên_bảng_số_ít>_id` (hoặc `<vai_trò>_user_id` khi cùng bảng trỏ tới `users`); cột boolean bắt đầu bằng `is_` hoặc `has_`; chỉ mục dạng `idx_<bảng>_<cột>`; ràng buộc duy nhất dạng `uq_<bảng>_<cột>`.
- **Quy ước đặt tên đầy đủ (áp dụng mọi tên bảng/cột/ràng buộc/chỉ mục):** tiếng Anh `snake_case`, **không bắt đầu bằng số**, **không trùng từ khóa SQL** (`order`, `user`, `select`, `table`, …) — dùng dạng số nhiều có hậu tố/mô tả thay thế (v.d. `orders`).
  - **Bảng:** danh từ số nhiều (`orders`, `production_batches`); bảng trung gian `n-n` ghép tên hai bảng theo thứ tự bảng chủ (`user_branch_roles`, `batch_allocations`).
  - **Khóa chính:** luôn là `id` (`BIGSERIAL`), ràng buộc đặt tên `pk_<tên_bảng>` (v.d. `pk_orders`).
  - **Khóa ngoại:** `<tên_bảng_số_ít>_id` (hoặc `<vai_trò>_user_id` khi cùng bảng trỏ tới `users`), ràng buộc đặt tên `fk_<tên_bảng>_<tên_cột>` (v.d. `fk_orders_branch_id`).
  - **Cột mốc thời điểm (`timestamptz`):** luôn kết thúc bằng `_at` (`created_at`, `expires_at`, `paid_at`). **Ngoại lệ duy nhất:** cột ngày lịch không có giờ kiểu `DATE` dùng đuôi `_date` (v.d. `cooked_date`) vì không phải mốc thời điểm.
  - **Cột đúng/sai (`BOOLEAN`):** bắt đầu bằng `is_` hoặc `has_` (v.d. `is_active`, `is_first_order_freeship`).
  - **Ràng buộc:** `uq_<bảng>_<cột/mô_tả>` — dùng cho cả `UNIQUE CONSTRAINT` (không có mệnh đề `WHERE`) lẫn Partial Unique Index (`WHERE deleted_at IS NULL`); `ck_<bảng>_<mô_tả>` cho mọi `CHECK` (v.d. `ck_orders_total_payable`). Không để ràng buộc vô danh.
  - **Chỉ mục thường:** `idx_<bảng>_<cột1>_<cột2>` (v.d. `idx_orders_branch_status_created`).
  - **Chuỗi:** tiền tố/số đếm chỉ nằm trong nội dung giá trị, không nằm ở đầu tên bảng/cột.
- **4 cột kiểm toán bắt buộc trên mọi bảng:** `id`, `created_at`, `updated_at`, `deleted_at` (xóa mềm). Các bảng lịch sử bất biến (`order_status_histories`, `batch_allocations`, `audit_logs`, `customer_loyalty_ledgers`) vẫn có đủ 4 cột và kèm ràng buộc `CHECK (deleted_at IS NULL)` để không thể xóa mềm.
- **Thời gian & ngày:** mọi cột thời điểm dùng **`timestamptz`** (tuyệt đối không dùng `timestamp` không múi giờ); cột ngày lịch không giờ (`cooked_date`) dùng **`DATE`**.
- **Chuỗi & trạng thái:** ưu tiên **`TEXT`** kèm `CHECK` (độ dài/rỗng/enum/regex) thay cho `VARCHAR(n)` để tránh `ALTER TABLE` khi mở rộng tên trạng thái.
- **Tiền tệ:** giữ **`INTEGER` VND** theo đúng [ADR 001](../adr/001-chon-cong-nghe.md) (nếu sau này cần `NUMERIC(18,2)` để loại sai số chia lẻ giá vốn mẻ nấu thì phải tạo ADR mới trước khi viết migration).
- **Khóa ngoại:** **mặc định `ON DELETE RESTRICT`** trên tất cả khóa ngoại để chống xóa dây chuyền làm hỏng sổ sách.
- **Tách bạch lịch sử, dữ liệu chụp (snapshot) & dư có chủ đích:**
  - Đổi giá sản phẩm/combo (`UC-02`) không làm sai lệch đơn cũ: `order_items` chụp cứng `unit_sale_price_vnd`, `unit_ref_cost_vnd`, `bonus_quantity`, `line_total_vnd`.
  - Chi phí nguyên liệu mẻ nấu (`UC-04`) chụp cứng `unit_actual_cost_vnd` trên `production_batches` và tiếp tục chụp sang `batch_allocations.unit_actual_cost_vnd` lúc xuất FEFO (`UC-14`).
  - Lịch sử chuyển trạng thái đơn lưu ở `order_status_histories`, tách khỏi trạng thái hiện tại trên `orders`.
  - `production_batches.remaining_quantity` (cache tồn tủ phục vụ khóa dòng `SELECT ... FOR UPDATE`), `orders.payment_status` (đồng bộ cùng `order_payments`) và `customers.loyalty_stamp_count` (cache số dư Thẻ tích điểm, luôn cập nhật trong cùng transaction với `customer_loyalty_ledgers` qua `SELECT ... FOR UPDATE`) là các cột dư có chủ đích — chỉ được cập nhật trong cùng transaction với bảng sự kiện tương ứng.

---

## 3. Chi tiết từng bảng

### 3.1 `branches` — Chi nhánh

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `code` | `TEXT` | Không | — | Mã chi nhánh (`SG`, `BL`) |
| `name` | `TEXT` | Không | — | Tên hiển thị (`Sài Gòn`, `Bảo Lộc`) |
| `address` | `TEXT` | Có | `NULL` | Địa chỉ chi nhánh (bắt buộc khi `ACTIVE`) |
| `status` | `TEXT` | Không | `'NOT_OPENED'` | Trạng thái hoạt động: `NOT_OPENED` · `ACTIVE` · `PAUSED` |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** Không có.
- **Ràng buộc:** `pk_branches: PRIMARY KEY (id)`, `ck_branches_code_name_not_blank: CHECK (length(trim(code)) > 0 AND length(trim(name)) > 0)`, `ck_branches_status: CHECK (status IN ('NOT_OPENED', 'ACTIVE', 'PAUSED'))`, `ck_branches_active_requires_address: CHECK (status <> 'ACTIVE' OR length(trim(COALESCE(address, ''))) > 0)`.
- **Chỉ mục:** `uq_branches_code_active`, `uq_branches_name_active`.

### 3.2 `roles` — Chức vụ

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `code` | `TEXT` | Không | — | Mã chức vụ: `ADMIN` · `SALE_CSKH` · `BRANCH_OPS` · `SHIPPER` · `ACCOUNTANT` |
| `name` | `TEXT` | Không | — | Tên tiếng Việt hiển thị |
| `is_single_branch_required` | `BOOLEAN` | Không | `false` | `true` với `BRANCH_OPS` và `ACCOUNTANT` *(v1.6 — chốt `1B`)* (bắt buộc đúng 1 chi nhánh) |
| `is_global_scope_required` | `BOOLEAN` | Không | `false` | `true` chỉ còn với `ADMIN` *(v1.6: `ACCOUNTANT` chuyển sang `false`)* |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** Không có.
- **Ràng buộc:** `pk_roles: PRIMARY KEY (id)`, `ck_roles_code: CHECK (code IN ('ADMIN', 'SALE_CSKH', 'BRANCH_OPS', 'SHIPPER', 'ACCOUNTANT'))`, `ck_roles_name_not_blank: CHECK (length(trim(name)) > 0)`, `ck_roles_scope_exclusive: CHECK (NOT (is_single_branch_required AND is_global_scope_required))`.
- **Chỉ mục:** `uq_roles_code_active`, `uq_roles_name_active`.

### 3.3 `users` — Nhân sự / Founder

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `username` | `TEXT` | Không | — | SĐT hoặc email đăng nhập |
| `full_name` | `TEXT` | Không | — | Họ và tên hiển thị |
| `phone` | `TEXT` | Có | `NULL` | SĐT liên hệ chuẩn hóa (`0...`, 10 số) |
| `password_hash` | `TEXT` | Không | — | Mật khẩu đã băm (`argon2id` hoặc `bcrypt`) |
| `is_active` | `BOOLEAN` | Không | `true` | `false` khi tài khoản bị khóa |
| `failed_login_attempts` | `INTEGER` | Không | `0` | Đếm số lần nhập sai mật khẩu liên tiếp (`UC-01` E3) |
| `locked_until_at` | `timestamptz` | Có | `NULL` | Mốc hết tạm khóa 15 phút sau 5 lần sai |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** Không có.
- **Ràng buộc:** `pk_users: PRIMARY KEY (id)`, `ck_users_username_full_name_not_blank: CHECK (length(trim(username)) > 0 AND length(trim(full_name)) > 0)`, `ck_users_phone_format: CHECK (phone IS NULL OR phone ~ '^0[0-9]{9}$')`, `ck_users_failed_login_attempts_non_negative: CHECK (failed_login_attempts >= 0)`.
- **Chỉ mục:** `uq_users_username_active`, `uq_users_phone_active`.

### 3.4 `user_branch_roles` — Bảng trung gian phân quyền 2 trục (`users` × `roles` × `branches`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `user_id` | `BIGINT` | Không | — | Nhân sự được gán quyền |
| `role_id` | `BIGINT` | Không | — | Chức vụ được gán |
| `scope_type` | `TEXT` | Không | — | Phạm vi chi nhánh: `GLOBAL` · `BRANCH` |
| `branch_id` | `BIGINT` | Có | `NULL` | Chi nhánh được gán (`NULL` khi `scope_type = 'GLOBAL'`) |
| `is_active` | `BOOLEAN` | Không | `true` | Trạng thái hiệu lực phân quyền |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm gán |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_user_branch_roles_user_id: user_id → users(id) ON DELETE RESTRICT`, `fk_user_branch_roles_role_id: role_id → roles(id) ON DELETE RESTRICT`, `fk_user_branch_roles_branch_id: branch_id → branches(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_user_branch_roles: PRIMARY KEY (id)`, `ck_user_branch_roles_scope_type: CHECK (scope_type IN ('GLOBAL', 'BRANCH'))`, `ck_user_branch_roles_scope_branch_consistency: CHECK ((scope_type = 'GLOBAL' AND branch_id IS NULL) OR (scope_type = 'BRANCH' AND branch_id IS NOT NULL))`.

- **Chỉ mục:** `idx_user_branch_roles_user_id`, `uq_user_branch_roles_assignment_active`.

### 3.5 `user_sessions` — Phiên đăng nhập & Refresh Token phía máy chủ

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `user_id` | `BIGINT` | Không | — | Chủ phiên đăng nhập |
| `token_hash` | `TEXT` | Không | — | Hash SHA-256 của Refresh Token trong cookie `HttpOnly` (`ncg_refresh`) — Access JWT `15m` (`ncg_access`) không lưu CSDL, chỉ lưu `sid` trỏ về dòng này ([ADR 002](../adr/002-doi-co-che-xac-thuc-jwt.md)) |
| `expires_at` | `timestamptz` | Không | — | Thời điểm hết hạn phiên |
| `revoked_at` | `timestamptz` | Có | `NULL` | Thời điểm thu hồi phiên (đăng xuất hoặc khóa tài khoản) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo phiên |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm chạm phiên gần nhất |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_user_sessions_user_id: user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_user_sessions: PRIMARY KEY (id)`, `uq_user_sessions_token_hash: UNIQUE (token_hash)`, `ck_user_sessions_token_hash_not_blank: CHECK (length(trim(token_hash)) > 0)`, `ck_user_sessions_expires_after_created: CHECK (expires_at > created_at)`, `ck_user_sessions_revoked_after_created: CHECK (revoked_at IS NULL OR revoked_at >= created_at)`.

- **Chỉ mục:** `uq_user_sessions_token_hash`, `idx_user_sessions_user_id`.

### 3.6 `products` — Sản phẩm

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `name` | `TEXT` | Không | — | Tên sản phẩm (vd: `Sữa chua nếp cẩm`) |
| `shelf_life_days` | `INTEGER` | Không | `9` | Hạn sử dụng chuẩn tính theo ngày |
| `expiring_soon_days` | `INTEGER` | Không | `2` | Số ngày trước hạn dùng để gắn nhãn `Sắp hết hạn` (phương án 5B) |
| `unit_sale_price_vnd` | `INTEGER` | Không | — | Giá bán lẻ niêm yết / hộp (VND) |
| `unit_ref_cost_vnd` | `INTEGER` | Không | — | Giá vốn tham chiếu / hộp (VND) |
| `status` | `TEXT` | Không | `'ACTIVE'` | Trạng thái bán: `ACTIVE` · `DISCONTINUED` |
| `is_loyalty_eligible` | `BOOLEAN` | Không | `false` | Sản phẩm có tính lần tích Thẻ tích điểm hay không (seed `true` cho *Sữa chua nếp cẩm*) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** Không có.
- **Ràng buộc:** `pk_products: PRIMARY KEY (id)`, `ck_products_name_not_blank: CHECK (length(trim(name)) > 0)`, `ck_products_shelf_life_days_positive: CHECK (shelf_life_days > 0)`, `ck_products_expiring_soon_days_range: CHECK (expiring_soon_days > 0 AND expiring_soon_days <= shelf_life_days)`, `ck_products_unit_sale_price_positive: CHECK (unit_sale_price_vnd > 0)`, `ck_products_unit_ref_cost_positive: CHECK (unit_ref_cost_vnd > 0)`, `ck_products_status: CHECK (status IN ('ACTIVE', 'DISCONTINUED'))`.
- **Chỉ mục:** `uq_products_name_active`.

### 3.7 `product_combos` — Cấu hình combo theo sản phẩm

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `product_id` | `BIGINT` | Không | — | Sản phẩm áp dụng combo |
| `name` | `TEXT` | Không | — | Tên hiển thị (`Combo 5`, `Combo 10`, `Combo 20`) |
| `paid_quantity` | `INTEGER` | Không | — | Số hộp tính tiền (`5`, `10`, `20`) |
| `bonus_quantity` | `INTEGER` | Không | `0` | Số hộp tặng kèm (`0`, `1`, `3`) |
| `combo_price_vnd` | `INTEGER` | Không | — | Giá bán cả combo (VND) |
| `is_active` | `BOOLEAN` | Không | `true` | Đang cho phép chọn khi lên đơn hay không |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_product_combos_product_id: product_id → products(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_product_combos: PRIMARY KEY (id)`, `ck_product_combos_name_not_blank: CHECK (length(trim(name)) > 0)`, `ck_product_combos_paid_quantity_positive: CHECK (paid_quantity > 0)`, `ck_product_combos_bonus_quantity_non_negative: CHECK (bonus_quantity >= 0)`, `ck_product_combos_combo_price_positive: CHECK (combo_price_vnd > 0)`.

- **Chỉ mục:** `idx_product_combos_product_id`, `uq_product_combos_product_paid_active`, `uq_product_combos_product_name_active`.

### 3.8 `production_batches` — Mẻ nấu & lô tồn tủ lạnh FEFO

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh sở hữu tủ lạnh chứa lô |
| `product_id` | `BIGINT` | Không | — | Sản phẩm của mẻ nấu |
| `created_by_user_id` | `BIGINT` | Không | — | Người vận hành / Admin nhập mẻ |
| `batch_code` | `TEXT` | Không | — | Mã lô duy nhất (vd: `SG-20261213-01`) |
| `cooked_date` | `DATE` | Không | — | Ngày nấu mẻ (ngày lịch, không giờ phút theo `UC-04`) |
| `expires_at` | `timestamptz` | Không | — | Mốc hết hạn (`23:59:59+07` của ngày `cooked_date + shelf_life_days`) |
| `initial_quantity` | `INTEGER` | Không | — | Số hộp thành phẩm nhập tủ |
| `remaining_quantity` | `INTEGER` | Không | — | Số hộp còn lại trong tủ (cache có chủ đích; trừ qua `FOR UPDATE` cùng `batch_allocations`) |
| `ingredient_cost_vnd` | `INTEGER` | Không | — | Tổng chi phí nguyên liệu của mẻ (VND) |
| `unit_actual_cost_vnd` | `INTEGER` | Không | — | Giá vốn thực tế/hộp làm tròn VND (`ingredient_cost_vnd / initial_quantity`) |
| `funding_source` | `TEXT` | Không | `'BRANCH_FUND'` | Nguồn chi nguyên liệu: `BRANCH_FUND` · `EXTERNAL_OUT_OF_POCKET` · `INGREDIENT_STOCK` *(v1.7: mẻ lấy nguyên liệu từ kho, không ghi lại `cashbook_entries`)* |
| `recipe_id` | `BIGINT` | Có | `NULL` | **v1.7 (`UC-04`)**: Định mức áp dụng khi `ingredient_cost_source = 'RECIPE'` |
| `ingredient_cost_source` | `TEXT` | Không | `'MANUAL'` | **v1.7 (`UC-04`)**: Nguồn chi phí nguyên liệu: `MANUAL` (nhập tay) · `RECIPE` (theo định mức kho) |
| `purchase_note` | `TEXT` | Có | `NULL` | Ghi chú nơi mua (vd: `Bách Hóa Xanh`) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_production_batches_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_production_batches_product_id: product_id → products(id) ON DELETE RESTRICT`, `fk_production_batches_created_by_user_id: created_by_user_id → users(id) ON DELETE RESTRICT`, `fk_production_batches_recipe_id: recipe_id → product_recipes(id) ON DELETE RESTRICT` *(v1.7)*.
- **Ràng buộc:** `pk_production_batches: PRIMARY KEY (id)`, `ck_production_batches_batch_code_not_blank: CHECK (length(trim(batch_code)) > 0)`, `ck_production_batches_initial_quantity_positive: CHECK (initial_quantity > 0)`, `ck_production_batches_remaining_quantity_range: CHECK (remaining_quantity >= 0 AND remaining_quantity <= initial_quantity)`, `ck_production_batches_ingredient_cost_positive: CHECK (ingredient_cost_vnd > 0)`, `ck_production_batches_unit_actual_cost_positive: CHECK (unit_actual_cost_vnd > 0)`, `ck_production_batches_expires_after_cooked_date: CHECK (expires_at > cooked_date::timestamptz)`, `ck_production_batches_funding_source: CHECK (funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET', 'INGREDIENT_STOCK'))` *(v1.7 mở rộng)*, `ck_production_batches_ingredient_cost_source: CHECK (ingredient_cost_source IN ('MANUAL', 'RECIPE'))` *(v1.7)*.

- **Chỉ mục:** `uq_production_batches_batch_code_active`, `idx_production_batches_branch_product_expires`.

### 3.9 `customers` — Khách hàng

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `phone` | `TEXT` | Có | — | SĐT chuẩn hóa 10 số (`0...`, khóa định danh kiểm tra freeship đơn đầu); `NULL` **chỉ khi** `is_anonymized = true` (v1.3) |
| `full_name` | `TEXT` | Không | — | Tên khách gần nhất (khi ẩn danh Cách A đổi thành `'Khách đã ẩn danh'`) |
| `default_address` | `TEXT` | Có | `NULL` | Địa chỉ giao gần nhất |
| `primary_branch_id` | `BIGINT` | Có | `NULL` | **v1.3 (`UC-35`)**: Chi nhánh chính của khách (bắt buộc khi tạo mới qua API; `NULL` ở DB chỉ để tương thích ngược trước backfill) |
| `source_channel` | `TEXT` | Có | `NULL` | **v1.3 (`UC-35`)**: Nguồn khách: `ZALO` · `FACEBOOK` · `TIKTOK` · `REFERRAL` · `WALK_IN` · `OTHER` |
| `tags` | `TEXT[]` | Không | `'{}'` | **v1.3 (`UC-35`)**: Danh sách nhãn thủ công (tối đa 5 nhãn; đồng bộ tên với bảng danh mục nhãn dùng chung `customer_tags`; VD `Khách VIP`, `Bạn founder`, `Thích ít ngọt`) |
| `note` | `TEXT` | Có | `NULL` | **v1.3 (`UC-35`)**: Ghi chú cố định trên hồ sơ khách (tối đa 500 ký tự; hiển thị cả trên `SCR-06`) |
| `has_prior_delivery_history` | `BOOLEAN` | Không | `false` | **v1.3 (`UC-35`)**: `true` nếu khách nhập sẵn đã từng mua giao hàng trước đây → `UC-09` không tự cấp `Freeship đơn đầu` |
| `is_anonymized` | `BOOLEAN` | Không | `false` | **v1.3 (`UC-36`)**: Đánh dấu khách đã ẩn danh theo NĐ 13/2023 Cách A |
| `anonymized_at` | `timestamptz` | Có | `NULL` | **v1.3 (`UC-36`)**: Thời điểm ẩn danh (bắt buộc khi `is_anonymized = true`) |
| `anonymized_reason` | `TEXT` | Có | `NULL` | **v1.3 (`UC-36`)**: Lý do ẩn danh (bắt buộc khi `is_anonymized = true`) |
| `care_owner_user_id` | `BIGINT` | Không | — | Người phụ trách khách (`bạn của ai thì người đó gọi`) |
| `care_status` | `TEXT` | Không | `'ACTIVE'` | Trạng thái chăm sóc: `ACTIVE` · `PAUSED` (`Tạm dừng nhắc`, `UC-25`/`UC-26` E2) |
| `care_pause_reason` | `TEXT` | Có | `NULL` | Lý do tạm dừng nhắc (VD `chua quá`/`ngọt quá`) |
| `care_paused_at` | `timestamptz` | Có | `NULL` | Thời điểm tạm dừng nhắc (`NULL` khi `ACTIVE`, bắt buộc khi `PAUSED`) |
| `has_active_monthly_plan` | `BOOLEAN` | Không | `false` | Cờ khách đang có gói tháng hoạt động (bỏ qua tạo nhắc mua lại lẻ, `E2`/`TC-105`) |
| `loyalty_stamp_count` | `INTEGER` | Không | `0` | Số dư Thẻ tích điểm hiện tại, **luôn trong `0..4`** (dùng chung toàn hệ thống, không hết hạn; cache — luôn cập nhật cùng `customer_loyalty_ledgers`). Đơn thứ 5 chốt về `0` ngay trong cùng transaction, không bao giờ lên `5` |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_customers_care_owner_user_id: care_owner_user_id → users(id) ON DELETE RESTRICT`, `fk_customers_primary_branch_id: primary_branch_id → branches(id) ON DELETE RESTRICT` *(v1.3)*.
- **Ràng buộc:** `pk_customers: PRIMARY KEY (id)`, `ck_customers_phone_format: CHECK ((is_anonymized = true AND phone IS NULL) OR (is_anonymized = false AND phone IS NOT NULL AND phone ~ '^0[0-9]{9}$'))`, `ck_customers_full_name_not_blank: CHECK (length(trim(full_name)) > 0)`, `ck_customers_loyalty_stamp_count_range: CHECK (loyalty_stamp_count BETWEEN 0 AND 4)`, `ck_customers_care_status: CHECK (care_status IN ('ACTIVE', 'PAUSED'))`, `ck_customers_care_pause_consistent: CHECK ((care_status = 'ACTIVE' AND care_paused_at IS NULL) OR (care_status = 'PAUSED' AND care_paused_at IS NOT NULL))`, `ck_customers_source_channel: CHECK (source_channel IS NULL OR source_channel IN ('ZALO', 'FACEBOOK', 'TIKTOK', 'REFERRAL', 'WALK_IN', 'OTHER'))`, `ck_customers_tags_max: CHECK (cardinality(tags) <= 5)`, `ck_customers_note_length: CHECK (note IS NULL OR length(note) <= 500)`, `ck_customers_anonymized_consistent: CHECK ((is_anonymized = false AND anonymized_at IS NULL AND anonymized_reason IS NULL) OR (is_anonymized = true AND anonymized_at IS NOT NULL AND length(trim(COALESCE(anonymized_reason, ''))) > 0 AND phone IS NULL))`.

- **Chỉ mục:** `uq_customers_phone_active` (`UNIQUE (phone) WHERE phone IS NOT NULL AND deleted_at IS NULL`), `idx_customers_phone_trgm`, `idx_customers_full_name_trgm`, `idx_customers_primary_branch_id` (`(primary_branch_id, deleted_at) WHERE deleted_at IS NULL`), `idx_customers_tags_gin` (`USING gin (tags)`).

> **Ghi chú `pg_trgm`:** extension `pg_trgm` có sẵn trong image `postgres:16-alpine` (hỗ trợ
> `linux/arm64`), bật bằng `CREATE EXTENSION IF NOT EXISTS pg_trgm;` trong migration GĐ 4.
> Hai chỉ mục GIN trên phục vụ gợi ý khách hàng tức thì tại `SCR-06` (khớp tiền tố SĐT,
> 4 số cuối, hoặc tên có/không dấu) — vẫn giới hạn tối đa 5 kết quả mỗi lần gọi để bảo vệ
> dữ liệu cá nhân theo NĐ 13/2023/NĐ-CP.

### 3.10 `orders` — Đơn hàng

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `order_code` | `TEXT` | Không | — | Mã đơn hiển thị (vd: `ORD-SG-20261213-001`) |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh phục vụ (kho độc lập) |
| `customer_id` | `BIGINT` | Có | `NULL` | Liên kết hồ sơ khách (lấy `care_owner_user_id` qua bảng `customers`). `NULL` **chỉ** khi khách vãng lai mua trực tiếp tại quầy (`SELF_PICKUP`, `SCR-10`): không lưu SĐT, không tích điểm |
| `created_by_user_id` | `BIGINT` | Không | — | Người tạo đơn |
| `assigned_picker_user_id` | `BIGINT` | Có | `NULL` | Người nhận soạn chống trùng (`UC-14` bước 1) |
| `assigned_shipper_user_id` | `BIGINT` | Có | `NULL` | Shipper được phân công giao (`UC-14` bước 4) |
| `customer_name_snapshot` | `TEXT` | Không | — | Tên khách chụp tại thời điểm đặt (khách vãng lai tại quầy lưu chuỗi `'Khách vãng lai'`) |
| `customer_phone_snapshot` | `TEXT` | Có | `NULL` | SĐT khách chụp tại thời điểm đặt (`0...`, 10 số). `NULL` khi khách vãng lai tại quầy không lưu SĐT |
| `delivery_address_snapshot` | `TEXT` | Có | `NULL` | Địa chỉ giao (`NULL` nếu khách tự ghé lấy) |
| `delivery_scheduled_at` | `timestamptz` | Không | — | Giờ giao dự kiến (hoặc ngày hẹn khi `WAITING_NEXT_BATCH`) |
| `delivery_method` | `TEXT` | Không | `'INTERNAL_BIKE'` | Phương thức giao: `INTERNAL_BIKE` · `SELF_PICKUP` |
| `status` | `TEXT` | Không | `'WAITING_PREP'` | Trạng thái đơn: `WAITING_PREP` · `WAITING_NEXT_BATCH` · `PREPARING` · `READY_FOR_DELIVERY` · `DELIVERING` · `COMPLETED` · `DELIVERY_FAILED` · `CANCELLED` |
| `payment_status` | `TEXT` | Không | `'UNPAID'` | Trạng thái thu tiền (đồng bộ cùng `order_payments`): `UNPAID` · `PAID` |
| `is_first_order_freeship` | `BOOLEAN` | Không | `false` | `true` nếu thỏa freeship đơn đầu hoặc được duyệt ghi đè |
| `is_freeship_overridden` | `BOOLEAN` | Không | `false` | `true` nếu `ADMIN` ghi đè freeship cho khách cũ |
| `freeship_override_reason` | `TEXT` | Có | `NULL` | Lý do bắt buộc khi `is_freeship_overridden = true` |
| `shipping_fee_customer_vnd` | `INTEGER` | Không | `0` | Phí giao hàng thu của khách (`0` khi freeship) |
| `shipping_fee_shop_vnd` | `INTEGER` | Không | `0` | Phí ship thực tế shop chịu (nếu có) |
| `subtotal_vnd` | `INTEGER` | Không | — | Tổng tiền hàng (VND) |
| `total_payable_vnd` | `INTEGER` | Không | — | Tổng tiền phải thu (`subtotal_vnd + shipping_fee_customer_vnd`) |
| `note` | `TEXT` | Có | `NULL` | Ghi chú đơn hàng |
| `cancel_reason` | `TEXT` | Có | `NULL` | Lý do hủy đơn (bắt buộc khi hủy đơn đã thu tiền) |
| `is_historical` | `BOOLEAN` | Không | `false` | **v1.4 (`UC-37`)**: Cờ đánh dấu đơn hàng lịch sử nhập tay từ Notion (không kiểm tra/trừ tồn FEFO, không ghi `cashbook_entries`, không tự tạo `care_reminders`) |
| `historical_cogs_vnd` | `INTEGER` | Có | `NULL` | **v1.4 (`UC-37`)**: Tổng giá vốn thủ công của đơn lịch sử (`>= 0`), bắt buộc khác `NULL` khi `is_historical = true`; `UC-32` cộng vào CTE `cogs` mà không cần `batch_allocations` |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_orders_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_orders_customer_id: customer_id → customers(id) ON DELETE RESTRICT` *(cột cho phép `NULL` — không áp dụng khi khách vãng lai mua tại quầy)*, `fk_orders_created_by_user_id: created_by_user_id → users(id) ON DELETE RESTRICT`, `fk_orders_assigned_picker_user_id: assigned_picker_user_id → users(id) ON DELETE RESTRICT`, `fk_orders_assigned_shipper_user_id: assigned_shipper_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:**
  - `pk_orders: PRIMARY KEY (id)`
  - `ck_orders_order_code_customer_name_not_blank: CHECK (length(trim(order_code)) > 0 AND length(trim(customer_name_snapshot)) > 0)`
  - `ck_orders_customer_phone_format: CHECK (customer_phone_snapshot IS NULL OR customer_phone_snapshot ~ '^0[0-9]{9}$')`
  - `ck_orders_delivery_method: CHECK (delivery_method IN ('INTERNAL_BIKE', 'SELF_PICKUP'))`
  - `ck_orders_status: CHECK (status IN ('WAITING_PREP', 'WAITING_NEXT_BATCH', 'PREPARING', 'READY_FOR_DELIVERY', 'DELIVERING', 'COMPLETED', 'DELIVERY_FAILED', 'CANCELLED'))`
  - `ck_orders_payment_status: CHECK (payment_status IN ('UNPAID', 'PAID'))`
  - `ck_orders_amounts_valid: CHECK (shipping_fee_customer_vnd >= 0 AND shipping_fee_shop_vnd >= 0 AND subtotal_vnd > 0 AND total_payable_vnd >= 0)`
  - `ck_orders_total_payable: CHECK (total_payable_vnd = subtotal_vnd + shipping_fee_customer_vnd)`
  - `ck_orders_freeship_no_customer_fee: CHECK (NOT is_first_order_freeship OR shipping_fee_customer_vnd = 0)`
  - `ck_orders_override_implies_freeship: CHECK (NOT is_freeship_overridden OR is_first_order_freeship)`
  - `ck_orders_override_requires_reason: CHECK (NOT is_freeship_overridden OR length(trim(COALESCE(freeship_override_reason, ''))) > 0)`
  - `ck_orders_delivery_requires_address: CHECK (delivery_method = 'SELF_PICKUP' OR is_historical = true OR length(trim(COALESCE(delivery_address_snapshot, ''))) > 0)`
  - `ck_orders_delivery_requires_customer: CHECK (delivery_method = 'SELF_PICKUP' OR is_historical = true OR (customer_id IS NOT NULL AND customer_phone_snapshot IS NOT NULL))`
  - `ck_orders_customer_phone_consistency: CHECK ((customer_id IS NULL) = (customer_phone_snapshot IS NULL))`
  - `ck_orders_preparing_requires_picker: CHECK (status <> 'PREPARING' OR assigned_picker_user_id IS NOT NULL)`
  - `ck_orders_delivering_requires_shipper: CHECK (status <> 'DELIVERING' OR delivery_method = 'SELF_PICKUP' OR assigned_shipper_user_id IS NOT NULL)`
  - `ck_orders_completed_requires_paid: CHECK (status <> 'COMPLETED' OR payment_status = 'PAID')`
  - `ck_orders_cancelled_paid_requires_reason: CHECK (NOT (status = 'CANCELLED' AND payment_status = 'PAID') OR length(trim(COALESCE(cancel_reason, ''))) > 0)`
  - `ck_orders_historical_cogs_valid: CHECK (historical_cogs_vnd IS NULL OR historical_cogs_vnd >= 0)`
  - `ck_orders_historical_cogs_only_historical: CHECK (NOT is_historical OR historical_cogs_vnd IS NOT NULL)`
- **Chỉ mục:** `uq_orders_order_code_active`, `idx_orders_branch_status_created`, `idx_orders_customer_status_created`, `idx_orders_shipper_status`, `idx_orders_is_historical` (`(branch_id, is_historical) WHERE deleted_at IS NULL`).

### 3.11 `order_items` — Dòng sản phẩm trong đơn (chụp giá tại thời điểm đặt)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `order_id` | `BIGINT` | Không | — | Đơn hàng cha |
| `product_id` | `BIGINT` | Không | — | Sản phẩm |
| `product_combo_id` | `BIGINT` | Có | `NULL` | Combo áp dụng (`NULL` nếu mua lẻ không theo combo) |
| `product_name_snapshot` | `TEXT` | Không | — | Tên sản phẩm chụp lúc tạo đơn |
| `paid_quantity` | `INTEGER` | Không | — | Số hộp tính tiền |
| `bonus_quantity` | `INTEGER` | Không | `0` | Số hộp tặng kèm combo (`0` / `1` / `3`) |
| `loyalty_bonus_quantity` | `INTEGER` | Không | `0` | Số hộp tặng Thẻ tích điểm (`0` hoặc `2`) — hệ thống **tự gắn khi khách `4/5` và đơn có ≥ 5 hũ trả tiền** (đơn thứ 5), không cần nhân viên tick tay |
| `total_quantity` | `INTEGER` | Không | `GENERATED ALWAYS AS (paid_quantity + bonus_quantity + loyalty_bonus_quantity) STORED` | Tổng hộp thực xuất (hộp tính tiền + hộp tặng combo + hộp tặng tích điểm; cột sinh tự động tránh lệch) |
| `unit_sale_price_vnd` | `INTEGER` | Không | — | Đơn giá bán chụp lúc tạo đơn (VND) |
| `unit_ref_cost_vnd` | `INTEGER` | Không | — | Giá vốn tham chiếu chụp lúc tạo đơn (VND) |
| `line_total_vnd` | `INTEGER` | Không | — | Thành tiền dòng hàng (VND) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_order_items_order_id: order_id → orders(id) ON DELETE RESTRICT`, `fk_order_items_product_id: product_id → products(id) ON DELETE RESTRICT`, `fk_order_items_product_combo_id: product_combo_id → product_combos(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_order_items: PRIMARY KEY (id)`, `ck_order_items_product_name_not_blank: CHECK (length(trim(product_name_snapshot)) > 0)`, `ck_order_items_paid_quantity_positive: CHECK (paid_quantity > 0)`, `ck_order_items_bonus_quantity_non_negative: CHECK (bonus_quantity >= 0)`, `ck_order_items_loyalty_bonus_quantity_non_negative: CHECK (loyalty_bonus_quantity >= 0)`, `ck_order_items_amounts_positive: CHECK (unit_sale_price_vnd > 0 AND unit_ref_cost_vnd > 0 AND line_total_vnd > 0)`.

- **Chỉ mục:** `idx_order_items_order_id`.

### 3.12 `order_status_histories` — Lịch sử đổi trạng thái đơn (tách bạch, append-only)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `order_id` | `BIGINT` | Không | — | Đơn hàng thay đổi trạng thái |
| `changed_by_user_id` | `BIGINT` | Không | — | Người thực hiện chuyển trạng thái |
| `from_status` | `TEXT` | Có | `NULL` | Trạng thái trước (`NULL` khi mới tạo) |
| `to_status` | `TEXT` | Không | — | Trạng thái sau |
| `reason` | `TEXT` | Có | `NULL` | Lý do (bắt buộc khi hủy đơn hoặc giao thất bại) |
| `changed_at` | `timestamptz` | Không | `NOW()` | Thời điểm chuyển trạng thái |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm ghi |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_order_status_histories_order_id: order_id → orders(id) ON DELETE RESTRICT`, `fk_order_status_histories_changed_by_user_id: changed_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_order_status_histories: PRIMARY KEY (id)`, `ck_order_status_histories_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_order_status_histories_from_status: CHECK (from_status IS NULL OR from_status IN ('WAITING_PREP', 'WAITING_NEXT_BATCH', 'PREPARING', 'READY_FOR_DELIVERY', 'DELIVERING', 'COMPLETED', 'DELIVERY_FAILED', 'CANCELLED'))`, `ck_order_status_histories_to_status: CHECK (to_status IN ('WAITING_PREP', 'WAITING_NEXT_BATCH', 'PREPARING', 'READY_FOR_DELIVERY', 'DELIVERING', 'COMPLETED', 'DELIVERY_FAILED', 'CANCELLED'))`, `ck_order_status_histories_status_changed: CHECK (from_status IS NULL OR from_status <> to_status)`.

- **Chỉ mục:** `idx_order_status_histories_order_changed`.

### 3.13 `batch_allocations` — Bảng trung gian xuất FEFO / nhập hoàn theo lô (`order_items` × `production_batches`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `order_item_id` | `BIGINT` | Không | — | Dòng sản phẩm của đơn hàng |
| `production_batch_id` | `BIGINT` | Không | — | Lô tủ lạnh được xuất/nhập hoàn |
| `allocated_by_user_id` | `BIGINT` | Không | — | Người vận hành xuất/nhập hoàn |
| `allocation_type` | `TEXT` | Không | `'OUTBOUND'` | Loại giao dịch: `OUTBOUND` (xuất) · `RETURN_RESTOCK` (nhập hoàn khi giao thất bại còn nguyên & còn hạn) |
| `quantity` | `INTEGER` | Không | — | Số hộp (luôn dương; chiều tính theo `allocation_type`) |
| `unit_actual_cost_vnd` | `INTEGER` | Không | — | Giá vốn thực tế/hộp chụp từ lô tại thời điểm giao dịch |
| `allocated_at` | `timestamptz` | Không | `NOW()` | Thời điểm xuất/hoàn kho |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_batch_allocations_order_item_id: order_item_id → order_items(id) ON DELETE RESTRICT`, `fk_batch_allocations_production_batch_id: production_batch_id → production_batches(id) ON DELETE RESTRICT`, `fk_batch_allocations_allocated_by_user_id: allocated_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_batch_allocations: PRIMARY KEY (id)`, `ck_batch_allocations_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_batch_allocations_allocation_type: CHECK (allocation_type IN ('OUTBOUND', 'RETURN_RESTOCK'))`, `ck_batch_allocations_quantity_positive: CHECK (quantity > 0)`, `ck_batch_allocations_unit_actual_cost_positive: CHECK (unit_actual_cost_vnd > 0)`.

- **Chỉ mục:** `idx_batch_allocations_order_item_id`, `idx_batch_allocations_batch_allocated`.

### 3.14 `order_payments` — Thu tiền đơn hàng

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `order_id` | `BIGINT` | Không | — | Đơn hàng được thu tiền (chi nhánh lấy qua `orders.branch_id`) |
| `collected_by_user_id` | `BIGINT` | Không | — | Shipper hoặc Vận hành (khi khách ghé lấy) xác nhận thu |
| `payment_method` | `TEXT` | Không | — | Hình thức: `CASH` · `BANK_TRANSFER` |
| `amount_paid_vnd` | `INTEGER` | Không | — | Số tiền thực thu (VND) |
| `paid_at` | `timestamptz` | Không | `NOW()` | Thời điểm xác nhận thu |
| `note` | `TEXT` | Có | `NULL` | Ghi chú (khi số tiền thực thu khác dự kiến) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_order_payments_order_id: order_id → orders(id) ON DELETE RESTRICT`, `fk_order_payments_collected_by_user_id: collected_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_order_payments: PRIMARY KEY (id)`, `ck_order_payments_payment_method: CHECK (payment_method IN ('CASH', 'BANK_TRANSFER'))`, `ck_order_payments_amount_paid_non_negative: CHECK (amount_paid_vnd >= 0)`.

- **Chỉ mục:** `uq_order_payments_order_id_active`, `idx_order_payments_paid_at`.

### 3.15 `audit_logs` — Nhật ký thao tác nhạy cảm (log nền `UC-34`, append-only)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `actor_user_id` | `BIGINT` | Có | `NULL` | Tài khoản thực hiện (`NULL` nếu chưa đăng nhập khi lỗi xác thực) |
| `branch_id` | `BIGINT` | Có | `NULL` | Chi nhánh phát sinh (`NULL` nếu toàn hệ thống) |
| `action_type` | `TEXT` | Không | — | Mã loại sự kiện: `AUTH_DENIED` · `PRODUCT_PRICE_CHANGED` · `COMBO_CHANGED` · `ORDER_PAID_CANCELLED` · `FREESHIP_OVERRIDDEN` · `INVENTORY_ALLOCATED` · `INVENTORY_RETURNED` · `LOYALTY_EARNED` · `LOYALTY_REDEEMED` · `LOYALTY_REVERTED` · `LOYALTY_REVERT_CLAMPED` · `REPORT_EXPORTED` · `INVENTORY_LOSS_RECORDED` · `INVENTORY_LOSS_ADJUSTED` · `COD_REMITTANCE_RECORDED` · `OPERATING_EXPENSE_CREATED` · `OPERATING_EXPENSE_APPROVED` · `OPERATING_EXPENSE_REJECTED` · `OPERATING_EXPENSE_UPDATED` · `OPERATING_EXPENSE_DELETED` · `MARKETING_EXPENSE_RECORDED` · `LOYALTY_E8_SKIPPED` · `CARE_OUTCOME_RECORDED` · `CUSTOMER_CARE_PAUSED` · `CUSTOMER_CARE_RESUMED` · `CUSTOMER_CREATED` · `CUSTOMER_UPDATED` · `CUSTOMER_OWNER_CHANGED` · `CUSTOMER_ANONYMIZED` · `CUSTOMER_IMPORTED` · `LOYALTY_OPENING_BALANCE` · `HISTORICAL_ORDER_CREATED` · `USER_CREATED` · `USER_UPDATED` · `USER_STATUS_CHANGED` · `USER_PASSWORD_RESET` · `USER_SESSIONS_REVOKED` · `INGREDIENT_CREATED` · `INGREDIENT_RECEIPT_RECORDED` · `INGREDIENT_RECEIPT_UPDATED` · `INGREDIENT_RECEIPT_DELETED` · `INGREDIENT_STOCK_ADJUSTED` · `RECIPE_CREATED` · `RECIPE_UPDATED` · `CUSTOMER_TAG_CREATED` · `CUSTOMER_TAG_UPDATED` · `CASHBOOK_OPENING_BALANCE` |
| `entity_type` | `TEXT` | Không | — | Tên đối tượng (`products`, `product_combos`, `orders`, `production_batches`, `cashbook_entries`, `inventory_losses`, `cod_remittances`, `operating_expenses`, `marketing_expenses`, `care_reminders`, `customers`, `customer_tags`, `users`, `user_branch_roles`, `user_sessions`, `ingredients`, `ingredient_receipts`, `product_recipes`) |
| `entity_id` | `BIGINT` | Có | `NULL` | ID đối tượng bị tác động |
| `before_value` | `JSONB` | Có | `NULL` | Giá trị trước thay đổi |
| `after_value` | `JSONB` | Có | `NULL` | Giá trị sau thay đổi |
| `reason` | `TEXT` | Có | `NULL` | Lý do / ghi chú |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm phát sinh |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm ghi |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_audit_logs_actor_user_id: actor_user_id → users(id) ON DELETE RESTRICT`, `fk_audit_logs_branch_id: branch_id → branches(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_audit_logs: PRIMARY KEY (id)`, `ck_audit_logs_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_audit_logs_entity_type_not_blank: CHECK (length(trim(entity_type)) > 0)`, `ck_audit_logs_action_type: CHECK (action_type IN ('AUTH_DENIED', 'PRODUCT_PRICE_CHANGED', 'COMBO_CHANGED', 'ORDER_PAID_CANCELLED', 'FREESHIP_OVERRIDDEN', 'INVENTORY_ALLOCATED', 'INVENTORY_RETURNED', 'LOYALTY_EARNED', 'LOYALTY_REDEEMED', 'LOYALTY_REVERTED', 'LOYALTY_REVERT_CLAMPED', 'REPORT_EXPORTED', 'INVENTORY_LOSS_RECORDED', 'INVENTORY_LOSS_ADJUSTED', 'COD_REMITTANCE_RECORDED', 'OPERATING_EXPENSE_CREATED', 'OPERATING_EXPENSE_APPROVED', 'OPERATING_EXPENSE_REJECTED', 'OPERATING_EXPENSE_UPDATED', 'OPERATING_EXPENSE_DELETED', 'MARKETING_EXPENSE_RECORDED', 'LOYALTY_E8_SKIPPED', 'CARE_OUTCOME_RECORDED', 'CUSTOMER_CARE_PAUSED', 'CUSTOMER_CARE_RESUMED', 'CUSTOMER_CREATED', 'CUSTOMER_UPDATED', 'CUSTOMER_OWNER_CHANGED', 'CUSTOMER_ANONYMIZED', 'CUSTOMER_IMPORTED', 'LOYALTY_OPENING_BALANCE', 'HISTORICAL_ORDER_CREATED', 'USER_CREATED', 'USER_UPDATED', 'USER_STATUS_CHANGED', 'USER_PASSWORD_RESET', 'USER_SESSIONS_REVOKED', 'INGREDIENT_CREATED', 'INGREDIENT_RECEIPT_RECORDED', 'INGREDIENT_RECEIPT_UPDATED', 'INGREDIENT_RECEIPT_DELETED', 'INGREDIENT_STOCK_ADJUSTED', 'RECIPE_CREATED', 'RECIPE_UPDATED', 'CUSTOMER_TAG_CREATED', 'CUSTOMER_TAG_UPDATED', 'CASHBOOK_OPENING_BALANCE'))` (**47 mã** sau migration `014`).

- **Chỉ mục:** _Không đánh index phụ ở Bản đầu vì `UC-34` chỉ ghi nền (`append-only`), chưa có màn hình/API đọc lọc._

### 3.16 `customer_loyalty_ledgers` — Sổ cái Thẻ tích điểm khách hàng (append-only)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `customer_id` | `BIGINT` | Không | — | Khách sở hữu Thẻ tích điểm |
| `order_id` | `BIGINT` | Có | — | Đơn phát sinh cộng/trừ/hoàn lần tích (`NULL` **chỉ khi** `event_type = 'OPENING_BALANCE'` — v1.3 `UC-35`) |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh phát sinh giao dịch (để đối chiếu `UC-32`) |
| `created_by_user_id` | `BIGINT` | Không | — | Nhân sự xác nhận thu tiền hoặc hủy đơn |
| `event_type` | `TEXT` | Không | — | Loại bút toán: `EARN` (cộng 1 lần khi thu tiền, số dư tối đa `4`) · `REDEEM` (trừ 5 lần khi chốt đơn thứ 5, đưa thẻ về `0`) · `EARN_REVERT` (thu hồi khi hủy/giao thất bại đơn đã tích) · `REDEEM_REVERT` (hoàn 5 lần khi hủy đơn thứ 5 đã thanh toán) · `OPENING_BALANCE` (v1.3: khởi tạo số lần tích `1..4` cho khách nhập sẵn bởi `ADMIN`, kèm lý do trong `note`) |
| `delta_stamps` | `INTEGER` | Không | — | Số lần tích thay đổi: `+1` · `-5` · `-1` · `+5` · `1..4` (với `OPENING_BALANCE`) |
| `note` | `TEXT` | Có | `NULL` | Ghi chú / lý do (bắt buộc khi số dư đã chạm 0 phải kẹp) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm ghi sổ |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_customer_loyalty_ledgers_customer_id: customer_id → customers(id) ON DELETE RESTRICT`, `fk_customer_loyalty_ledgers_order_id: order_id → orders(id) ON DELETE RESTRICT`, `fk_customer_loyalty_ledgers_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_customer_loyalty_ledgers_created_by_user_id: created_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_customer_loyalty_ledgers: PRIMARY KEY (id)`, `ck_customer_loyalty_ledgers_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_customer_loyalty_ledgers_event_type: CHECK (event_type IN ('EARN', 'REDEEM', 'EARN_REVERT', 'REDEEM_REVERT', 'OPENING_BALANCE'))`, `ck_customer_loyalty_ledgers_delta_consistency: CHECK ((event_type = 'EARN' AND order_id IS NOT NULL AND delta_stamps = 1) OR (event_type = 'REDEEM' AND order_id IS NOT NULL AND delta_stamps = -5) OR (event_type = 'EARN_REVERT' AND order_id IS NOT NULL AND delta_stamps = -1) OR (event_type = 'REDEEM_REVERT' AND order_id IS NOT NULL AND delta_stamps = 5) OR (event_type = 'OPENING_BALANCE' AND order_id IS NULL AND delta_stamps BETWEEN 1 AND 4 AND length(trim(COALESCE(note, ''))) > 0))`.

- **Chỉ mục:** `idx_customer_loyalty_ledgers_customer_created`, `uq_customer_loyalty_ledgers_order_earn`, `uq_customer_loyalty_ledgers_order_redeem`, `uq_customer_loyalty_ledgers_customer_opening` (`UNIQUE (customer_id) WHERE event_type = 'OPENING_BALANCE'`).

### 3.17 `inventory_losses` — Sổ hao hụt & xuất không thu tiền (append-only, `UC-07`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh sở hữu lô bị xuất hao hụt |
| `production_batch_id` | `BIGINT` | Không | — | Lô tồn kho bị trừ |
| `product_id` | `BIGINT` | Không | — | Sản phẩm của lô (chụp kèm để lọc nhanh) |
| `recorded_by_user_id` | `BIGINT` | Không | — | Người vận hành / Admin ghi nhận |
| `adjustment_of_loss_id` | `BIGINT` | Có | `NULL` | `NULL` nếu bản ghi gốc; trỏ tới bản ghi gốc nếu là bút toán điều chỉnh (`UC-07` E5) |
| `quantity` | `INTEGER` | Không | — | Số hộp thay đổi có dấu: `> 0` với bản ghi gốc (trừ tồn lô), `<> 0` với bút toán điều chỉnh (âm = hoàn lại tồn, dương = trừ thêm) |
| `reason_code` | `TEXT` | Không | — | Lý do chuẩn: `EXPIRED_DISPOSAL` · `CUSTOMER_SAMPLE` · `INTERNAL_CONSUMPTION` · `DAMAGED_STORAGE_TRANSIT` |
| `unit_actual_cost_vnd` | `INTEGER` | Không | — | Giá vốn thực tế/hộp chụp từ `production_batches.unit_actual_cost_vnd` |
| `total_loss_value_vnd` | `INTEGER` | Không | `GENERATED ALWAYS AS (quantity * unit_actual_cost_vnd) STORED` | Giá trị thiệt hại (VND), tính theo chi nhánh trên `UC-32` |
| `note` | `TEXT` | Có | `NULL` | Ghi chú; bắt buộc có nội dung khi `adjustment_of_loss_id IS NOT NULL` |
| `recorded_at` | `timestamptz` | Không | `NOW()` | Thời điểm ghi nhận |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_inventory_losses_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_inventory_losses_production_batch_id: production_batch_id → production_batches(id) ON DELETE RESTRICT`, `fk_inventory_losses_product_id: product_id → products(id) ON DELETE RESTRICT`, `fk_inventory_losses_recorded_by_user_id: recorded_by_user_id → users(id) ON DELETE RESTRICT`, `fk_inventory_losses_adjustment_of_loss_id: adjustment_of_loss_id → inventory_losses(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_inventory_losses: PRIMARY KEY (id)`, `ck_inventory_losses_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_inventory_losses_quantity_consistency: CHECK ((adjustment_of_loss_id IS NULL AND quantity > 0) OR (adjustment_of_loss_id IS NOT NULL AND quantity <> 0))`, `ck_inventory_losses_reason_code: CHECK (reason_code IN ('EXPIRED_DISPOSAL', 'CUSTOMER_SAMPLE', 'INTERNAL_CONSUMPTION', 'DAMAGED_STORAGE_TRANSIT'))`, `ck_inventory_losses_unit_actual_cost_positive: CHECK (unit_actual_cost_vnd > 0)`, `ck_inventory_losses_adjustment_requires_note: CHECK (adjustment_of_loss_id IS NULL OR length(trim(COALESCE(note, ''))) > 0)`.
- **Chỉ mục:** `idx_inventory_losses_branch_recorded`, `idx_inventory_losses_batch_recorded`.

### 3.18 `cashbook_entries` — Sổ quỹ thu chi chi nhánh (append-only, `UC-31`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh sở hữu dòng tiền |
| `created_by_user_id` | `BIGINT` | Không | — | Người / luồng nghiệp vụ tạo bút toán |
| `direction` | `TEXT` | Không | — | Chiều tiền: `IN` (Thu) · `OUT` (Chi) |
| `payment_channel` | `TEXT` | Không | — | Kênh tiền: `CASH` · `BANK_TRANSFER` |
| `source_type` | `TEXT` | Không | — | Nghiệp vụ gốc: `ORDER_PAYMENT` · `ORDER_PAYMENT_REVERSAL` · `BATCH_INGREDIENT` · `OPERATING_EXPENSE` · `OPERATING_EXPENSE_REVERSAL` (Mức 2 `UC-29`: hoàn quỹ `IN` khi `ADMIN` xóa mềm hoặc điều chỉnh chênh lệch `IN`/`OUT` khi `ADMIN` sửa phiếu chi `APPROVED` dùng `BRANCH_FUND`; dùng `source_id = NULL` để không chạm `uq_cashbook_entries_source`, ghi rõ `#id` phiếu chi trong `note`) · `MARKETING_EXPENSE` · `COD_REMITTANCE` · `OPENING_BALANCE` (nhập nhiều lần cho cả `IN` nạp thêm/đầu kỳ và `OUT` bù trừ/giảm trừ; `source_id = NULL`, bắt buộc `note` ở tầng nghiệp vụ `BIZ-010`, chỉ tác động số dư quỹ `UC-31` và **không** tính vào `UC-32`) · `INGREDIENT_RECEIPT` · `INGREDIENT_RECEIPT_REVERSAL` (Mức 2 `UC-38`: bút toán hoàn quỹ `IN` khi xóa mềm hoặc điều chỉnh chênh lệch khi sửa phiếu nhập; dùng `source_id = NULL` để không chạm `uq_cashbook_entries_source`, ghi rõ mã phiếu & `#id` trong `note`) |
| `source_id` | `BIGINT` | Có | `NULL` | ID chứng từ gốc (để chống ghi trùng bằng partial unique) |
| `amount_vnd` | `INTEGER` | Không | — | Số tiền dương (VND) |
| `occurred_at` | `timestamptz` | Không | `NOW()` | Thời điểm phát sinh dòng tiền |
| `note` | `TEXT` | Có | `NULL` | Ghi chú đối soát |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_cashbook_entries_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_cashbook_entries_created_by_user_id: created_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_cashbook_entries: PRIMARY KEY (id)`, `ck_cashbook_entries_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_cashbook_entries_direction: CHECK (direction IN ('IN', 'OUT'))`, `ck_cashbook_entries_payment_channel: CHECK (payment_channel IN ('CASH', 'BANK_TRANSFER'))`, `ck_cashbook_entries_source_type: CHECK (source_type IN ('ORDER_PAYMENT', 'ORDER_PAYMENT_REVERSAL', 'BATCH_INGREDIENT', 'OPERATING_EXPENSE', 'OPERATING_EXPENSE_REVERSAL', 'MARKETING_EXPENSE', 'COD_REMITTANCE', 'OPENING_BALANCE', 'INGREDIENT_RECEIPT', 'INGREDIENT_RECEIPT_REVERSAL'))`, `ck_cashbook_entries_amount_positive: CHECK (amount_vnd > 0)`.
- **Chỉ mục:** `uq_cashbook_entries_source` (`UNIQUE (source_type, source_id) WHERE source_id IS NOT NULL`), `idx_cashbook_entries_branch_occurred`.

### 3.19 `cod_remittances` — Phiếu nộp tiền thu hộ của Shipper (append-only, `UC-31`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh nhận nộp tiền thu hộ |
| `shipper_user_id` | `BIGINT` | Không | — | Shipper nộp tiền thu hộ |
| `recorded_by_user_id` | `BIGINT` | Không | — | Người xác nhận ghi phiếu |
| `payment_channel` | `TEXT` | Không | — | Kênh nộp: `CASH` · `BANK_TRANSFER` |
| `expected_amount_vnd` | `INTEGER` | Không | — | Tổng tiền các đơn đã thu chờ nộp (VND) |
| `remitted_amount_vnd` | `INTEGER` | Không | — | Số tiền shipper nộp thực tế (VND) |
| `variance_vnd` | `INTEGER` | Không | `GENERATED ALWAYS AS (remitted_amount_vnd - expected_amount_vnd) STORED` | Chênh lệch `Thực nộp - Tổng đã thu` |
| `note` | `TEXT` | Có | `NULL` | Ghi chú giải trình; bắt buộc khi `remitted_amount_vnd <> expected_amount_vnd` |
| `remitted_at` | `timestamptz` | Không | `NOW()` | Thời điểm ghi nhận nộp |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_cod_remittances_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_cod_remittances_shipper_user_id: shipper_user_id → users(id) ON DELETE RESTRICT`, `fk_cod_remittances_recorded_by_user_id: recorded_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_cod_remittances: PRIMARY KEY (id)`, `ck_cod_remittances_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_cod_remittances_payment_channel: CHECK (payment_channel IN ('CASH', 'BANK_TRANSFER'))`, `ck_cod_remittances_expected_non_negative: CHECK (expected_amount_vnd >= 0)`, `ck_cod_remittances_remitted_positive: CHECK (remitted_amount_vnd > 0)`, `ck_cod_remittances_variance_requires_note: CHECK (remitted_amount_vnd = expected_amount_vnd OR length(trim(COALESCE(note, ''))) > 0)`.
- **Chỉ mục:** `idx_cod_remittances_branch_remitted`, `idx_cod_remittances_shipper_remitted`.

### 3.20 `operating_expenses` — Phiếu chi vận hành chi nhánh (`UC-29`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh chịu chi phí |
| `created_by_user_id` | `BIGINT` | Không | — | Người lập phiếu (`BRANCH_OPS` hoặc `ADMIN`) |
| `reviewed_by_user_id` | `BIGINT` | Có | `NULL` | Người duyệt / từ chối (`ACCOUNTANT` hoặc `ADMIN`) |
| `category` | `TEXT` | Không | — | Danh mục: `DELIVERY_FUEL` · `FRIDGE_ELECTRICITY` · `PACKAGING_SUPPLIES` · `OTHER_OPERATING` |
| `expense_date` | `DATE` | Không | — | Ngày chi (không vượt quá hôm nay, `UC-29` E2) |
| `amount_vnd` | `INTEGER` | Không | — | Số tiền chi (VND) |
| `funding_source` | `TEXT` | Không | `'BRANCH_FUND'` | Nguồn tiền: `BRANCH_FUND` (quỹ chi nhánh) · `EXTERNAL_OUT_OF_POCKET` (chi riêng) |
| `payment_channel` | `TEXT` | Không | `'CASH'` | Kênh tiền khi chi từ quỹ: `CASH` · `BANK_TRANSFER` |
| `status` | `TEXT` | Không | `'PENDING_APPROVAL'` | Trạng thái: `PENDING_APPROVAL` · `APPROVED` · `REJECTED` |
| `note` | `TEXT` | Có | `NULL` | Ghi chú |
| `rejection_reason` | `TEXT` | Có | `NULL` | Lý do từ chối (bắt buộc khi `REJECTED`, `UC-29` E4) |
| `reviewed_at` | `timestamptz` | Có | `NULL` | Thời điểm duyệt / từ chối |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_operating_expenses_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_operating_expenses_created_by_user_id: created_by_user_id → users(id) ON DELETE RESTRICT`, `fk_operating_expenses_reviewed_by_user_id: reviewed_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_operating_expenses: PRIMARY KEY (id)`, `ck_operating_expenses_category: CHECK (category IN ('DELIVERY_FUEL', 'FRIDGE_ELECTRICITY', 'PACKAGING_SUPPLIES', 'OTHER_OPERATING'))`, `ck_operating_expenses_amount_positive: CHECK (amount_vnd > 0)`, `ck_operating_expenses_funding_source: CHECK (funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET'))`, `ck_operating_expenses_payment_channel: CHECK (payment_channel IN ('CASH', 'BANK_TRANSFER'))`, `ck_operating_expenses_status: CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED'))`, `ck_operating_expenses_rejected_requires_reason: CHECK (status <> 'REJECTED' OR length(trim(COALESCE(rejection_reason, ''))) > 0)`, `ck_operating_expenses_reviewed_consistent: CHECK ((status = 'PENDING_APPROVAL' AND reviewed_by_user_id IS NULL AND reviewed_at IS NULL) OR (status <> 'PENDING_APPROVAL' AND reviewed_by_user_id IS NOT NULL AND reviewed_at IS NOT NULL))`.
- **Chỉ mục:** `idx_operating_expenses_branch_status_date`.

### 3.21 `marketing_expenses` — Khoản chi marketing theo chi nhánh (`UC-30`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `created_by_user_id` | `BIGINT` | Không | — | Người ghi nhận (`ACCOUNTANT` hoặc `ADMIN` theo chốt `OQ-002`) |
| `category` | `TEXT` | Không | — | Hạng mục: `ADS` · `LABELS` · `PACKAGING` · `PHOTOGRAPHY` · `OTHER_MARKETING` |
| `expense_date` | `DATE` | Không | — | Ngày chi (không vượt quá hôm nay) |
| `total_amount_vnd` | `INTEGER` | Không | — | Tổng khoản chi marketing (VND) |
| `funding_source` | `TEXT` | Không | `'BRANCH_FUND'` | Nguồn tiền: `BRANCH_FUND` · `EXTERNAL_OUT_OF_POCKET` |
| `payment_channel` | `TEXT` | Không | `'CASH'` | Kênh tiền: `CASH` · `BANK_TRANSFER` |
| `note` | `TEXT` | Có | `NULL` | Ghi chú |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_marketing_expenses_created_by_user_id: created_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_marketing_expenses: PRIMARY KEY (id)`, `ck_marketing_expenses_category: CHECK (category IN ('ADS', 'LABELS', 'PACKAGING', 'PHOTOGRAPHY', 'OTHER_MARKETING'))`, `ck_marketing_expenses_total_amount_positive: CHECK (total_amount_vnd > 0)`, `ck_marketing_expenses_funding_source: CHECK (funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET'))`, `ck_marketing_expenses_payment_channel: CHECK (payment_channel IN ('CASH', 'BANK_TRANSFER'))`.
- **Chỉ mục:** `idx_marketing_expenses_date`.

### 3.22 `marketing_expense_allocations` — Phân bổ chi phí marketing theo chi nhánh (append-only, `UC-30`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `marketing_expense_id` | `BIGINT` | Không | — | Khoản chi marketing cha |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh chịu phân bổ |
| `allocated_amount_vnd` | `INTEGER` | Không | — | Số tiền phân bổ cho chi nhánh (VND) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Bắt buộc `NULL` (append-only) |

- **Khóa ngoại:** `fk_marketing_expense_allocations_marketing_expense_id: marketing_expense_id → marketing_expenses(id) ON DELETE RESTRICT`, `fk_marketing_expense_allocations_branch_id: branch_id → branches(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_marketing_expense_allocations: PRIMARY KEY (id)`, `ck_marketing_expense_allocations_not_soft_deleted: CHECK (deleted_at IS NULL)`, `ck_marketing_expense_allocations_amount_positive: CHECK (allocated_amount_vnd > 0)`.
- **Chỉ mục:** `uq_marketing_expense_allocations_expense_branch: UNIQUE (marketing_expense_id, branch_id)`, `idx_marketing_expense_allocations_branch_expense`.

### 3.23 `care_reminders` — Lịch nhắc gọi khách hàng mua lại (`UC-25`, `UC-26`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh phát sinh đơn gốc |
| `customer_id` | `BIGINT` | Không | — | Khách hàng cần nhắc gọi mua lại |
| `source_order_id` | `BIGINT` | Có | `NULL` | Đơn hoàn tất gần nhất làm căn cứ tính mốc nhắc (`NULL` khi tạo nhắc gọi đầu tiên thủ công từ hồ sơ khách ở `UC-35`) |
| `assigned_sale_user_id` | `BIGINT` | Không | — | `Sale & CSKH` phụ trách chính (chụp từ `customers.care_owner_user_id`) |
| `paid_box_quantity` | `INTEGER` | Có | `NULL` | Tổng số hộp khách trả tiền trong đơn (`SUM(order_items.paid_quantity)`); `NULL` khi `source_order_id IS NULL`, bắt buộc `> 0` khi có `source_order_id` |
| `reminder_days` | `INTEGER` | Không | — | Số ngày chờ trước khi nhắc (`3`/`4`/`5`/`6`/`7` theo 5 mốc số hộp) |
| `due_date` | `DATE` | Không | — | Ngày hẹn gọi theo lịch Việt Nam (`Asia/Ho_Chi_Minh`) |
| `status` | `TEXT` | Không | `'PENDING'` | Trạng thái: `PENDING` · `COMPLETED` · `SUPERSEDED` · `CANCELLED` |
| `superseded_by_reminder_id` | `BIGINT` | Có | `NULL` | Lịch nhắc mới thay thế khi `status = 'SUPERSEDED'` |
| `parent_reminder_id` | `BIGINT` | Có | `NULL` | Nhắc việc cha khi tạo nhắc nối tiếp từ `UC-26` (`STILL_HAS_STOCK`/`UNREACHABLE`) |
| `closed_at` | `timestamptz` | Có | `NULL` | Thời điểm đóng nhắc việc (`NULL` khi `PENDING`, bắt buộc khi đã đóng) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_care_reminders_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_care_reminders_customer_id: customer_id → customers(id) ON DELETE RESTRICT`, `fk_care_reminders_source_order_id: source_order_id → orders(id) ON DELETE RESTRICT`, `fk_care_reminders_assigned_sale_user_id: assigned_sale_user_id → users(id) ON DELETE RESTRICT`, `fk_care_reminders_superseded_by_reminder_id: superseded_by_reminder_id → care_reminders(id) ON DELETE RESTRICT`, `fk_care_reminders_parent_reminder_id: parent_reminder_id → care_reminders(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_care_reminders: PRIMARY KEY (id)`, `ck_care_reminders_source_order_paid_box: CHECK ((source_order_id IS NOT NULL AND paid_box_quantity IS NOT NULL AND paid_box_quantity > 0) OR (source_order_id IS NULL AND paid_box_quantity IS NULL))`, `ck_care_reminders_reminder_days: CHECK (reminder_days BETWEEN 1 AND 366)`, `ck_care_reminders_status: CHECK (status IN ('PENDING', 'COMPLETED', 'SUPERSEDED', 'CANCELLED'))`, `ck_care_reminders_closed_consistent: CHECK ((status = 'PENDING' AND closed_at IS NULL) OR (status <> 'PENDING' AND closed_at IS NOT NULL))`, `ck_care_reminders_superseded_consistent: CHECK (status = 'SUPERSEDED' OR superseded_by_reminder_id IS NULL)`, `ck_care_reminders_parent_not_self: CHECK (parent_reminder_id IS NULL OR parent_reminder_id <> id)`.
- **Chỉ mục:** `uq_care_reminders_customer_pending` (`UNIQUE (customer_id) WHERE status = 'PENDING' AND deleted_at IS NULL`), `uq_care_reminders_source_order_active` (`UNIQUE (source_order_id) WHERE source_order_id IS NOT NULL AND parent_reminder_id IS NULL AND deleted_at IS NULL`), `idx_care_reminders_owner_status_due` (`(assigned_sale_user_id, status, due_date ASC) WHERE deleted_at IS NULL`), `idx_care_reminders_branch_status_due` (`(branch_id, status, due_date ASC) WHERE deleted_at IS NULL`), `idx_care_reminders_parent_id` (`(parent_reminder_id) WHERE parent_reminder_id IS NOT NULL AND deleted_at IS NULL`).

### 3.24 `customer_care_logs` — Lịch sử chăm sóc khách hàng (append-only, `UC-26`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Có | `NULL` | Chi nhánh phát sinh chăm sóc |
| `customer_id` | `BIGINT` | Không | — | Khách hàng được chăm sóc |
| `care_reminder_id` | `BIGINT` | Có | `NULL` | Nhắc việc liên quan (nếu có) |
| `actor_user_id` | `BIGINT` | Không | — | Người gọi / người cập nhật |
| `outcome_code` | `TEXT` | Không | — | Kết quả: `REORDERED` · `STILL_HAS_STOCK` · `TASTE_MISMATCH` · `UNREACHABLE` · `NOTE_ADDED` · `CARE_RESUMED` |
| `taste_reason` | `TEXT` | Có | `NULL` | Lý do không hợp khẩu vị (bắt buộc khi `TASTE_MISMATCH`) |
| `next_follow_up_date` | `DATE` | Có | `NULL` | Ngày gọi lại (bắt buộc khi `STILL_HAS_STOCK` / `UNREACHABLE`) |
| `follow_up_reminder_id` | `BIGINT` | Có | `NULL` | Nhắc việc nối tiếp vừa tạo |
| `note` | `TEXT` | Có | `NULL` | Ghi chú phản hồi của khách hoặc ghi chú bổ sung |
| `contacted_at` | `timestamptz` | Không | `NOW()` | Thời điểm ghi nhận chăm sóc |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_customer_care_logs_branch_id: branch_id → branches(id) ON DELETE RESTRICT`, `fk_customer_care_logs_customer_id: customer_id → customers(id) ON DELETE RESTRICT`, `fk_customer_care_logs_care_reminder_id: care_reminder_id → care_reminders(id) ON DELETE RESTRICT`, `fk_customer_care_logs_actor_user_id: actor_user_id → users(id) ON DELETE RESTRICT`, `fk_customer_care_logs_follow_up_reminder_id: follow_up_reminder_id → care_reminders(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_customer_care_logs: PRIMARY KEY (id)`, `ck_customer_care_logs_outcome_code: CHECK (outcome_code IN ('REORDERED', 'STILL_HAS_STOCK', 'TASTE_MISMATCH', 'UNREACHABLE', 'NOTE_ADDED', 'CARE_RESUMED'))`, `ck_customer_care_logs_taste_reason`, `ck_customer_care_logs_follow_up_date`, `ck_customer_care_logs_note_required`.
- **Chỉ mục:** `uq_customer_care_logs_reminder_outcome` (`UNIQUE (care_reminder_id) WHERE care_reminder_id IS NOT NULL AND outcome_code IN ('REORDERED', 'STILL_HAS_STOCK', 'TASTE_MISMATCH', 'UNREACHABLE') AND deleted_at IS NULL`), `idx_customer_care_logs_customer_contacted` (`(customer_id, contacted_at DESC, id DESC) WHERE deleted_at IS NULL`), `idx_customer_care_logs_actor_contacted` (`(actor_user_id, contacted_at DESC) WHERE deleted_at IS NULL`).

### 3.25 `ingredients` — Danh mục nguyên liệu *(v1.7, `UC-38`)*

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `code` | `TEXT` | Không | — | Mã nguyên liệu (`DUONG`, `MUOI`, `SUA_DAC`, `SUA_TUOI`, `HU_DUNG`, `NEP_CAM`) |
| `name` | `TEXT` | Không | — | Tên nguyên liệu |
| `unit` | `TEXT` | Không | — | Đơn vị nhập (`kg`, `hộp`, `hũ`) |
| `is_active` | `BOOLEAN` | Không | `true` | Đang sử dụng hay không |
| `created_at`, `updated_at`, `deleted_at` | `timestamptz` | — | `NOW()` / `NULL` | 4 cột kiểm toán chuẩn |

- **Khóa ngoại:** Không có. `ck_ingredients_code_name_unit_not_blank`; `uq_ingredients_code_active`, `uq_ingredients_name_active`.

### 3.26 `ingredient_receipts` — Phiếu nhập kho = lô nhập FIFO *(v1.7, `UC-38`)*

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh nhập kho |
| `ingredient_id` | `BIGINT` | Không | — | Nguyên liệu |
| `created_by_user_id` | `BIGINT` | Không | — | Người nhập |
| `receipt_code` | `TEXT` | Không | — | Mã phiếu nhập (`PN-SG-20261224-01`) |
| `received_date` | `DATE` | Không | — | Ngày nhập (không tương lai) |
| `quantity_received` | `NUMERIC(12,3)` | Không | — | Số lượng nhập (`> 0`) |
| `remaining_quantity` | `NUMERIC(12,3)` | Không | — | Số lượng còn lại của lô (`0..quantity_received`; cache có chủ đích) |
| `unit_cost_vnd` | `INTEGER` | Không | — | Đơn giá nhập (VND/đơn vị) |
| `total_cost_vnd` | `INTEGER` | Không | — | Tổng tiền lô (`ROUND(quantity_received * unit_cost_vnd)`) |
| `funding_source` | `TEXT` | Không | `'BRANCH_FUND'` | `BRANCH_FUND` · `EXTERNAL_OUT_OF_POCKET` |
| `payment_channel` | `TEXT` | Không | `'CASH'` | `CASH` · `BANK_TRANSFER` |
| `note` | `TEXT` | Có | `NULL` | Ghi chú |
| `created_at`, `updated_at`, `deleted_at` | `timestamptz` | — | `NOW()` / `NULL` | 4 cột kiểm toán chuẩn |

- **Khóa ngoại:** `branch_id → branches(id)`, `ingredient_id → ingredients(id)`, `created_by_user_id → users(id)` (`ON DELETE RESTRICT`).
- **Ràng buộc:** `ck_ingredient_receipts_remaining_range: CHECK (remaining_quantity >= 0 AND remaining_quantity <= quantity_received)`, `ck_ingredient_receipts_amount_positive: CHECK (quantity_received > 0 AND unit_cost_vnd > 0 AND total_cost_vnd > 0)`.
- **Chỉ mục:** `uq_ingredient_receipts_code_active`, `idx_ingredient_receipts_fifo` (`(branch_id, ingredient_id, received_date ASC, created_at ASC, id ASC) WHERE remaining_quantity > 0 AND deleted_at IS NULL`).
- **Xóa mềm 60 phút (Mức 2 `UC-38`):** `DELETE` trong 60 phút đầu khi lô chưa phát sinh xuất dùng/kiểm kê đặt `deleted_at = NOW(), remaining_quantity = 0, updated_at = NOW()` (giữ nguyên dòng cũ; không xóa cứng).

### 3.27 `ingredient_stock_movements` — Sổ xuất/nhập/điều chỉnh nguyên liệu (append-only, `UC-38`, `UC-04`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh |
| `ingredient_id` | `BIGINT` | Không | — | Nguyên liệu |
| `ingredient_receipt_id` | `BIGINT` | Có | `NULL` | Lô nhập liên quan |
| `production_batch_id` | `BIGINT` | Có | `NULL` | Mẻ nấu liên quan (`ISSUE_BATCH`) |
| `created_by_user_id` | `BIGINT` | Không | — | Người thực hiện |
| `movement_type` | `TEXT` | Không | — | `RECEIPT` · `ISSUE_BATCH` · `ADJUSTMENT` |
| `quantity_delta` | `NUMERIC(12,3)` | Không | — | Thay đổi có dấu (`<> 0`) |
| `unit_cost_vnd` | `INTEGER` | Không | — | Đơn giá xuất/nhập (`> 0`) |
| `total_value_vnd` | `INTEGER` | Không | — | Thành tiền (`> 0`) |
| `reason_code` | `TEXT` | Có | `NULL` | Lý do điều chỉnh (bắt buộc khi `ADJUSTMENT`) |
| `note` | `TEXT` | Có | `NULL` | Ghi chú |
| `occurred_at` | `timestamptz` | Không | `NOW()` | Thời điểm phát sinh |
| `created_at`, `updated_at`, `deleted_at` | `timestamptz` | — | `NOW()` / `NULL` | `ck_ingredient_stock_movements_not_soft_deleted: CHECK (deleted_at IS NULL)` |

- **Khóa ngoại:** `branch_id → branches(id)`, `ingredient_id → ingredients(id)`, `ingredient_receipt_id → ingredient_receipts(id)`, `production_batch_id → production_batches(id)`, `created_by_user_id → users(id)`.
- **Ghi bù trừ sửa/xóa phiếu nhập (Mức 2 `UC-38`):** khi sửa phiếu nhập ghi `ADJUSTMENT` với `reason_code = 'RECEIPT_UPDATED'` (chỉ ghi khi `quantity_delta <> 0`, `total_value_vnd > 0`); khi xóa mềm ghi `ADJUSTMENT` với `quantity_delta = -quantity_received`, `total_value_vnd = receipt.total_cost_vnd`, `reason_code = 'RECEIPT_DELETED'`.
- **Chỉ mục:** `uq_ingredient_stock_movements_issue` (`UNIQUE (production_batch_id, ingredient_receipt_id, movement_type) WHERE production_batch_id IS NOT NULL AND ingredient_receipt_id IS NOT NULL AND movement_type = 'ISSUE_BATCH'`), `idx_ingredient_stock_movements_branch_occurred` (`(branch_id, ingredient_id, occurred_at DESC) WHERE deleted_at IS NULL`).

### 3.28 `product_recipes` — Định mức công thức theo `(chi nhánh, sản phẩm)` *(v1.7, `UC-39`)*

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `branch_id` | `BIGINT` | Không | — | Chi nhánh áp định mức |
| `product_id` | `BIGINT` | Không | — | Sản phẩm |
| `created_by_user_id` | `BIGINT` | Không | — | Người tạo |
| `name` | `TEXT` | Không | — | Tên định mức |
| `standard_output_quantity` | `INTEGER` | Không | `63` | Số hộp chuẩn cho 1 mẻ (`> 0`) |
| `is_active` | `BOOLEAN` | Không | `true` | Định mức đang áp dụng |
| `created_at`, `updated_at`, `deleted_at` | `timestamptz` | — | `NOW()` / `NULL` | 4 cột kiểm toán chuẩn |

- **Khóa ngoại:** `branch_id → branches(id)`, `product_id → products(id)`, `created_by_user_id → users(id)`.
- **Chỉ mục:** `uq_product_recipes_branch_product_active` (`UNIQUE (branch_id, product_id) WHERE is_active = true AND deleted_at IS NULL`), `uq_product_recipes_branch_name_active`.

### 3.29 `recipe_items` — Dòng nguyên liệu của định mức *(v1.7, `UC-39`)*

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `recipe_id` | `BIGINT` | Không | — | Định mức cha |
| `ingredient_id` | `BIGINT` | Không | — | Nguyên liệu |
| `quantity_per_batch` | `NUMERIC(12,3)` | Không | — | Lượng tiêu hao cho 1 mẻ chuẩn (`> 0`) |
| `created_at`, `updated_at`, `deleted_at` | `timestamptz` | — | `NOW()` / `NULL` | 4 cột kiểm toán chuẩn |

- **Khóa ngoại:** `recipe_id → product_recipes(id)`, `ingredient_id → ingredients(id)`.
- **Chỉ mục:** `uq_recipe_items_recipe_ingredient_active` (`UNIQUE (recipe_id, ingredient_id) WHERE deleted_at IS NULL`).

### 3.30 `production_batch_ingredients` — Snapshot lô nguyên liệu xuất FIFO của mẻ (append-only, `UC-04`, `UC-32`)

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `production_batch_id` | `BIGINT` | Không | — | Mẻ nấu |
| `ingredient_id` | `BIGINT` | Không | — | Nguyên liệu |
| `ingredient_receipt_id` | `BIGINT` | Không | — | Lô nhập được xuất (`1B`) |
| `recipe_id` | `BIGINT` | Có | `NULL` | Định mức áp dụng |
| `quantity_used` | `NUMERIC(12,3)` | Không | — | Lượng xuất từ lô (`> 0`) |
| `unit_cost_vnd` | `INTEGER` | Không | — | Đơn giá lô chụp tại thời điểm xuất |
| `total_cost_vnd` | `INTEGER` | Không | — | Thành tiền dòng (`> 0`) |
| `created_at`, `updated_at`, `deleted_at` | `timestamptz` | — | `NOW()` / `NULL` | `CHECK (deleted_at IS NULL)` |

- **Khóa ngoại:** `production_batch_id → production_batches(id)`, `ingredient_id → ingredients(id)`, `ingredient_receipt_id → ingredient_receipts(id)`, `recipe_id → product_recipes(id)`.
- **Chỉ mục:** `uq_production_batch_ingredients_batch_receipt` (`UNIQUE (production_batch_id, ingredient_receipt_id) WHERE deleted_at IS NULL`), `idx_production_batch_ingredients_batch`.

### 3.31 `customer_tags` — Danh mục nhãn khách hàng dùng chung *(cập nhật 2026-12-29, `UC-35`)*

| Cột | Kiểu | Null | Mặc định | Mô tả |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | Không | Tự tăng | Khóa chính |
| `name` | `TEXT` | Không | — | Tên nhãn đã trim (`1..50` ký tự); seed sẵn 8 nhãn chuẩn (`Khách VIP`, `Khách quen`, `Bạn founder`, `Khách sỉ / Đặt tiệc`, `Thích ít ngọt`, `Giao giờ hành chính`, `Giao cuối tuần`, `Khách văn phòng`) |
| `is_active` | `BOOLEAN` | Không | `true` | `true` = `Đang dùng` (cho phép chọn gắn mới); `false` = `Ngưng dùng` (giữ nguyên trên hồ sơ khách cũ và vẫn lọc được, ẩn khỏi lựa chọn gắn mới; không xóa cứng) |
| `created_by_user_id` | `BIGINT` | Có | `NULL` | Người tạo nhãn (`NULL` với 8 nhãn seed sẵn) |
| `created_at` | `timestamptz` | Không | `NOW()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | Không | `NOW()` | Thời điểm cập nhật |
| `deleted_at` | `timestamptz` | Có | `NULL` | Xóa mềm |

- **Khóa ngoại:** `fk_customer_tags_created_by_user_id: created_by_user_id → users(id) ON DELETE RESTRICT`.
- **Ràng buộc:** `pk_customer_tags: PRIMARY KEY (id)`, `ck_customer_tags_name_length: CHECK (length(trim(name)) BETWEEN 1 AND 50)`.
- **Chỉ mục:** `uq_customer_tags_name_active` (`UNIQUE (LOWER(TRIM(name))) WHERE deleted_at IS NULL`), `idx_customer_tags_active_name` (`(is_active, LOWER(name)) WHERE deleted_at IS NULL`).
- **Đồng bộ với `customers.tags`:** giữ nguyên `customers.tags TEXT[] NOT NULL DEFAULT '{}'` + `ck_customers_tags_max` (`<= 5` nhãn) + `idx_customers_tags_gin`; khi `ADMIN` sửa tên nhãn qua `PATCH /api/customer-tags/:id` (`A → B`), đồng bộ `array_replace(customers.tags, A, B)` kèm khử trùng (`DISTINCT`) trên các hồ sơ khách chưa ẩn danh (`is_anonymized = false`) đang mang nhãn `A` trong cùng transaction.

---

## 4. Sơ đồ thực thể (Mermaid ERD)

```mermaid
erDiagram
    branches ||--o{ user_branch_roles : has
    roles ||--o{ user_branch_roles : assigned_in
    users ||--o{ user_branch_roles : holds
    users ||--o{ user_sessions : owns

    products ||--o{ product_combos : defines
    branches ||--o{ production_batches : stores
    products ||--o{ production_batches : produces
    users ||--o{ production_batches : creates

    users ||--o{ customers : cares_for
    users ||--o{ customer_tags : creates
    branches ||--o{ orders : fulfills
    customers ||--o{ orders : places
    users ||--o{ orders : handles

    orders ||--o{ order_items : contains
    products ||--o{ order_items : referenced_in
    product_combos ||--o{ order_items : applied_to
    orders ||--o{ order_status_histories : logs
    users ||--o{ order_status_histories : changes

    order_items ||--o{ batch_allocations : allocates
    production_batches ||--o{ batch_allocations : deducts
    users ||--o{ batch_allocations : executes

    orders ||--o{ order_payments : settled_by
    users ||--o{ order_payments : collects

    users ||--o{ audit_logs : triggers
    branches ||--o{ audit_logs : scoped_to

    customers ||--o{ customer_loyalty_ledgers : owns
    orders ||--o{ customer_loyalty_ledgers : triggers
    branches ||--o{ customer_loyalty_ledgers : scoped_to
    users ||--o{ customer_loyalty_ledgers : writes

    branches ||--o{ inventory_losses : scoped_to
    production_batches ||--o{ inventory_losses : deducts_loss
    products ||--o{ inventory_losses : referenced_in
    users ||--o{ inventory_losses : records
    inventory_losses ||--o{ inventory_losses : adjusts

    branches ||--o{ cashbook_entries : owns
    users ||--o{ cashbook_entries : writes

    branches ||--o{ cod_remittances : receives
    users ||--o{ cod_remittances : shipper_submits

    branches ||--o{ operating_expenses : incurs
    users ||--o{ operating_expenses : requests_reviews

    users ||--o{ marketing_expenses : records
    marketing_expenses ||--o{ marketing_expense_allocations : splits_to
    branches ||--o{ marketing_expense_allocations : bears

    branches ||--o{ care_reminders : scoped_to
    customers ||--o{ care_reminders : cared_by
    orders ||--o{ care_reminders : triggers
    users ||--o{ care_reminders : assigned_to
    care_reminders ||--o{ care_reminders : supersedes
    care_reminders ||--o{ care_reminders : follows_up
    care_reminders ||--o{ customer_care_logs : records
    customers ||--o{ customer_care_logs : has_care_history
    users ||--o{ customer_care_logs : performs

    branches ||--o{ ingredient_receipts : stores
    ingredients ||--o{ ingredient_receipts : received_as
    users ||--o{ ingredient_receipts : creates
    branches ||--o{ ingredient_stock_movements : tracks
    ingredients ||--o{ ingredient_stock_movements : moves
    ingredient_receipts ||--o{ ingredient_stock_movements : from_lot
    production_batches ||--o{ ingredient_stock_movements : consumes
    branches ||--o{ product_recipes : defines
    products ||--o{ product_recipes : recipe_for
    product_recipes ||--o{ recipe_items : contains
    ingredients ||--o{ recipe_items : measured_in
    production_batches ||--o{ production_batch_ingredients : snapshots
    ingredient_receipts ||--o{ production_batch_ingredients : issued_from
    ingredients ||--o{ production_batch_ingredients : uses
    product_recipes ||--o{ production_batch_ingredients : based_on
```

---

## 5. Danh sách Index kèm lý do gắn truy vấn thật

| Tên Index | Bảng & Cột | Loại | Use Case & Truy vấn thật phục vụ |
|---|---|---|---|
| `uq_branches_code_active` | `branches(code) WHERE deleted_at IS NULL` | Partial Unique | `UC-01`..`UC-32`: tra cứu nhanh chi nhánh `SG` / `BL`, chống trùng mã |
| `uq_branches_name_active` | `branches(name) WHERE deleted_at IS NULL` | Partial Unique | Seed danh mục + `UC-03` E1: chặn trùng tên chi nhánh khi seed Sài Gòn/Bảo Lộc hoặc cập nhật thông tin chi nhánh (bước 2) |
| `uq_roles_code_active` | `roles(code) WHERE deleted_at IS NULL` | Partial Unique | `UC-01`: nạp vai trò nhanh khi đăng nhập |
| `uq_roles_name_active` | `roles(LOWER(name)) WHERE deleted_at IS NULL` | Partial Unique | Seed danh mục + `UC-01`: chống trùng tên hiển thị 5 chức vụ chuẩn khi seed cố định và nạp danh sách chức vụ lúc đăng nhập |
| `uq_users_username_active` | `users(username) WHERE deleted_at IS NULL` | Partial Unique | `UC-01`: truy vấn đăng nhập theo `username` + đếm sai 5 lần |
| `uq_users_phone_active` | `users(phone) WHERE phone IS NOT NULL AND deleted_at IS NULL` | Partial Unique | Seed nhân sự + `UC-33` E7: chặn trùng SĐT liên hệ giữa các tài khoản nhân sự khi seed 5 founder hoặc cấp mới/cập nhật tài khoản (bước 2) |
| `idx_user_branch_roles_user_id` | `user_branch_roles(user_id) WHERE deleted_at IS NULL AND is_active = true` | Partial Index | `UC-01` / middleware `AUTH-002`: tổng hợp bộ quyền multi-role mỗi request |
| `uq_user_branch_roles_assignment_active` | `user_branch_roles(user_id, role_id, COALESCE(branch_id, 0)) WHERE deleted_at IS NULL` | Partial Unique | Seed phân quyền + `UC-33` bước 3–5: chặn gán trùng cùng 1 cặp chức vụ + phạm vi chi nhánh cho 1 nhân sự khi gán multi-role, bảo đảm `UC-01` bước 2–3 tổng hợp bộ quyền không bị lặp dòng |
| `uq_user_sessions_token_hash` | `user_sessions(token_hash)` | Unique Constraint | `UC-01` / `POST /api/auth/refresh`: xác thực Refresh Token từ cookie `HttpOnly` (`ncg_refresh`) — tra đúng 1 phiên theo hash token |
| `idx_user_sessions_user_id` | `user_sessions(user_id) WHERE revoked_at IS NULL AND deleted_at IS NULL` | Partial Index | `UC-01` / thu hồi mọi phiên khi tài khoản bị khóa |
| `uq_products_name_active` | `products(LOWER(name)) WHERE deleted_at IS NULL` | Partial Unique | `UC-02` E1: chặn trùng tên sản phẩm không phân biệt hoa thường |
| `idx_product_combos_product_id` | `product_combos(product_id) WHERE deleted_at IS NULL AND is_active = true` | Partial Index | `UC-02`, `UC-09`: lấy danh sách combo đang mở của sản phẩm |
| `uq_product_combos_product_paid_active` | `product_combos(product_id, paid_quantity) WHERE deleted_at IS NULL` | Partial Unique | `UC-02`: mỗi mốc số hộp (5/10/20) chỉ có 1 cấu hình combo hoạt động cho 1 SP |
| `uq_product_combos_product_name_active` | `product_combos(product_id, LOWER(name)) WHERE deleted_at IS NULL` | Partial Unique | `UC-02` E1: chặn trùng tên combo trên cùng 1 sản phẩm |
| `uq_production_batches_batch_code_active` | `production_batches(batch_code) WHERE deleted_at IS NULL` | Partial Unique | `UC-04`, `UC-06`: tra cứu nhanh mã lô, chống trùng mã lô |
| `idx_production_batches_branch_product_expires` | `production_batches(branch_id, product_id, expires_at ASC) WHERE deleted_at IS NULL AND remaining_quantity > 0` | Partial Index | `UC-06` xem tủ lạnh FEFO; `UC-09` tính tồn khả dụng (`expires_at > NOW()`); `UC-14` khóa dòng `SELECT ... FOR UPDATE` trừ kho FEFO |
| `uq_customers_phone_active` | `customers(phone) WHERE phone IS NOT NULL AND deleted_at IS NULL` | Partial Unique | `UC-09`, `UC-35`: tìm khách tức thì theo SĐT chuẩn hóa và chặn trùng SĐT khi tạo mới / import (`BIZ-018`); cho phép nhiều hồ sơ đã ẩn danh (`phone = NULL`) |
| `idx_customers_phone_trgm` | `customers USING gin (phone gin_trgm_ops) WHERE deleted_at IS NULL` | GIN (`pg_trgm`) | `UC-09`, `UC-35`: tìm nhanh khách theo đầu số hoặc 4 số cuối (tối thiểu 3 ký tự) tại `SCR-06` & `SCR-16` |
| `idx_customers_full_name_trgm` | `customers USING gin (LOWER(full_name) gin_trgm_ops) WHERE deleted_at IS NULL` | GIN (`pg_trgm`) | `UC-09`, `UC-35`: tìm nhanh khách theo tên, hỗ trợ gõ không dấu (tối thiểu 3 ký tự) tại `SCR-06` & `SCR-16` |
| `idx_customers_primary_branch_id` | `customers(primary_branch_id, deleted_at) WHERE deleted_at IS NULL` | Partial Index | `UC-35`: lọc danh sách khách theo chi nhánh chính (`GET /api/customers/directory`) và kiểm phạm vi chi nhánh cho `SALE_CSKH` |
| `idx_customers_tags_gin` | `customers USING gin (tags)` | GIN | `UC-35`: lọc nhanh khách theo nhãn (`?tag=...`) trên `GET /api/customers/directory` |
| `uq_orders_order_code_active` | `orders(order_code) WHERE deleted_at IS NULL` | Partial Unique | `UC-09`, `UC-14`, `UC-16`: tra cứu nhanh mã đơn |
| `idx_orders_branch_status_created` | `orders(branch_id, status, created_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-09`, `UC-14`: màn hình danh sách đơn `Chờ soạn` / `Chờ mẻ mới` / `Sẵn sàng giao` theo chi nhánh |
| `idx_orders_customer_status_created` | `orders(customer_id, status, created_at DESC) WHERE deleted_at IS NULL AND customer_id IS NOT NULL` | Partial Index | `UC-09` bước 4 & E7: kiểm tra khách đã có đơn `COMPLETED` **giao tận nơi** (`delivery_method = 'INTERNAL_BIKE'`) để gắn `Freeship đơn đầu` — đơn `SELF_PICKUP` (mua tại quầy/ghé lấy) **không** làm mất quyền freeship; đồng thời phát hiện trùng đơn trong ngày theo `customer_id` |
| `idx_orders_shipper_status` | `orders(assigned_shipper_user_id, status) WHERE deleted_at IS NULL` | Partial Index | `UC-14` bước 5: shipper chỉ thấy đơn được phân công cho mình |
| `idx_orders_is_historical` | `orders(branch_id, is_historical) WHERE deleted_at IS NULL` | Partial Index | `UC-37`, `UC-32`: lọc nhanh đơn hàng lịch sử theo chi nhánh và phục vụ đối soát giá vốn lịch sử |
| `idx_order_items_order_id` | `order_items(order_id) WHERE deleted_at IS NULL` | Partial Index | `UC-09`, `UC-14`: tải chi tiết dòng sản phẩm của đơn |
| `idx_order_status_histories_order_changed` | `order_status_histories(order_id, changed_at DESC)` | Index | `UC-09`, `UC-14`: hiển thị dòng thời gian chuyển trạng thái trên chi tiết đơn |
| `idx_batch_allocations_order_item_id` | `batch_allocations(order_item_id)` | Index | `UC-14`, `UC-32`: cộng dồn giá vốn thực xuất theo từng đơn |
| `idx_batch_allocations_batch_allocated` | `batch_allocations(production_batch_id, allocated_at DESC)` | Index | `UC-06`, `UC-14`: truy vết một lô đã xuất cho những đơn nào |
| `uq_order_payments_order_id_active` | `order_payments(order_id) WHERE deleted_at IS NULL` | Partial Unique | `UC-16` E3: chống thu trùng 2 lần cho cùng 1 đơn hàng ở tầng CSDL |
| `idx_order_payments_paid_at` | `order_payments(paid_at) WHERE deleted_at IS NULL` | Partial Index | `UC-32`: lọc các giao dịch thu tiền theo khoảng ngày kỳ báo cáo (kết hợp `orders.branch_id` tách chi nhánh) |
| `idx_customer_loyalty_ledgers_customer_created` | `customer_loyalty_ledgers(customer_id, created_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-09`: tra cứu tiến độ `x/5 lần` và lịch sử tích điểm của khách ngay khi nhập SĐT tại `SCR-06` |
| `uq_customer_loyalty_ledgers_order_earn` | `customer_loyalty_ledgers(order_id) WHERE event_type = 'EARN'` | Partial Unique | `UC-16`: chống cộng trùng lần tích cho cùng 1 đơn (double-tap khi mạng 4G/5G yếu) |
| `uq_customer_loyalty_ledgers_order_redeem` | `customer_loyalty_ledgers(order_id) WHERE event_type = 'REDEEM'` | Partial Unique | `UC-09`: mỗi đơn chỉ được đổi thưởng 1 lần (không trừ 2 lần 5 lần tích) |
| `uq_customer_loyalty_ledgers_customer_opening` | `customer_loyalty_ledgers(customer_id) WHERE event_type = 'OPENING_BALANCE'` | Partial Unique | `UC-35`: mỗi khách chỉ được khởi tạo số lần tích ban đầu (`OPENING_BALANCE`) tối đa 1 lần |
| `idx_inventory_losses_branch_recorded` | `inventory_losses(branch_id, recorded_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-07`, `UC-32`: lọc lịch sử hao hụt và tổng hợp thiệt hại theo chi nhánh/kỳ |
| `idx_inventory_losses_batch_recorded` | `inventory_losses(production_batch_id, recorded_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-07`: tra cứu lịch sử hao hụt & điều chỉnh theo từng lô |
| `uq_cashbook_entries_source` | `cashbook_entries(source_type, source_id) WHERE source_id IS NOT NULL` | Partial Unique | `UC-31`: chống ghi trùng dòng tiền cho cùng một chứng từ gốc |
| `idx_cashbook_entries_branch_occurred` | `cashbook_entries(branch_id, occurred_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-31`: hiển thị sổ quỹ theo chi nhánh và khoảng thời gian |
| `idx_cod_remittances_branch_remitted` | `cod_remittances(branch_id, remitted_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-31`: Kế toán/Admin/BRANCH_OPS đối soát nộp thu hộ theo chi nhánh |
| `idx_cod_remittances_shipper_remitted` | `cod_remittances(shipper_user_id, remitted_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-31`: Shipper xem danh sách phiếu nộp thu hộ của chính mình |
| `idx_operating_expenses_branch_status_date` | `operating_expenses(branch_id, expense_date DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-29`, `UC-32`: lọc phiếu chi vận hành theo chi nhánh/trạng thái/kỳ |
| `idx_marketing_expenses_date` | `marketing_expenses(expense_date DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-30`: danh sách chi phí marketing theo kỳ |
| `uq_marketing_expense_allocations_expense_branch` | `marketing_expense_allocations(marketing_expense_id, branch_id)` | Unique Constraint | `UC-30`: mỗi khoản chi chỉ phân bổ tối đa 1 dòng cho từng chi nhánh |
| `idx_marketing_expense_allocations_branch_expense` | `marketing_expense_allocations(branch_id, marketing_expense_id) WHERE deleted_at IS NULL` | Partial Index | `UC-30`, `UC-32`: tổng hợp chi phí marketing theo từng chi nhánh |
| `uq_care_reminders_customer_pending` | `care_reminders(customer_id) WHERE status = 'PENDING' AND deleted_at IS NULL` | Partial Unique | `UC-25` E1/E3: mỗi khách chỉ có tối đa 1 lịch nhắc mua lại đang mở tại mức CSDL |
| `uq_care_reminders_source_order_active` | `care_reminders(source_order_id) WHERE parent_reminder_id IS NULL AND deleted_at IS NULL` | Partial Unique | `UC-25`, `UC-26`: chống tạo 2 nhắc gốc từ cùng 1 đơn hoàn tất, đồng thời cho phép nhắc nối tiếp (`parent_reminder_id IS NOT NULL`) |
| `idx_care_reminders_owner_status_due` | `care_reminders(assigned_sale_user_id, status, due_date ASC) WHERE deleted_at IS NULL` | Partial Index | `UC-25`: danh sách nhắc hôm nay/quá hạn cho đúng `SALE_CSKH` phụ trách |
| `idx_care_reminders_branch_status_due` | `care_reminders(branch_id, status, due_date ASC) WHERE deleted_at IS NULL` | Partial Index | `UC-25`: danh sách nhắc theo chi nhánh cho `ADMIN` |
| `idx_care_reminders_parent_id` | `care_reminders(parent_reminder_id) WHERE parent_reminder_id IS NOT NULL AND deleted_at IS NULL` | Partial Index | `UC-26`: truy vết nhắc nối tiếp từ nhắc việc cha |
| `uq_customer_care_logs_reminder_outcome` | `customer_care_logs(care_reminder_id) WHERE care_reminder_id IS NOT NULL AND outcome_code IN ('REORDERED', 'STILL_HAS_STOCK', 'TASTE_MISMATCH', 'UNREACHABLE') AND deleted_at IS NULL` | Partial Unique | `UC-26` E5: khóa cứng mỗi nhắc việc chỉ ghi tối đa 1 kết quả chăm sóc, chống gửi đúp song song |
| `idx_customer_care_logs_customer_contacted` | `customer_care_logs(customer_id, contacted_at DESC, id DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-26` TC-108: hiển thị lịch sử chăm sóc khách theo thời gian giảm dần |
| `idx_customer_care_logs_actor_contacted` | `customer_care_logs(actor_user_id, contacted_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-26`: tra cứu lịch sử chăm sóc theo người thực hiện
| `uq_ingredients_code_active` | `ingredients(code) WHERE deleted_at IS NULL` | Partial Unique | `UC-38`, `UC-39`: seed 6 nguyên liệu mẫu và chặn trùng mã nguyên liệu (`BIZ-025`) |
| `uq_ingredients_name_active` | `ingredients(LOWER(name)) WHERE deleted_at IS NULL` | Partial Unique | `UC-38`, `UC-39`: chặn trùng tên nguyên liệu không phân biệt hoa thường (`BIZ-025`) |
| `idx_ingredient_receipts_fifo` | `ingredient_receipts(branch_id, ingredient_id, received_date ASC, created_at ASC, id ASC) WHERE remaining_quantity > 0 AND deleted_at IS NULL` | Partial Index | `UC-04`, `UC-38`: khóa và xuất lô FIFO cũ nhất trước khi trừ tồn nguyên liệu (`1B`) |
| `uq_ingredient_receipts_code_active` | `ingredient_receipts(receipt_code) WHERE deleted_at IS NULL` | Partial Unique | `UC-38`: chống trùng mã phiếu nhập (`BIZ-025`) |
| `uq_ingredient_stock_movements_issue` | `ingredient_stock_movements(production_batch_id, ingredient_receipt_id, movement_type) WHERE production_batch_id IS NOT NULL AND ingredient_receipt_id IS NOT NULL AND movement_type = 'ISSUE_BATCH'` | Partial Unique | `UC-04`: chống ghi trùng xuất cùng lô cho cùng mẻ |
| `idx_ingredient_stock_movements_branch_occurred` | `ingredient_stock_movements(branch_id, ingredient_id, occurred_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-38`: lịch sử xuất/nhập/điều chỉnh theo chi nhánh + nguyên liệu |
| `uq_product_recipes_branch_product_active` | `product_recipes(branch_id, product_id) WHERE is_active = true AND deleted_at IS NULL` | Partial Unique | `UC-39`, `UC-04`: tối đa 1 định mức active cho `(chi nhánh, sản phẩm)` |
| `uq_product_recipes_branch_name_active` | `product_recipes(branch_id, LOWER(name)) WHERE deleted_at IS NULL` | Partial Unique | `UC-39`: chống trùng tên định mức trong cùng chi nhánh (`BIZ-025`) |
| `uq_recipe_items_recipe_ingredient_active` | `recipe_items(recipe_id, ingredient_id) WHERE deleted_at IS NULL` | Partial Unique | `UC-39`: mỗi nguyên liệu tối đa 1 dòng trong định mức |
| `uq_production_batch_ingredients_batch_receipt` | `production_batch_ingredients(production_batch_id, ingredient_receipt_id) WHERE deleted_at IS NULL` | Partial Unique | `UC-04`: chống ghi trùng snapshot lô cho cùng mẻ |
| `idx_production_batch_ingredients_batch` | `production_batch_ingredients(production_batch_id) WHERE deleted_at IS NULL` | Partial Index | `UC-04`, `UC-32`: tải chi tiết nguyên liệu/lô đã xuất của mẻ nấu
| `idx_ingredient_receipts_fifo` | `ingredient_receipts(branch_id, ingredient_id, received_date ASC, created_at ASC, id ASC) WHERE remaining_quantity > 0 AND deleted_at IS NULL` | Partial Index | `UC-04`, `UC-38`: khóa và xuất lô FIFO cũ nhất trước khi trừ tồn nguyên liệu (`1B`) |
| `uq_ingredient_receipts_code_active` | `ingredient_receipts(receipt_code) WHERE deleted_at IS NULL` | Partial Unique | `UC-38`: chống trùng mã phiếu nhập (`BIZ-025`) |
| `uq_ingredient_stock_movements_issue` | `ingredient_stock_movements(production_batch_id, ingredient_receipt_id, movement_type) WHERE production_batch_id IS NOT NULL AND ingredient_receipt_id IS NOT NULL AND movement_type = 'ISSUE_BATCH'` | Partial Unique | `UC-04`: chống ghi trùng xuất cùng lô cho cùng mẻ |
| `idx_ingredient_stock_movements_branch_occurred` | `ingredient_stock_movements(branch_id, ingredient_id, occurred_at DESC) WHERE deleted_at IS NULL` | Partial Index | `UC-38`: lịch sử xuất/nhập/điều chỉnh theo chi nhánh + nguyên liệu |
| `uq_product_recipes_branch_product_active` | `product_recipes(branch_id, product_id) WHERE is_active = true AND deleted_at IS NULL` | Partial Unique | `UC-39`, `UC-04`: tối đa 1 định mức active cho `(chi nhánh, sản phẩm)` |
| `uq_recipe_items_recipe_ingredient_active` | `recipe_items(recipe_id, ingredient_id) WHERE deleted_at IS NULL` | Partial Unique | `UC-39`: mỗi nguyên liệu tối đa 1 dòng trong định mức |
| `uq_production_batch_ingredients_batch_receipt` | `production_batch_ingredients(production_batch_id, ingredient_receipt_id) WHERE deleted_at IS NULL` | Partial Unique | `UC-04`: chống ghi trùng snapshot lô cho cùng mẻ |
| `uq_customer_tags_name_active` | `customer_tags(LOWER(TRIM(name))) WHERE deleted_at IS NULL` | Partial Unique | `UC-35`: chặn trùng tên nhãn khách không phân biệt hoa/thường & khoảng trắng đầu/cuối trên toàn danh mục (`BIZ-018`) |
| `idx_customer_tags_active_name` | `customer_tags(is_active, LOWER(name)) WHERE deleted_at IS NULL` | Partial Index | `UC-35`: nạp danh mục nhãn `Đang dùng` cho form tạo/sửa khách và toàn bộ danh mục (kể cả `Ngưng dùng`) cho bộ lọc `SCR-16` |

---

## 5B. Kế hoạch file migration mới cho v1.1 (không sửa `001`/`002`)

> **Ràng buộc tương thích ngược khi rollback:** giữ nguyên tuyệt đối `001_init_auth_and_audit.{up,down}.sql` và `002_init_orders_and_catalog.{up,down}.sql`. Migration mới chỉ **bổ sung thuần** (6 bảng mới + thay thế có kiểm soát `ck_audit_logs_action_type` theo tập bao trên cũ). Khi rollback container `api`/`web` về v1.0.0 (`2f03c48`), schema 22 bảng vẫn tương thích 100% với mã nguồn v1.0 vì không sửa/xóa cột, kiểu hay ràng buộc v1.0 hiện hành (tập `action_type` chỉ mở rộng bao trên tập cũ).

- **Tệp `src/api/db/migrations/003_v1_1_losses_cashbook_expenses.up.sql`:**
  1. `CREATE TABLE inventory_losses` + `ck_*` + 2 index `idx_inventory_losses_*`.
  2. `CREATE TABLE cashbook_entries` + `ck_*` + `uq_cashbook_entries_source` + `idx_cashbook_entries_branch_occurred`.
  3. `CREATE TABLE cod_remittances` + `ck_*` + 2 index `idx_cod_remittances_*`.
  4. `CREATE TABLE operating_expenses` + `ck_*` + `idx_operating_expenses_branch_status_date`.
  5. `CREATE TABLE marketing_expenses` + `ck_*` + `idx_marketing_expenses_date`.
  6. `CREATE TABLE marketing_expense_allocations` + `ck_*` + `uq_marketing_expense_allocations_expense_branch` + `idx_marketing_expense_allocations_branch_expense`.
  7. `ALTER TABLE audit_logs DROP CONSTRAINT ck_audit_logs_action_type; ALTER TABLE audit_logs ADD CONSTRAINT ck_audit_logs_action_type CHECK (action_type IN (/* 12 mã v1.0 + 7 mã v1.1 */));`.
- **Tệp `src/api/db/migrations/003_v1_1_losses_cashbook_expenses.down.sql`:** khôi phục `ck_audit_logs_action_type` về 12 mã v1.0 rồi `DROP TABLE` ngược thứ tự (`marketing_expense_allocations`, `marketing_expenses`, `operating_expenses`, `cod_remittances`, `cashbook_entries`, `inventory_losses`).
- **Kiểm chứng:** chạy `up` → kiểm 22 bảng & ràng buộc mới → chạy `down` → kiểm 16 bảng v1.0 nguyên vẹn → chạy lại `up` để sẵn sàng phát triển.

---

## 5C. Kế hoạch file migration mới cho v1.3 (`006_v1_3_customer_management`, không sửa `001`–`005`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`005`. Migration `006` chỉ bổ sung thuần cột/bảng mới với mặc định `NULL` hoặc `false`/`'{}'`, nới lỏng các `CHECK`/`UNIQUE` theo chiều bao trên tập cũ (khi rollback container về `v1.2`, schema vẫn tương thích 100%).

- **Tệp `src/api/db/migrations/006_v1_3_customer_management.up.sql`:**
  1. `ALTER TABLE customers` thêm 8 cột mới (`primary_branch_id`, `source_channel`, `tags`, `note`, `has_prior_delivery_history`, `is_anonymized`, `anonymized_at`, `anonymized_reason`, cùng FK `fk_customers_primary_branch_id`), cập nhật `ck_customers_phone_format`, thêm 4 `ck_*` mới; backfill `primary_branch_id` cho khách hiện có theo đơn gần nhất hoặc chi nhánh `SG`.
  2. Thay thế có kiểm soát `uq_customers_phone_active` (`WHERE phone IS NOT NULL AND deleted_at IS NULL`) và thêm 2 index `idx_customers_primary_branch_id`, `idx_customers_tags_gin`.
  3. `ALTER TABLE customer_loyalty_ledgers`: nới `order_id` thành `NULL`-able, mở rộng `ck_customer_loyalty_ledgers_event_type` (`+OPENING_BALANCE`), cập nhật `ck_customer_loyalty_ledgers_delta_consistency`, thêm `uq_customer_loyalty_ledgers_customer_opening`.
  4. `ALTER TABLE care_reminders`: nới `source_order_id` và `paid_box_quantity` thành `NULL`-able, thay `ck_care_reminders_paid_box_positive` bằng `ck_care_reminders_source_order_paid_box`, cập nhật `uq_care_reminders_source_order_active` thêm `source_order_id IS NOT NULL`.
  5. `ALTER TABLE audit_logs`: thay `ck_audit_logs_action_type` mở rộng 23 → **29 mã** (`+CUSTOMER_CREATED`, `+CUSTOMER_UPDATED`, `+CUSTOMER_OWNER_CHANGED`, `+CUSTOMER_ANONYMIZED`, `+CUSTOMER_IMPORTED`, `+LOYALTY_OPENING_BALANCE`).
- **Tệp `src/api/db/migrations/006_v1_3_customer_management.down.sql`:** khôi phục ngược các `CHECK`/`UNIQUE`/`NOT NULL` và xóa các cột/index mới thêm ở `up`.

---

## 5D. Kế hoạch file migration mới cho v1.4 (`007_v1_4_historical_orders`, không sửa `001`–`006`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`006`. Migration `007` chỉ bổ sung thuần cột mới với mặc định `false`/`NULL` và nới lỏng `CHECK` theo chiều bao trên tập cũ (`ck_audit_logs_action_type` mở rộng 29 → 30 mã), bảo đảm rollback container về `v1.3.0` vẫn tương thích 100%.

- **Tệp `src/api/db/migrations/007_v1_4_historical_orders.up.sql`:**
  1. `ALTER TABLE orders` thêm `is_historical BOOLEAN NOT NULL DEFAULT false`, `historical_cogs_vnd INTEGER NULL`; thêm `ck_orders_historical_cogs_valid`, `ck_orders_historical_cogs_only_historical`; cập nhật `ck_orders_delivery_requires_address` và `ck_orders_delivery_requires_customer` cho phép `is_historical = true`; tạo index `idx_orders_is_historical`.
  2. `ALTER TABLE audit_logs`: thay `ck_audit_logs_action_type` mở rộng 29 → **30 mã** (`+HISTORICAL_ORDER_CREATED`).
- **Tệp `src/api/db/migrations/007_v1_4_historical_orders.down.sql`:** khôi phục `ck_audit_logs_action_type` về 29 mã; thả `idx_orders_is_historical`; khôi phục 2 `ck_orders_delivery_*` ban đầu; xóa 2 `ck_orders_historical_*` và 2 cột mới.

---

## 5E. Kế hoạch file migration mới cho v1.5 (`008_v1_5_user_management`, không sửa `001`–`007`)

> **Kết luận rà soát `UC-33`:** Các bảng `users`, `roles`, `user_branch_roles`, `user_sessions` và toàn bộ ràng buộc/index liên quan (`uq_users_username_active`, `uq_users_phone_active`, `uq_user_branch_roles_assignment_active`, `idx_user_sessions_user_id`) đã có sẵn từ migration `001` → **không cần thêm bảng mới (vẫn 24 bảng) hay thêm cột mới**.
>
> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`007`. Migration `008` chỉ nới rộng `ck_audit_logs_action_type` theo chiều bao trên tập cũ (30 → **35 mã**) để ghi log nền `UC-34` cho mọi thao tác quản trị tài khoản nhân sự, bảo đảm rollback container về `v1.4.1` vẫn tương thích 100%.

- **Tệp `src/api/db/migrations/008_v1_5_user_management.up.sql`:**
  1. `ALTER TABLE audit_logs DROP CONSTRAINT ck_audit_logs_action_type;`
  2. `ALTER TABLE audit_logs ADD CONSTRAINT ck_audit_logs_action_type CHECK (action_type IN (/* 30 mã v1.4 + 5 mã UC-33 */));` với 5 mã mới: `USER_CREATED`, `USER_UPDATED`, `USER_STATUS_CHANGED`, `USER_PASSWORD_RESET`, `USER_SESSIONS_REVOKED`.
- **Tệp `src/api/db/migrations/008_v1_5_user_management.down.sql`:** khôi phục `ck_audit_logs_action_type` về đúng 30 mã v1.4.
- **Kiểm chứng:** chạy `up` → đủ 35 mã trong `ck_audit_logs_action_type`; chạy `down` → trả đúng 30 mã; chạy lại `up` để sẵn sàng phát triển.

---

## 5F. Kế hoạch file migration mới cho v1.6 (`009_v1_6_accountant_branch_scope`, không sửa `001`–`008`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`008`. Migration `009` không thêm bảng/cột mới (vẫn **24 bảng**, 35 mã `audit_logs`); chỉ cập nhật cờ trên bảng `roles` và chuyển đổi an toàn dữ liệu `user_branch_roles` hiện có của `ACCOUNTANT` (`GLOBAL → BRANCH / SG`) theo quyết định `1B`, `6A`.

- **Tệp `src/api/db/migrations/009_v1_6_accountant_branch_scope.up.sql` (idempotent cho cả Staging lẫn Production):**
  1. `UPDATE roles SET is_global_scope_required = false, is_single_branch_required = true, updated_at = NOW() WHERE code = 'ACCOUNTANT' AND deleted_at IS NULL;`
  2. Chuyển các dòng `user_branch_roles` đang hoạt động (`deleted_at IS NULL AND is_active = true`) có `role_id` là `ACCOUNTANT` và `scope_type = 'GLOBAL'` sang `scope_type = 'BRANCH'`, `branch_id` là chi nhánh `SG` (`ACTIVE`); xử lý tránh trùng `uq_user_branch_roles_assignment_active` nếu người dùng đã có sẵn dòng `ACCOUNTANT / SG`.
- **Tệp `src/api/db/migrations/009_v1_6_accountant_branch_scope.down.sql`:** hoàn tác cờ `roles` của `ACCOUNTANT` về `is_global_scope_required = true, is_single_branch_required = false`; khôi phục an toàn bản ghi tương ứng.
- **Kiểm chứng:** chạy `up → down → up` trên PostgreSQL 16 tạm (`8 → 9 → 8 → 9` migration), xác nhận `roles.ACCOUNTANT` có `is_single_branch_required = true, is_global_scope_required = false` và dòng `ketoan` chuyển sang `BRANCH / SG`.

---

## 5G. Kế hoạch file migration mới cho v1.7 (`010_v1_7_ingredient_inventory_recipes`, không sửa `001`–`009`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`009`. Migration `010` **thuần bổ sung** 6 bảng mới (`ingredients`, `ingredient_receipts`, `ingredient_stock_movements`, `product_recipes`, `recipe_items`, `production_batch_ingredients`), 3 cột mới trên `production_batches` (`recipe_id`, `ingredient_cost_source`, mở rộng `funding_source` thêm `INGREDIENT_STOCK`), mở rộng `ck_cashbook_entries_source_type` thêm `INGREDIENT_RECEIPT` và mở rộng `ck_audit_logs_action_type` từ 35 lên **40 mã** (`INGREDIENT_CREATED`, `INGREDIENT_RECEIPT_RECORDED`, `INGREDIENT_STOCK_ADJUSTED`, `RECIPE_CREATED`, `RECIPE_UPDATED`). Các `CHECK` chỉ nới rộng theo chiều bao trên tập cũ → mã nguồn `v1.6.1` vẫn tương thích 100%.

- **Tệp `src/api/db/migrations/010_v1_7_ingredient_inventory_recipes.up.sql`:** tạo 6 bảng + `fk_`/`ck_`/index `uq_`/`idx_`; `ALTER TABLE production_batches` thêm cột + FK + mở rộng `ck_production_batches_funding_source` + thêm `ck_production_batches_ingredient_cost_source`; `ALTER TABLE cashbook_entries` mở rộng `ck_cashbook_entries_source_type`; `ALTER TABLE audit_logs` mở rộng `ck_audit_logs_action_type` lên 40 mã.
- **Tệp `src/api/db/migrations/010_v1_7_ingredient_inventory_recipes.down.sql`:** khôi phục `ck_audit_logs_action_type` về 35 mã, `ck_cashbook_entries_source_type` bỏ `INGREDIENT_RECEIPT`, `production_batches` bỏ 3 cột/2 CHECK/FK, rồi `DROP TABLE` theo thứ tự ngược (`production_batch_ingredients`, `recipe_items`, `product_recipes`, `ingredient_stock_movements`, `ingredient_receipts`, `ingredients`).
- **Kiểm chứng:** chạy `up → down → up` trên PostgreSQL 16 tạm (`9 → 10 → 9 → 10` migration), xác nhận 30 bảng và 40 mã `audit_logs`.

---

## 5H. Kế hoạch file migration mới cho nâng cấp danh mục nhãn khách (`011_v1_3_customer_tags`, không sửa `001`–`010`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`010`. Migration `011` **thuần bổ sung** 1 bảng mới `customer_tags` (`30 → 31 bảng`), seed sẵn 8 nhãn chuẩn đang dùng (`Khách VIP`, `Khách quen`, `Bạn founder`, `Khách sỉ / Đặt tiệc`, `Thích ít ngọt`, `Giao giờ hành chính`, `Giao cuối tuần`, `Khách văn phòng`, `is_active = true`, `created_by_user_id = NULL`), giữ nguyên `customers.tags TEXT[]` và mở rộng `ck_audit_logs_action_type` từ 40 lên **42 mã** (`CUSTOMER_TAG_CREATED`, `CUSTOMER_TAG_UPDATED`). Các `CHECK` chỉ nới rộng theo chiều bao trên tập cũ → mã nguồn `v1.7.1` vẫn tương thích 100%.

- **Tệp `src/api/db/migrations/011_v1_3_customer_tags.up.sql`:**
  1. `CREATE TABLE customer_tags` (`id`, `name`, `is_active`, `created_by_user_id`, `created_at`, `updated_at`, `deleted_at`) + `pk_customer_tags`, `fk_customer_tags_created_by_user_id`, `ck_customer_tags_name_length`.
  2. Tạo `uq_customer_tags_name_active` (`UNIQUE (LOWER(TRIM(name))) WHERE deleted_at IS NULL`) và `idx_customer_tags_active_name` (`(is_active, LOWER(name)) WHERE deleted_at IS NULL`).
  3. Seed idempotent 8 nhãn chuẩn vào `customer_tags` (`ON CONFLICT DO NOTHING` theo `uq_customer_tags_name_active`).
  4. `ALTER TABLE audit_logs`: thay `ck_audit_logs_action_type` mở rộng 40 → **42 mã** (`+CUSTOMER_TAG_CREATED`, `+CUSTOMER_TAG_UPDATED`).
- **Tệp `src/api/db/migrations/011_v1_3_customer_tags.down.sql`:** khôi phục `ck_audit_logs_action_type` về 40 mã; `DROP TABLE customer_tags` (giữ nguyên cột `customers.tags`).
- **Kiểm chứng:** chạy `up → down → up` trên PostgreSQL 16 tạm (`10 → 11 → 10 → 11` migration), xác nhận 31 bảng, 8 nhãn seed và 42 mã `audit_logs`.

---

## 5I. Migration đã triển khai cho nhập số dư đầu kỳ sổ quỹ (`012_v1_1_cashbook_opening_balance`, không sửa `001`–`011`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`011`. Migration `012` **không thêm bảng hoặc cột mới** (giữ nguyên **31 bảng** và nguyên cấu trúc `cashbook_entries`, vì `source_type = 'OPENING_BALANCE'` và `direction IN ('IN', 'OUT')` đã có sẵn từ migration `003`); chỉ mở rộng `ck_audit_logs_action_type` từ 42 lên **43 mã** (`+CASHBOOK_OPENING_BALANCE`) để ghi nhật ký thao tác nhập số dư đầu kỳ / bù trừ.

- **Tệp `src/api/db/migrations/012_v1_1_cashbook_opening_balance.up.sql`:** `ALTER TABLE audit_logs` thay `ck_audit_logs_action_type` mở rộng 42 → **43 mã** (`+CASHBOOK_OPENING_BALANCE`).
- **Tệp `src/api/db/migrations/012_v1_1_cashbook_opening_balance.down.sql`:** khôi phục `ck_audit_logs_action_type` về 42 mã (tương thích ngược 100%).
- **Kiểm chứng:** đã chạy `up → down → re-up` trên PostgreSQL 16 tạm (`11 → 12 → 11 → 12` migration), xác nhận vẫn 31 bảng nghiệp vụ và 43 mã `audit_logs`; đã áp dụng thành công trên Production (`12/12` migration, `43` mã `ck_audit_logs_action_type`, 2026-12-29).

---

## 5J. Kế hoạch file migration mới cho sửa/xóa phiếu nhập kho (`013_v1_7_ingredient_receipt_edit_delete`, không sửa `001`–`012`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`012`. Migration `013` **thuần bổ sung, tương thích ngược 100%** và **không thêm bảng/cột mới** (giữ nguyên **31 bảng** nghiệp vụ); chỉ mở rộng 2 ràng buộc `CHECK` theo chiều bao: `ck_audit_logs_action_type` từ 43 lên **45 mã** (`+INGREDIENT_RECEIPT_UPDATED`, `+INGREDIENT_RECEIPT_DELETED`) và `ck_cashbook_entries_source_type` thêm `INGREDIENT_RECEIPT_REVERSAL`.

- **Tệp `src/api/db/migrations/013_v1_7_ingredient_receipt_edit_delete.up.sql`:**
  1. `ALTER TABLE audit_logs DROP CONSTRAINT ck_audit_logs_action_type;` và thêm lại `ck_audit_logs_action_type` gồm đủ **45 mã** (`+INGREDIENT_RECEIPT_UPDATED`, `+INGREDIENT_RECEIPT_DELETED`).
  2. `ALTER TABLE cashbook_entries DROP CONSTRAINT ck_cashbook_entries_source_type;` và thêm lại `ck_cashbook_entries_source_type` gồm 9 giá trị (`+INGREDIENT_RECEIPT_REVERSAL`).
- **Tệp `src/api/db/migrations/013_v1_7_ingredient_receipt_edit_delete.down.sql`:** khôi phục `ck_cashbook_entries_source_type` bỏ `INGREDIENT_RECEIPT_REVERSAL` (8 giá trị) và khôi phục `ck_audit_logs_action_type` về 43 mã.
- **Kiểm chứng dự kiến:** chạy `up → down → re-up` trên PostgreSQL 16 tạm (`12 → 13 → 12 → 13` migration), xác nhận giữ nguyên 31 bảng nghiệp vụ, `ck_audit_logs_action_type` `43 → 45 → 43 → 45` mã và `ck_cashbook_entries_source_type` `8 → 9 → 8 → 9` giá trị.

---

## 5K. Kế hoạch file migration mới cho Admin sửa/xóa phiếu chi vận hành (`014_v1_1_operating_expense_edit_delete`, không sửa `001`–`013`)

> **Ràng buộc tương thích ngược:** giữ nguyên tuyệt đối `001`–`013`. Migration `014` **thuần bổ sung, tương thích ngược 100%** và **không thêm bảng/cột mới** (giữ nguyên **31 bảng** nghiệp vụ); chỉ mở rộng 2 ràng buộc `CHECK` theo chiều bao: `ck_audit_logs_action_type` từ 45 lên **47 mã** (`+OPERATING_EXPENSE_UPDATED`, `+OPERATING_EXPENSE_DELETED`) và `ck_cashbook_entries_source_type` từ 9 lên **10 giá trị** (`+OPERATING_EXPENSE_REVERSAL`).

- **Tệp `src/api/db/migrations/014_v1_1_operating_expense_edit_delete.up.sql`:**
  1. `ALTER TABLE audit_logs DROP CONSTRAINT ck_audit_logs_action_type;` và thêm lại `ck_audit_logs_action_type` gồm đủ **47 mã** (`+OPERATING_EXPENSE_UPDATED`, `+OPERATING_EXPENSE_DELETED`).
  2. `ALTER TABLE cashbook_entries DROP CONSTRAINT ck_cashbook_entries_source_type;` và thêm lại `ck_cashbook_entries_source_type` gồm **10 giá trị** (`+OPERATING_EXPENSE_REVERSAL`).
- **Tệp `src/api/db/migrations/014_v1_1_operating_expense_edit_delete.down.sql`:** khôi phục `ck_cashbook_entries_source_type` bỏ `OPERATING_EXPENSE_REVERSAL` (9 giá trị) và khôi phục `ck_audit_logs_action_type` về 45 mã.
- **Kiểm chứng dự kiến:** chạy `up → down → re-up` trên PostgreSQL 16 tạm (`13 → 14 → 13 → 14` migration), xác nhận giữ nguyên 31 bảng nghiệp vụ, `ck_audit_logs_action_type` `45 → 47 → 45 → 47` mã và `ck_cashbook_entries_source_type` `9 → 10 → 9 → 10` giá trị.

---

## 6. Quyết định thiết kế đã chốt (2026-12-13, bổ sung 2026-12-14)

> Các quyết định kỹ thuật sau đã được Chủ dự án xác nhận ngày 2026-12-13 làm chuẩn viết migration SQL ở Giai đoạn 4.

| # | Hạng mục | Phương án đã chốt | Trạng thái | Ghi chú áp dụng |
|---|---|---|---|---|
| 1 | Kiểu khóa chính (`id`) | **`BIGSERIAL`** | Đã chốt | Gọn nhẹ trên ARM64, dễ debug; URL/UI dùng mã hiển thị (`ORD-...`, `SG-...`) |
| 2 | Cơ chế lưu phiên (`UC-01`) | **Access JWT 15 phút + Refresh Token lưu `user_sessions` (cookie `HttpOnly`)** | Đã chốt | Khớp [ADR 002](../adr/002-doi-co-che-xac-thuc-jwt.md) (bổ sung/thay thế phần xác thực của [ADR 001](../adr/001-chon-cong-nghe.md)); thu hồi phiên tức thì khi khóa tài khoản |
| 3 | Bảng `customers` (`UC-09`) | **Tách `customers` ngay từ Bản đầu** | Đã chốt | Định danh duy nhất theo SĐT chuẩn hóa (`0...`), vẫn chụp snapshot vào `orders` |
| 4 | Số lần thu tiền / đơn (`UC-16`) | **Khóa 1 đơn = 1 bản ghi thu tiền** | Đã chốt | Giữ `uq_order_payments_order_id_active` để chống double-tap khi mạng 4G/5G yếu |
| 5 | Trạng thái hạn dùng lô (`UC-06`) | **Tính động theo `expires_at` + ngưỡng theo sản phẩm (5B)** | Đã chốt | Dùng `products.expiring_soon_days` (mặc định `2` ngày) so với `expires_at` (`timestamptz`) |
| 6 | Công thức Báo cáo Lãi Lỗ `UC-32` (`SCR-09`) | **Hiển thị song song cả hai (6C)** | Đã chốt | **Lợi nhuận ròng** = `Doanh thu thực thu − Giá vốn lô thực xuất (batch_allocations, gồm hộp tặng)`; hiển thị thêm 2 dòng tham khảo: **Tổng chi nguyên liệu đã chi trong kỳ** (`production_batches.ingredient_cost_vnd`) và **Giá trị hàng đang tồn tủ lạnh** |
| 7 | Dữ liệu cũ & ánh xạ ERD | **Không có file Excel/sổ sách cũ → không phát sinh bảng/cột từ dữ liệu cũ** | Đã chốt | Chủ dự án xác nhận ngày 2026-12-14: trước đây chỉ ghi tay qua Zalo/Telegram và giấy note, **không** có bảng tính cũ để nhập liệu. Kết quả: **0 cột thiếu**, không bổ sung bảng/cột nào cho Bản đầu v1.0; 3 trường tùy chọn ở `yeu-cau.md` Q4 (`email` khách, `ngày sinh` khách, `ảnh chụp chuyển khoản`) vẫn hoãn sang Bản sau |
| 8 | Thẻ tích điểm (`UC-09`, `UC-16`) | **Bảng `customer_loyalty_ledgers` + cache `customers.loyalty_stamp_count`** | Đã chốt | Chủ dự án xác nhận 2026-12-14: tích 1 lần/đơn khi ≥ 5 hũ **trả tiền** của *Sữa chua nếp cẩm*, tối đa 1 lần/đơn, cộng dồn combo, không hết hạn, dùng chung toàn hệ thống; đủ **5 lần → tặng 2 hũ** kèm đơn; cộng khi `UC-16` hoàn tất, thu hồi khi hủy/giao thất bại đã thu tiền. **Cập nhật 2026-12-14:** đổi sang cơ chế **auto ở đơn thứ 5** — khách `4/5` + đơn ≥ 5 hũ trả tiền tự gắn `loyalty_bonus_quantity = 2`, chỉ chốt cặp `EARN (+1)` + `REDEEM (-5)` khi thu tiền để thẻ về `0` (không có trạng thái `5/5`, `loyalty_stamp_count` luôn trong `0..4`). Nâng ERD lên **16 bảng** |
| 9 | Bán trực tiếp tại quầy — POS gọn `SCR-10` (khách vãng lai) | **Nới `orders.customer_id` + `orders.customer_phone_snapshot` thành `NULL` được, kèm 2 `CHECK` chống lạm dụng** | Đã chốt | Chủ dự án xác nhận 2026-12-14: khách ghé quầy mua **thường xuyên** nên làm **Mức 3 — POS gọn** ngay ở v1.0 (chưa in bill nhiệt, chưa quản lý két ca). Cho phép **khách vãng lai không SĐT** chỉ với `SELF_PICKUP`: `customer_id = NULL`, `customer_phone_snapshot = NULL`, `customer_name_snapshot = 'Khách vãng lai'` — không tạo `customers`, không ghi `customer_loyalty_ledgers`. Bù lại siết 3 điểm: `ck_orders_delivery_requires_customer` (đơn giao tận nơi **bắt buộc** có `customer_id` + SĐT), `ck_orders_customer_phone_consistency` (2 cột phải cùng NULL hoặc cùng có giá trị), `ck_orders_customer_phone_format` chỉ kiểm khi khác `NULL`. **`Freeship đơn đầu` chỉ xét đơn `COMPLETED` có `delivery_method = 'INTERNAL_BIKE'`** → khách từng mua tại quầy vẫn được freeship đơn giao đầu tiên. **Vẫn 16 bảng**, chỉ tăng từ 70 lên **72 `ck_`** |

---

## 7. Lịch sử thay đổi

| Ngày | Thay đổi | ADR liên quan |
|---|---|---|
| 2026-12-13 | Thiết kế CSDL đầy đủ 15 bảng cho 8 UC BẢN ĐẦU + log nền `UC-34` | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-13 | Chốt đủ 6 quyết định thiết kế (thêm `products.expiring_soon_days` — 5B và chốt công thức song song `6C` cho `UC-32`) | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-13 | Cập nhật theo kết quả rà soát: loại bỏ trùng sự thật ở `order_payments.branch_id` & `orders.care_owner_user_id`; đổi `VARCHAR` → `TEXT + CHECK`, `cooked_at` → `cooked_date (DATE)`; bổ sung `UNIQUE`/`CHECK` và tinh gọn index theo truy vấn đọc thật | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Khóa rà soát dữ liệu cũ: xác nhận không có file Excel/sổ sách cũ (chỉ ghi tay Zalo/Telegram + giấy note) → **không thêm bảng/cột**, giữ nguyên ERD 15 bảng cho Bản đầu v1.0 (xem Mục 6, quyết định #7) | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Chuẩn hóa quy ước đặt tên DB (Mục 2): bổ sung đầy đủ quy tắc `snake_case`/không trùng từ khóa SQL/không bắt đầu bằng số, ngoại lệ `*_date` cho cột `DATE`; đổi `users.locked_until` → `locked_until_at`; đặt tên tường minh 15 `pk_`, 26 `fk_`, 65 `ck_` và nêu rõ `uq_user_sessions_token_hash` là `UNIQUE CONSTRAINT` | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Bổ sung **Thẻ tích điểm** vào Bản đầu: thêm bảng `customer_loyalty_ledgers` (16 bảng), cột `customers.loyalty_stamp_count`, `products.is_loyalty_eligible`, `order_items.loyalty_bonus_quantity` (cập nhật cột sinh `total_quantity`), 4 mã `audit_logs.action_type` về tích điểm — xem Mục 6, quyết định #8 | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Bổ sung **Bán trực tiếp tại quầy (POS gọn `SCR-10`)**: nới `orders.customer_id` + `orders.customer_phone_snapshot` cho phép `NULL` (khách vãng lai không SĐT, chỉ `SELF_PICKUP`), thêm `ck_orders_delivery_requires_customer` + `ck_orders_customer_phone_consistency` (70 → **72 `ck_`**), sửa `ck_orders_customer_phone_format` và `idx_orders_customer_status_created`; `Freeship đơn đầu` chỉ xét đơn `COMPLETED` `INTERNAL_BIKE` — xem Mục 6, quyết định #9 | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-14 | Đổi cơ chế Thẻ tích điểm sang **auto đổi ở đơn thứ 5**: khách `4/5` mua ≥ 5 hũ trả tiền → tự gắn 2 hũ tặng, chỉ chốt điểm khi `UC-16`/POS (`EARN +1` + `REDEEM -5`, thẻ về `0`); đổi `ck_customers_loyalty_stamp_count_non_negative` thành `ck_customers_loyalty_stamp_count_range: CHECK (loyalty_stamp_count BETWEEN 0 AND 4)` — vẫn **16 bảng / 16 `pk_` / 30 `fk_` / 72 `ck_`** | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-15 | Rà soát chuẩn đặt tên: thêm `customer_loyalty_ledgers` vào danh sách bảng lịch sử bất biến ở Mục 2; đổi `idx_batch_allocations_batch_id` → `idx_batch_allocations_batch_allocated` cho khớp cặp cột `(production_batch_id, allocated_at)`; bổ sung nhãn Seed danh mục / UC cho 4 Partial Unique Index ở Mục 5 (`uq_branches_name_active`, `uq_roles_name_active`, `uq_users_phone_active`, `uq_user_branch_roles_assignment_active`) | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-15 | Rà soát chéo tài liệu cuối GĐ 3: bổ sung `'REPORT_EXPORTED'` vào `ck_audit_logs_action_type` (Mục 3.15) để khớp bước ghi nhật ký khi xuất báo cáo lãi lỗ của `UC-32` / `GET /api/reports/pnl/exports` | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-17 | Đổi cơ chế xác thực sang **JWT** ([ADR 002](../adr/002-doi-co-che-xac-thuc-jwt.md)): `user_sessions` đổi mục đích sang lưu **hash SHA-256 của Refresh Token** (cặp với Access JWT 15 phút), `token_hash` + `uq_user_sessions_token_hash` cập nhật mô tả; **vẫn 16 bảng / 16 `pk_` / 30 `fk_` / 72 `ck_` / 32 index** | [ADR 002](../adr/002-doi-co-che-xac-thuc-jwt.md) |
| 2026-12-21 | **Nâng lên v1.1:** bổ sung 6 bảng mới (`inventory_losses`, `cashbook_entries`, `cod_remittances`, `operating_expenses`, `marketing_expenses`, `marketing_expense_allocations`) → **22 bảng**; mở rộng `ck_audit_logs_action_type` thêm 7 mã hành động v1.1; khoanh vùng migration mới `003_v1_1_losses_cashbook_expenses.{up,down}.sql` tương thích ngược tuyệt đối với v1.0 | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-21 | **Nâng lên v1.2 (`UC-25`, đóng `TD-025`):** thêm bảng `care_reminders` → **23 bảng**; bổ sung 4 cột chăm sóc & cờ gói tháng trên `customers`; mở rộng `ck_audit_logs_action_type` thêm `LOYALTY_E8_SKIPPED` (20 mã); tạo `004_v1_2_care_reminders.{up,down}.sql` thuần bổ sung, tương thích ngược với Production | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-21 | **Bổ sung `UC-26` (`005_v1_2_customer_care_logs`):** thêm bảng `customer_care_logs` → **24 bảng**; mở rộng `care_reminders` thêm `parent_reminder_id`, nới `ck_care_reminders_reminder_days` lên `1..366` và thu hẹp `uq_care_reminders_source_order_active` cho nhắc gốc; mở rộng `ck_audit_logs_action_type` lên **23 mã** (`CARE_OUTCOME_RECORDED`, `CUSTOMER_CARE_PAUSED`, `CUSTOMER_CARE_RESUMED`) | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-22 | **Nâng lên v1.3 (`UC-35`, `UC-36`):** mở rộng `customers` thêm 8 cột (`primary_branch_id`, `source_channel`, `tags`, `note`, `has_prior_delivery_history`, `is_anonymized`, `anonymized_at`, `anonymized_reason`), nới `phone` khi ẩn danh; nới `customer_loyalty_ledgers.order_id` cho `OPENING_BALANCE` và `care_reminders.source_order_id` cho nhắc đầu tiên thủ công; mở rộng `ck_audit_logs_action_type` lên **29 mã**; vẫn **24 bảng**, tạo `006_v1_3_customer_management.{up,down}.sql` thuần bổ sung | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-22 | **Nâng lên v1.4 (`UC-37` — Nhập tay đơn hàng lịch sử):** bổ sung `orders.is_historical` + `orders.historical_cogs_vnd` + 2 `ck_orders_historical_*` + `idx_orders_is_historical`, nới `ck_orders_delivery_requires_address`/`ck_orders_delivery_requires_customer` cho `is_historical = true`; mở rộng `ck_audit_logs_action_type` 29 → **30 mã** (`HISTORICAL_ORDER_CREATED`); vẫn **24 bảng**, tạo `007_v1_4_historical_orders.{up,down}.sql` thuần bổ sung tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-23 | **Nâng lên v1.5 (`UC-33` — Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ):** không thêm bảng/cột mới (vẫn **24 bảng**, dùng sẵn `users`, `roles`, `user_branch_roles`, `user_sessions`); mở rộng `ck_audit_logs_action_type` 30 → **35 mã** (`USER_CREATED`, `USER_UPDATED`, `USER_STATUS_CHANGED`, `USER_PASSWORD_RESET`, `USER_SESSIONS_REVOKED`); tạo `008_v1_5_user_management.{up,down}.sql` thuần bổ sung tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-23 | **Nâng lên v1.6 (`ACCOUNTANT` bắt buộc 1 chi nhánh — `1B`/`6A`):** cập nhật `roles` (`ACCOUNTANT`: `is_global_scope_required = false`, `is_single_branch_required = true`); chuyển các dòng `user_branch_roles` đang hoạt động có `ACCOUNTANT / GLOBAL` sang `BRANCH / SG`; vẫn **24 bảng**, tạo `009_v1_6_accountant_branch_scope.{up,down}.sql` idempotent tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-24 | **Nâng lên v1.7 (Kho nguyên liệu & Định mức công thức — `1B–8A`):** thêm 6 bảng (`ingredients`, `ingredient_receipts`, `ingredient_stock_movements`, `product_recipes`, `recipe_items`, `production_batch_ingredients`) → **30 bảng**; mở rộng `production_batches` (`recipe_id`, `ingredient_cost_source`, `funding_source = INGREDIENT_STOCK`), `cashbook_entries` (`INGREDIENT_RECEIPT`), `audit_logs` 35 → **40 mã**; tạo `010_v1_7_ingredient_inventory_recipes.{up,down}.sql` thuần bổ sung tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-29 | **Nâng cấp danh mục nhãn khách hàng dùng chung (`UC-35`, Mức 2):** thêm bảng `customer_tags` (30 → **31 bảng**), seed 8 nhãn chuẩn, ràng buộc `uq_customer_tags_name_active` (`LOWER(TRIM(name))`) + `idx_customer_tags_active_name`; giữ nguyên `customers.tags TEXT[]`; mở rộng `ck_audit_logs_action_type` 40 → **42 mã** (`CUSTOMER_TAG_CREATED`, `CUSTOMER_TAG_UPDATED`); tạo `011_v1_3_customer_tags.{up,down}.sql` thuần bổ sung tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-29 | **Nhập số dư đầu kỳ / bù trừ sổ quỹ (`UC-31`, Mức 2):** giữ nguyên 31 bảng và `cashbook_entries` (`source_type = 'OPENING_BALANCE'` đã có sẵn), mở rộng `ck_audit_logs_action_type` 42 → **43 mã** (`CASHBOOK_OPENING_BALANCE`); tạo và áp dụng `012_v1_1_cashbook_opening_balance.{up,down}.sql` thuần bổ sung tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-30 | **Sửa/xóa mềm phiếu nhập kho trong 60 phút (`UC-38`, Mức 2):** giữ nguyên 31 bảng, mở rộng `ck_audit_logs_action_type` 43 → **45 mã** (`+INGREDIENT_RECEIPT_UPDATED`, `+INGREDIENT_RECEIPT_DELETED`) và `ck_cashbook_entries_source_type` (`+INGREDIENT_RECEIPT_REVERSAL`); lập kế hoạch `013_v1_7_ingredient_receipt_edit_delete.{up,down}.sql` thuần bổ sung tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
| 2026-12-30 | **Admin sửa/xóa mềm phiếu chi vận hành (`UC-29`, Mức 2):** giữ nguyên 31 bảng, mở rộng `ck_audit_logs_action_type` 45 → **47 mã** (`+OPERATING_EXPENSE_UPDATED`, `+OPERATING_EXPENSE_DELETED`) và `ck_cashbook_entries_source_type` 9 → **10 giá trị** (`+OPERATING_EXPENSE_REVERSAL`); lập kế hoạch `014_v1_1_operating_expense_edit_delete.{up,down}.sql` thuần bổ sung tương thích ngược 100% | [ADR 001](../adr/001-chon-cong-nghe.md) |
