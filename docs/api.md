# Hợp đồng API REST — Những Cô Gái (v1.7)

> **Nguồn sự thật về "endpoint nào tồn tại, vào ra cái gì, ai được gọi"** cho **8 Use Case
> BẢN ĐẦU (Must)** theo [pham-vi.md](usecase/pham-vi.md) — kèm log nền `UC-34` — **4 Use Case
> Phạm vi v1.1** (`UC-07`, `UC-31`, `UC-29`, `UC-30`), **2 Use Case Phạm vi v1.2** (`UC-25`, `UC-26`),
> **2 Use Case Phạm vi v1.3** (`UC-35`, `UC-36`), **1 Use Case Phạm vi v1.4** (`UC-37`), **1 Use Case Phạm vi v1.5** (`UC-33`) và **2 Use Case Phạm vi v1.7** (`UC-38`, `UC-39`).
>
> Tài liệu này **không** định nghĩa lại luật nghiệp vụ. Luật nằm ở
> [usecase/use-case.md](usecase/use-case.md) + [usecase/nghiep-vu.md](usecase/nghiep-vu.md); quyền
> nằm ở [phan-quyen.md](phan-quyen.md); mã lỗi nằm ở [bang-ma-loi.md](bang-ma-loi.md) (tài liệu này
> chỉ **dùng lại** mã, không tạo mã mới).

| | |
|---|---|
| **Phiên bản** | 1.7 (Bản đầu + Phạm vi v1.1 + Phạm vi v1.2 + Phạm vi v1.3 + Phạm vi v1.4 + Phạm vi v1.5 + Phạm vi v1.7) |
| **Cập nhật lần cuối** | 2026-12-29 |
| **Phạm vi** | 8 UC Must (`UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32`) + 4 UC v1.1 (`UC-07`, `UC-31`, `UC-29`, `UC-30`) + 2 UC v1.2 (`UC-25`, `UC-26`) + 2 UC v1.3 (`UC-35`, `UC-36`) + 1 UC v1.4 (`UC-37`) + 1 UC v1.5 (`UC-33`) + 2 UC v1.7 (`UC-38`, `UC-39`) + log nền `UC-34` |
| **Số endpoint** | **79 dòng quyền ↔ 78 cặp `METHOD + PATH` duy nhất** (`POST /api/orders/:id/cancel` xuất hiện 2 lần: đơn chưa thu tiền vs đơn đã thu tiền; thêm `POST /api/auth/refresh` theo [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md); thêm 13 endpoint Phạm vi v1.1; thêm 6 endpoint Phạm vi v1.2; thêm 8 endpoint Phạm vi v1.3; thêm 1 endpoint Phạm vi v1.4 — `POST /api/orders/historical` — 8 endpoint Phạm vi v1.5 — `UC-33` — 7 endpoint Phạm vi v1.7 — `UC-38`, `UC-39` — và 3 endpoint danh mục nhãn dùng chung `UC-35` Mức 2 — `GET/POST/PATCH /api/customer-tags`) |
| **Liên quan** | [use-case.md](usecase/use-case.md) · [nghiep-vu.md](usecase/nghiep-vu.md) · [man-hinh.md](man-hinh.md) · [phan-quyen.md](phan-quyen.md) · [bang-ma-loi.md](bang-ma-loi.md) · [database/so-do.md](database/so-do.md) · [kien-truc.md](kien-truc.md) · [ADR 001](adr/001-chon-cong-nghe.md) · [ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md) |

---

## 1. Quy ước chung của dự án

### 1.1 Nền tảng kỹ thuật (không thương lượng)

| Hạng mục | Quy ước | Ghi chú |
|---|---|---|
| Base URL | `/api` | Reverse proxy chung domain: `/api/*` → `api`, còn lại → `web` ([ADR 001](adr/001-chon-cong-nghe.md)) |
| Định dạng | **JSON thuần** (`Content-Type: application/json; charset=utf-8`) | Ngoại lệ duy nhất: `GET /api/reports/pnl/exports` trả tệp nhị phân (`text/csv`, `application/pdf`) |
| Xác thực | Cookie JWT `HttpOnly; Secure; SameSite=Lax` ([ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md)) | Access JWT **15 phút** (`ncg_access`, `Path=/api`) + Refresh Token trượt **7 ngày** / tối đa **30 ngày** (`ncg_refresh`, `Path=/api/auth`, hash lưu `user_sessions`); **không** dùng `Authorization: Bearer` ở v1.0 |
| Tiền | **`INTEGER` VND**, đơn vị đồng, không phần thập phân | Không dùng chuỗi số, không dùng `float` |
| Thời gian | Lưu `timestamptz` (UTC); mọi phép tính ngày/giờ chạy theo `Asia/Ho_Chi_Minh` | Tham số `from`/`to` nhận `YYYY-MM-DD` |
| Thứ tự middleware | `AuthN → AuthZ → Validate → Service → DB` | Sai thứ tự = lỗi kiến trúc ([kien-truc.md](kien-truc.md)) |
| Mã tương quan | Header `X-Trace-Id` trả cho **mọi** phản hồi (kể cả lỗi) | Dùng để tra log khi khách báo lỗi |
| Trường trả về | `snake_case` (giống tên cột DB) | Không đổi sang `camelCase` để tránh 2 hệ tên |

### 1.2 Năm nguyên tắc đặt tên tài nguyên REST (bắt buộc tuân thủ 100%)

Mọi đường dẫn trong tài liệu này **và** trong [phan-quyen.md](phan-quyen.md) phải qua được 5 phép thử dưới đây. Vi phạm 1 nguyên tắc = phải sửa đường dẫn, **không** được "ghi chú ngoại lệ".

| # | Nguyên tắc | ✅ Đúng | ❌ Sai |
|---|---|---|---|
| 1 | **Dùng danh từ số nhiều** | `/api/orders` | `/api/getOrder`, `/api/order` |
| 2 | **Hành động thể hiện bằng phương thức HTTP** (`GET` lấy, `POST` tạo, `PATCH` sửa một phần, `PUT` thay toàn bộ, `DELETE` xóa) | `DELETE /api/orders/3` | `/api/deleteOrder/3`, `/api/getCustomers` |
| 3 | **Quan hệ lồng nhau** | `/api/orders/3/items` | `/api/orderItems?orderId=3` |
| 4 | **Hành động không phải CRUD → `POST /<tài-nguyên>/:id/<động-từ>`** | `POST /api/orders/3/confirm` | `/api/doConfirm` |
| 5 | **Chữ thường, gạch nối `-`** | `/api/order-items` | `/api/OrderItems`, `/api/order_items` |

**Hệ quả áp dụng cho dự án này:**

- Nguyên tắc 2 cấm mọi "động từ trong đường dẫn" cho thao tác đọc/ghi chuẩn → không có `/api/customers/lookup`, không có `/api/reports/pnl/export` (xem Mục 3).
- Nguyên tắc 4 **chỉ** dùng cho chuyển trạng thái nghiệp vụ (động từ hành động, thì hiện tại): `claim-prep`, `allocate-fefo`, `start-delivery`, `fail-delivery`, `restock`, `override-freeship`, `cancel`. Động từ luôn đứng **sau** `:id`.
- Đường dẫn tĩnh phải khai báo **trước** đường dẫn có tham số trong Express, nếu không `GET /api/products/options` sẽ bị `/api/products/:id` nuốt mất (`options` bị hiểu là `id`).
- `id` trong đường dẫn là **số nguyên dương** (PK `BIGSERIAL`); `format`/`status`/`from`/`to` luôn là **query string**, không nhét vào path.

### 1.3 Khuôn lỗi thống nhất (mọi endpoint, không ngoại lệ)

```json
{
  "code": "AUTH-002",
  "message": "Không đủ quyền theo chức vụ và phạm vi chi nhánh.",
  "details": []
}
```

| Trường | Kiểu | Luật |
|---|---|---|
| `code` | chuỗi | Mã **chữ in hoa** đúng như [bang-ma-loi.md](bang-ma-loi.md) (`AUTH-001`, `VAL-003`, `BIZ-007`…). Không tự chế mã mới. |
| `message` | chuỗi | **Câu tiếng Việt cho người dùng cuối** đọc được, không lộ stack/`SQLSTATE`/tên bảng |
| `details` | mảng hoặc object | Chi tiết theo trường (`[{ "field": "customer_phone", "issue": "SAI_DINH_DANG" }]`); rỗng `[]` khi không có gì để nói |

**Ba luật cứng về lỗi:**

1. **Tuyệt đối không trả HTTP `200` kèm lỗi.** Lỗi nghiệp vụ vẫn là `4xx/5xx` + khuôn trên.
2. **Không trả mảng lỗi trần** (`[{...}]`) và không trả `{ "error": "..." }` — chỉ 1 khuôn duy nhất.
3. Mọi `403` do kiểm quyền (`AUTH-002`) đều ghi thêm 1 dòng `audit_logs.AUTH_DENIED` (append-only, `UC-34`).

### 1.4 Phân biệt rạch ròi các mã HTTP

| Cặp dễ lẫn | Dùng mã nào | Phép thử phân biệt | Mã lỗi đi kèm |
|---|---|---|---|
| **`400` vs `422`** | `400` = **yêu cầu sai**: thiếu trường bắt buộc, sai định dạng, sai kiểu, `limit` vượt ngưỡng — tức *hình thức hỏng* | Máy kiểm được **trước** khi chạm nghiệp vụ | `VAL-001`, `VAL-002`, `VAL-006` |
| | `422` = **dữ liệu đúng định dạng nhưng sai luật nghiệp vụ**: giá ≤ 0, ngày nấu ở tương lai, số hộp không nguyên dương, `from > to` | Máy kiểm **sau** khi đã parse thành công, cần đọc luật ở `use-case.md` | `VAL-003`, `VAL-004`, `VAL-005`, `BIZ-010`, `BIZ-013` |
| **`401` vs `403`** | `401` = **chưa đăng nhập / JWT hoặc phiên hết hạn / cookie không hợp lệ** | Không xác định được *ai* đang gọi | `AUTH-001` |
| | `403` = **đã xác định được danh tính nhưng không đủ quyền** theo [phan-quyen.md](phan-quyen.md) | Xác định được *ai*, nhưng chức vụ/phạm vi chi nhánh chặn | `AUTH-002`, `AUTH-005`, `AUTH-006` |
| **`404` vs `409`** | `404` = **`id` không tồn tại** (hoặc đã `deleted_at IS NOT NULL`) | Tài nguyên không có | `APP-002` |
| | `409` = **xung đột dữ liệu**: trùng mã/trùng tên/trùng SĐT, xung đột trạng thái, hết tồn FEFO | Tài nguyên có, nhưng trạng thái hiện tại không cho phép | `BIZ-001`…`BIZ-009`, `BIZ-011`, `BIZ-012` |

**Các mã còn lại:** `429` = bị khóa do sai mật khẩu 5 lần (`AUTH-004`, khóa 15 phút) hoặc vượt ngưỡng tra cứu khách (`APP-003`, `UC-09`); `500` = `APP-000` (lỗi hệ thống) hoặc `DB-001` (lỗi CSDL) — **không** trả chi tiết kỹ thuật cho client.

> ✅ **Đã đồng bộ (2026-12-15):** [bang-ma-loi.md](bang-ma-loi.md) nay ghi `VAL-001` và `VAL-002` ở HTTP **`400`**, đúng quy ước Mục 1.4; và đã bổ sung chính thức mã **`APP-002`** (`404`) làm mã dùng chung cho "không tìm thấy bản ghi theo `id`". Toàn bộ bảng Mục 2 dùng `APP-002`. Bảng mã hiện có **45 mã** (bổ sung các mã nghiệp vụ từ v1.1–v1.7 và Mức 2 `UC-31`/`UC-38`).

### 1.5 Khuôn phân trang & tham số danh sách (`GET`)

**Mọi** endpoint danh sách trả đúng khuôn:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "total_pages": 0 }
}
```

| Tham số | Mặc định | Trần / Luật |
|---|---|---|
| `page` | `1` | Số nguyên ≥ 1. `page` vượt `total_pages` → trả `data: []`, `meta` giữ nguyên số thật (không lỗi) |
| `limit` | `20` | Số nguyên 1…**100**. `limit > 100` → **`400` `VAL-001`** (không âm thầm cắt xuống 100) |
| `sort` | theo endpoint | **Chỉ** cột đã đánh index (xem 1.6). Cú pháp `sort=created_at:desc` hoặc `sort=-created_at`. Cột ngoài danh sách trắng → `400` `VAL-001` |
| `q` | — | Tìm từ khóa, **chỉ** trên cột đã đánh index. Độ dài tối thiểu theo endpoint (khách hàng: ≥ 3 ký tự). Cột ngoài danh sách trắng → `400` |
| `status` | — | Nhận **nhiều giá trị cùng lúc**, phân tách bằng dấu phẩy: `?status=WAITING_PREP,PREPARING`. Giá trị lạ → `400` `VAL-001` |
| `from`, `to` | theo endpoint | `YYYY-MM-DD`. **Luôn có khoảng mặc định** — tuyệt đối không cho phép quét vô hạn. Sai định dạng ngày → `400` `VAL-001`. `from > to` hoặc khoảng vượt **366 ngày** → `422` `VAL-005` |
| `fields` | tất cả | Danh sách cột trả về, phân tách bằng dấu phẩy: `?fields=id,code,total`. Cột ngoài danh sách trắng → `400`. **Không** dùng `fields` để lách kiểm quyền: cột bị che (giá vốn) vẫn bị che kể cả khi có trong `fields` |

**Khoảng ngày mặc định theo endpoint** (không truyền `from`/`to` thì áp mặc định này):

| Endpoint | `from` mặc định | `to` mặc định |
|---|---|---|
| `GET /api/orders`, `GET /api/deliveries` | hôm nay − 7 ngày | hôm nay |
| `GET /api/batches`, `GET /api/inventory/batches` | hôm nay − 30 ngày | hôm nay + 30 ngày (để thấy lô sắp hết hạn) |
| `GET /api/reports/pnl`, `GET /api/reports/pnl/exports` | ngày đầu tháng hiện tại | hôm nay |
| `GET /api/inventory/losses` | hôm nay − 30 ngày | hôm nay |
| `GET /api/cashbook/entries`, `GET /api/cashbook/summary` | ngày đầu tháng hiện tại | hôm nay |
| `GET /api/cod-remittances` | hôm nay − 30 ngày | hôm nay |
| `GET /api/operating-expenses`, `GET /api/marketing-expenses` | ngày đầu tháng hiện tại | hôm nay |
| `GET /api/care-reminders` | hôm nay − 30 ngày | hôm nay (`due_scope=all`: hôm nay + 30 ngày) |

### 1.6 Danh sách trắng `sort` / `q` theo index thật trong DB

Chỉ những cột dưới đây được phép `sort` và `q`; tên index lấy đúng từ [database/so-do.md](database/so-do.md) Mục 5.

| Endpoint | `sort` được phép | `q` tìm trên | `status` nhận |
|---|---|---|---|
| `GET /api/branches` | `code`, `name`, `created_at` (`uq_branches_code_active`, `uq_branches_name_active`) | *(không hỗ trợ — route không có tham số `q`)* | `NOT_OPENED`, `ACTIVE`, `PAUSED` |
| `GET /api/products` | `name`, `created_at` (`uq_products_name_active`) | `name` (trigram) | `ACTIVE`, `DISCONTINUED` |
| `GET /api/batches` | `expires_at`, `cooked_date`, `batch_code` (`idx_production_batches_branch_product_expires`, `uq_production_batches_batch_code_active`) | `batch_code` | *(không có)* — lọc theo `product_id`, `branch_id`, `from`/`to` |
| `GET /api/inventory/batches` | `expires_at`, `batch_code` (`idx_production_batches_branch_product_expires`) | `batch_code` | `CON_HAN`, `SAP_HET_HAN`, `DA_QUA_HAN` |
| `GET /api/customers` | *(không hỗ trợ — xem ngoại lệ Mục 1.8)* | **bắt buộc** `q`; `phone` (`idx_customers_phone_trgm`), `full_name` (`idx_customers_full_name_trgm`) | *(không có)* |
| `GET /api/orders` | `created_at`, `order_code`, `delivery_scheduled_at`, `total_payable_vnd`, `status` (`idx_orders_branch_status_created`, `idx_orders_customer_status_created`) | `order_code` (`uq_orders_order_code_active`), `customer_name_snapshot`, `customer_phone_snapshot` | `WAITING_PREP`, `WAITING_NEXT_BATCH`, `PREPARING`, `READY_FOR_DELIVERY`, `DELIVERING`, `COMPLETED`, `DELIVERY_FAILED`, `CANCELLED` |
| `GET /api/deliveries` | `delivery_scheduled_at`, `created_at` (`idx_orders_shipper_status`) | `order_code`, `customer_phone_snapshot` | `READY_FOR_DELIVERY`, `DELIVERING`, `COMPLETED`, `DELIVERY_FAILED` (mặc định `READY_FOR_DELIVERY,DELIVERING`; có thể kèm `payment_status=UNPAID` để xem đơn chờ thu tiền) |
| `GET /api/reports/pnl` | *(không có — chỉ 2 tham số `from`/`to`)* | — | — |
| `GET /api/inventory/losses` | `recorded_at`, `quantity`, `total_loss_value_vnd` (`idx_inventory_losses_branch_recorded`) | `batch_code` | *(không có)* — lọc theo `branch_id`, `reason_code`, `from`/`to` |
| `GET /api/cashbook/entries` | `occurred_at`, `amount_vnd` (`idx_cashbook_entries_branch_occurred`) | — | *(không có)* — lọc theo `branch_id`, `direction`, `payment_channel`, `source_type`, `from`/`to` |
| `GET /api/cod-remittances` | `remitted_at`, `remitted_amount_vnd` (`idx_cod_remittances_branch_remitted`, `idx_cod_remittances_shipper_remitted`) | — | *(không có)* — lọc theo `branch_id`, `shipper_user_id`, `payment_channel`, `from`/`to` |
| `GET /api/operating-expenses` | `expense_date`, `amount_vnd` (`idx_operating_expenses_branch_status_date`) | — | `PENDING_APPROVAL`, `APPROVED`, `REJECTED` (lọc thêm `category`, `branch_id`, `from`/`to`) |
| `GET /api/marketing-expenses` | `expense_date`, `total_amount_vnd` (`idx_marketing_expenses_date`) | — | *(không có)* — lọc theo `category`, `branch_id`, `from`/`to` |
| `GET /api/care-reminders` | `due_date`, `created_at` (`idx_care_reminders_owner_status_due`, `idx_care_reminders_branch_status_due`) | `customer_name`, `customer_phone`, `order_code` | `PENDING`, `COMPLETED`, `SUPERSEDED`, `CANCELLED` (lọc thêm `due_scope=today\|overdue\|upcoming\|all`, `branch_id`, `assigned_sale_user_id`, `from`/`to`) |
| `GET /api/customers/directory` | `created_at`, `full_name`, `loyalty_stamp_count`, `last_order_at`, `total_spent_vnd` (`idx_customers_primary_branch_id`, `idx_customers_full_name_trgm`, `idx_customers_tags_gin`) | `phone` (`idx_customers_phone_trgm`), `full_name` (`idx_customers_full_name_trgm`) | `ACTIVE`, `PAUSED` (`care_status`; lọc thêm `branch_id`, `care_owner_user_id`, `source_channel`, `tag`, `inactive_days`) |
| `GET /api/users` | `created_at`, `full_name`, `username` (`uq_users_username_active`) | `username` (`uq_users_username_active`), `full_name`, `phone` (`uq_users_phone_active`) | `ACTIVE`, `INACTIVE` (`is_active`; lọc thêm `role_code`, `branch_id`) |

### 1.7 Che dữ liệu theo quyền (áp ở tầng serialize, không ở SQL)

| Trường | Ai bị che | Cách che |
|---|---|---|
| `unit_ref_cost_vnd` (sản phẩm), `unit_actual_cost_vnd` / `ingredient_cost_vnd` (lô) | `Sale & CSKH` (UC-02 TC-08, SCR-02) | **Bỏ hẳn key** khỏi JSON (không trả `null`) |
| `customer_phone_snapshot`, `delivery_address_snapshot` (đơn) | `Vận hành chi nhánh` **đơn lẻ** (không kiêm ADMIN/SALE_CSKH/SHIPPER) | Che dạng `0912***678` + địa chỉ rút gọn còn quận |
| `password_hash`, `token_hash`, `deleted_at` | **Tất cả** | Không bao giờ serialize |
| `audit_logs` | **Tất cả** | Không có endpoint đọc ở v1.0 (`UC-34` chỉ ghi) |

### 1.8 Ngoại lệ pháp lý cho `GET /api/customers` (NĐ 13/2023/NĐ-CP)

Tra cứu khách hàng khi lên đơn (`UC-09`, `SCR-06`/`SCR-10`) là **tìm kiếm có chủ đích**, không phải duyệt danh bạ. Vì vậy endpoint `GET /api/customers` **giữ nguyên 100%** ngoại lệ (không đổi hành vi ở `v1.3`):

- Bắt buộc có `q` **≥ 3 ký tự** (SĐT chuẩn hóa `+84…`→`0…`, hoặc tên **bỏ dấu**); thiếu hoặc ngắn hơn → `400` `VAL-006`.
- Trả **tối đa 5 bản ghi**, **không** trả `meta.total` / `meta.total_pages`, **không** nhận `page`/`limit`.
- Vượt ngưỡng tra cứu (quá nhiều lần/phút trên 1 tài khoản) → `429` `APP-003`.
- Chỉ `ADMIN` và `SALE_CSKH` gọi được; vai trò khác → `403` `AUTH-002`.

> **Tách riêng danh bạ quản trị ở `v1.3` (`UC-35`):** màn hình `SCR-16` dùng đường dẫn tĩnh riêng `GET /api/customers/directory` (khai báo **trước** `/api/customers/:id`) theo khuôn phân trang Mục 1.5, vẫn áp phân quyền chặt 2 trục (`ADMIN` toàn bộ; `SALE_CSKH` chỉ chi nhánh được gán; 3 vai trò còn lại chặn `403 AUTH-002`).

---

## 2. Bảng ánh xạ endpoint (90 dòng bảng ↔ 89 cặp `METHOD + PATH` duy nhất ↔ 70 key `paths` OpenAPI)

> **Đọc bảng:** mỗi dòng = 1 hàng trong ma trận [phan-quyen.md](phan-quyen.md). Cột **Vai trò** dùng mã chức vụ kỹ thuật: `ADMIN` (Chủ shop), `SALE_CSKH` (Sale & CSKH), `BRANCH_OPS` (Vận hành chi nhánh), `SHIPPER` (Giao hàng), `ACCOUNTANT` (Kế toán).
>
> - `Được` = qua AuthZ, không lọc thêm dòng nào.
> - `CN` = bị giới hạn theo chi nhánh (`branch_id`) của chức vụ.
> - `Của mình` = bị giới hạn theo `assigned_shipper_user_id` / `assigned_picker_user_id`.
> - `—` = không được gọi → `403 AUTH-002`.
>
> Ký hiệu path: `:id` = số nguyên dương. Mọi `POST`/`PATCH` nhận `Content-Type: application/json`.

### 2.0 Hệ thống (công khai)

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| — | `GET` | `/api/health` | `?check_db=true\|false` (mặc định `false`) | `{ status: "ok", database: "up" \| "down" \| "skipped", checked_at }` | `200` | `400 VAL-001` (`check_db` sai kiểu), `404 APP-002`, `500 DB-001` (khi `check_db=true` mà CSDL chết), `500 APP-000` | **Công khai** — không cần đăng nhập |

> **Ghi chú:** `GET /api/health` không nằm trong ma trận 32 dòng quyền (vì là endpoint hạ tầng, không thuộc Use Case nghiệp vụ). `check_db=true` biến health check thành kiểm tra nghiêm ngặt: CSDL chết → `500 DB-001`.

### 2.1 `UC-01` — Đăng nhập & phiên làm việc

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-01` | `POST` | `/api/auth/login` | `{ username, password }` | `{ user: { id, username, full_name }, roles: [...], branches: [...] }` + `Set-Cookie: ncg_access` (15m) + `Set-Cookie: ncg_refresh` (7d) | `200` | `400 VAL-001`, `401 AUTH-003`, `403 AUTH-005` `AUTH-006`, `429 AUTH-004` `APP-003` | Cả 5 chức vụ (đã có tài khoản) |
| `UC-01` | `POST` | `/api/auth/refresh` | *(cookie `ncg_refresh`)* | `{ refreshed: true }` + `Set-Cookie: ncg_access` (15m) + `Set-Cookie: ncg_refresh` (7d, xoay mới) | `200` | `401 AUTH-001`, `403 AUTH-005` `AUTH-006` | Cả 5 chức vụ (phiên của chính mình) |
| `UC-01` | `POST` | `/api/auth/logout` | *(cookie `ncg_access` / `ncg_refresh`)* | `{ revoked: true }` + xóa cả 2 cookie (`ncg_access=; Max-Age=0`, `ncg_refresh=; Max-Age=0`) và đặt `user_sessions.revoked_at` | `200` | `401 AUTH-001`, `403 AUTH-005` `AUTH-006` | Cả 5 chức vụ (phiên của chính mình) |
| `UC-01` | `GET` | `/api/auth/me` | *(cookie `ncg_access` — Access JWT)* | `{ user, roles: [...], allowed_branches: [...] }` | `200` | `401 AUTH-001`, `403 AUTH-005` `AUTH-006` | Cả 5 chức vụ (phiên của chính mình) |
| `UC-01` | `GET` | `/api/branches` | `?branch_id, status, sort, fields, page, limit` | `{ data: Branch[], meta }` — `ACCOUNTANT` chỉ thấy đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`), truyền `branch_id` ngoài phạm vi → `403 AUTH-002` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` CN · `BRANCH_OPS` CN · `SHIPPER` CN |

### 2.2 `UC-02` — Danh mục Sản phẩm & Combo

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-02` | `GET` | `/api/products` | `?q, status, sort, fields, page, limit` | `{ data: Product[], meta }` — **`SALE_CSKH` không thấy `unit_ref_cost_vnd`** | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | `ADMIN`, `SALE_CSKH` (đã che giá vốn), `ACCOUNTANT` · `BRANCH_OPS` `SHIPPER` — |
| `UC-02` | `GET` | `/api/products/options` | *(không tham số)* | `{ data: [{ id, name, shelf_life_days, unit_sale_price_vnd, is_loyalty_eligible, unit_ref_cost_vnd?, combos: [{ id, product_id, name, paid_quantity, bonus_quantity, combo_price_vnd }] }] }` — chỉ `ACTIVE`, **không** `meta`; `unit_ref_cost_vnd` chỉ trả cho `ADMIN`/`BRANCH_OPS`/`ACCOUNTANT`, **ẩn hoàn toàn** với `SALE_CSKH` | `200` | `401 AUTH-001`, `403 AUTH-002` | `ADMIN`, `SALE_CSKH` (ẩn giá vốn), `BRANCH_OPS`, `ACCOUNTANT` · `SHIPPER` — |
| `UC-02` | `POST` | `/api/products` | `{ name, shelf_life_days, expiring_soon_days?, unit_sale_price_vnd, unit_ref_cost_vnd, is_loyalty_eligible? }` | `Product` vừa tạo | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-001`, `422 VAL-003` | `ADMIN` Được · còn lại `403` |
| `UC-02` | `PATCH` | `/api/products/:id` | mọi trường của `POST`, tất cả tùy chọn (sửa một phần) | `Product` sau sửa + `audit_logs` `PRODUCT_PRICE_CHANGED` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-001`, `422 VAL-003` | `ADMIN` Được · còn lại `403` |
| `UC-02` | `PATCH` | `/api/products/:id/status` | `{ status: "ACTIVE" \| "DISCONTINUED" }` | `{ id, status }` + `audit_logs` — v1.0 không có `DELETE /api/products/:id`; luôn cho phép chuyển sang `DISCONTINUED` (`Ngưng bán`) kể cả khi sản phẩm đã có đơn (đơn cũ giữ nguyên snapshot) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · còn lại `403` |
| `UC-02` | `POST` | `/api/products/:id/combos` | `{ name, paid_quantity, bonus_quantity, combo_price_vnd, is_active? }` | `Combo` vừa tạo | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-001`, `422 VAL-003` | `ADMIN` Được · còn lại `403` |
| `UC-02` | `PATCH` | `/api/combos/:id` | mọi trường của `POST` combo, tất cả tùy chọn | `Combo` sau sửa + `audit_logs` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-001`, `422 VAL-003` | `ADMIN` Được · còn lại `403` |

### 2.3 `UC-04` — Ghi nhận Mẻ nấu & Nhập lô

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-04` | `GET` | `/api/batches` | `?branch_id, product_id, q, from, to, sort, fields, page, limit` (mặc định `from` = hôm nay − 30 ngày, `to` = hôm nay + 30 ngày) | `{ data: Batch[], meta }` — `Batch` gồm `batch_code`, `cooked_date`, `expires_at`, `initial_quantity`, `remaining_quantity`, `unit_actual_cost_vnd`, `ingredient_cost_vnd`, `funding_source`; `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SALE_CSKH` `SHIPPER` — |
| `UC-04` | `POST` | `/api/batches` | `{ branch_id?, product_id, cooked_date, initial_quantity, ingredient_cost_source?: "MANUAL" \| "RECIPE" (mặc định `MANUAL`), recipe_id?, ingredient_usage?: [{ ingredient_id, quantity }], ingredient_cost_vnd? (bắt buộc khi `MANUAL`), funding_source?, purchase_note? }` | `Batch` vừa tạo — `MANUAL`: server tính `unit_actual_cost_vnd = Math.round(ingredient_cost_vnd / initial_quantity)` và ghi `cashbook_entries` `BATCH_INGREDIENT` (kiểm `E4`); `RECIPE`: kiểm đủ tồn từng nguyên liệu (`BIZ-024`), trừ FIFO từng lô `FOR UPDATE`, ghi `production_batch_ingredients`, **không kiểm số dư quỹ `E4`** và **không ghi lại `cashbook_entries`** (`funding_source = INGREDIENT_STOCK` — dòng tiền đã ghi một lần tại `INGREDIENT_RECEIPT` của `UC-38`), `ingredient_cost_vnd` = tổng thành tiền lô xuất | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-024`, `422 VAL-003` `VAL-004` `BIZ-026` | `ADMIN` (chi nhánh đang hoạt động) · `BRANCH_OPS` CN (khóa cứng chi nhánh theo phiên) · còn lại `403` |
| `UC-04` | `POST` | `/api/batches/recipe-preview` | `{ branch_id?, product_id, initial_quantity, overrides?: [{ ingredient_id, quantity }] }` | `{ recipe_id, standard_output_quantity, ratio, lines: [{ ingredient_id, ingredient_name, unit, quantity, on_hand, sufficient }] }` — xem trước đề xuất nhân tỷ lệ `initial_quantity / standard_output_quantity` (`6A`), không trừ kho | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003`, `422 VAL-003` `BIZ-026` | `ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` CN · còn lại `403` |

> **Ghi chú `UC-04` v1.7 (`3A`):** chế độ `RECIPE` (`INGREDIENT_STOCK`) **không** kiểm số dư quỹ `E4` và **không** ghi `cashbook_entries`; giá vốn mẻ từ các lô xuất FIFO vào `UC-32`, còn dòng tiền mua nguyên liệu ghi 1 lần ở `UC-38` (`source_type = INGREDIENT_RECEIPT`).

> **Ghi chú `branch_id`:** `BRANCH_OPS` **không** được truyền `branch_id` khác chi nhánh của mình → `403 AUTH-002`. Nếu bỏ trống, server lấy chi nhánh duy nhất từ phiên; tài khoản có nhiều chi nhánh **bắt buộc** truyền `branch_id`.

### 2.4 `UC-06` — Tồn kho Tủ lạnh (FEFO)

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-06` | `GET` | `/api/inventory/batches` | `?branch_id, product_id, status, include_empty, q, from, to, sort, fields, page, limit` (mặc định `from` = hôm nay − 30 ngày, `to` = hôm nay + 30 ngày theo ngày lịch `UTC+7` lọc trên cột `expires_at`; mặc định `include_empty=false` chỉ trả lô `remaining_quantity > 0`) | `{ data: BatchView[], meta, summary: { available_quantity, expiring_soon_quantity, expired_quantity } }` — sắp FEFO (`expires_at:asc`), **loại lô quá hạn khỏi `available_quantity`**, mỗi lô có `days_remaining` + `expiry_status` (`CON_HAN` / `SAP_HET_HAN` ≤ `expiring_soon_days` ngày lịch / `DA_QUA_HAN` khi `expires_at <= NOW()`); `summary` tính theo `branch_id + product_id + q + from/to` (không lọc theo `status`); `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` CN (đã che giá vốn) · `BRANCH_OPS` CN · `SHIPPER` — |

### 2.5 `UC-09` — Đơn hàng (tạo, sửa, hủy, ghi đè freeship)

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-09` | `GET` | `/api/customers` | `?q` (**bắt buộc, ≥ 3 ký tự**: SĐT chuẩn hóa `+84…`→`0…` hoặc tên bỏ dấu) | `{ data: [{ id, phone, phone_masked, full_name, default_address, loyalty_stamp_count, care_owner_user_id, last_order_at, last_order_code }] }` — **tối đa 5 bản ghi**, **không** `meta.total`, **không** `page`/`limit` (NĐ 13/2023) | `200` | `400 VAL-001` (tham số ngoài danh sách trắng), `400 VAL-006`, `401 AUTH-001`, `403 AUTH-002`, `429 APP-003` | `ADMIN`, `SALE_CSKH` · còn lại `403` |
| `UC-09` | `GET` | `/api/orders` | `?branch_id, status, delivery_method, payment_status, q, from, to, sort, fields, page, limit` (mặc định `from` = hôm nay − 7 ngày, `to` = hôm nay; đơn lịch sử `is_historical = true` lọc `from`/`to` và sắp xếp mặc định theo `paid_at` ngày lịch `UTC+7`, đơn thường giữ `created_at`; `sort` ∈ `created_at`, `paid_at`, `order_code`, `delivery_scheduled_at`, `total_payable_vnd`, `status`; `fields` gồm cả `paid_at`, `is_historical`, `historical_cogs_vnd`, `items_summary`, `total_quantity`, `picker_name`) | `{ data: OrderSummary[], meta }` — mỗi dòng gồm `items_summary`, `total_quantity`, `picker_name`, `paid_at` (nullable); `BRANCH_OPS` đơn lẻ bị che `customer_phone_snapshot` / `delivery_address_snapshot`; `ACCOUNTANT` chỉ xem đơn đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` CN · `BRANCH_OPS` CN · `SHIPPER` — |
| `UC-09` | `GET` | `/api/orders/:id` | *(không query)* | `{ ...OrderDetail, branch_code, picker_name, shipper_name, items: [...], status_histories: [...], allocations: [...], payment: {...} \| null, loyalty_ledgers: [...] }` — riêng `ADMIN`/`BRANCH_OPS` nhận thêm `available_shippers` và `fefo_preview` cho `SCR-07`; `ACCOUNTANT` chỉ xem đơn thuộc đúng 1 chi nhánh được gán, đơn chi nhánh khác → `403 AUTH-002` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `SALE_CSKH` CN · `BRANCH_OPS` CN · `SHIPPER` Của mình |
| `UC-09` | `POST` | `/api/orders` | `{ branch_id, customer_phone, customer_name, delivery_method, delivery_address?, delivery_scheduled_at, care_owner_user_id?, allow_wait_next_batch?, force_loyalty_redeem?, note?, items: [{ product_id, product_combo_id?, paid_quantity }] }` | `{ ...Order, branch_code, items, totals: { total_quantity, bonus_quantity, subtotal_vnd, shipping_fee_customer_vnd, total_amount_vnd }, loyalty: { stamp_count, redeemed } }` | `201` | `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-004` `BIZ-011` `BIZ-012`, `422 VAL-003` `VAL-004` `BIZ-013` | `ADMIN` Được · `SALE_CSKH` CN · còn lại `403` |
| `UC-09` | `POST` | `/api/orders/counter-sales` | `{ branch_id, is_walk_in? (mặc định `false`), customer_phone?, customer_name?, payment_method, amount_paid_vnd, force_loyalty_redeem?, note?, items: [{ product_id, product_combo_id?, paid_quantity }] }` | `{ ...Order, branch_code, items, payment, totals, loyalty: { stamp_count, redeemed } }` — 1 giao dịch: tạo `SELF_PICKUP` + trừ kho FEFO + chốt `PAID`/`COMPLETED` + tích điểm | `201` | `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-004` `BIZ-005` `BIZ-012`, `422 VAL-003` `BIZ-013` | `ADMIN` Được · tài khoản **kiêm đồng thời** `SALE_CSKH` + `BRANCH_OPS` cùng 1 chi nhánh · vai trò đơn lẻ `403` |
| `UC-09` | `PATCH` | `/api/orders/:id` | `{ customer_name?, delivery_address?, delivery_scheduled_at?, delivery_method?, allow_wait_next_batch?, force_loyalty_redeem?, note?, items? }` (sửa một phần) | `Order` sau sửa + **`items` + `totals` + `loyalty` chỉ trả khi request có truyền `items`** | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-004` `BIZ-007` `BIZ-012`, `422 VAL-003` `VAL-004` `BIZ-013` | `ADMIN` Được · `SALE_CSKH` CN (chỉ đơn chưa khóa) · còn lại `403` |
| `UC-09` | `POST` | `/api/orders/:id/override-freeship` | `{ reason }` (**bắt buộc**) | `{ id, shipping_fee_customer_vnd: 0, total_payable_vnd, is_freeship_overridden: true }` + `audit_logs` `FREESHIP_OVERRIDDEN` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-007`, `422 BIZ-010` | `ADMIN` Được · còn lại `403` |
| `UC-09` | `POST` | `/api/orders/:id/cancel` — **khi `payment_status = UNPAID`** | `{ reason? }` | `{ id, status: "CANCELLED", payment_status, restocked_quantity, loyalty_reverted }` + hoàn kho FEFO nếu đã xuất tủ | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-007` | `ADMIN` Được · `SALE_CSKH` CN · còn lại `403` |
| `UC-09` | `POST` | `/api/orders/:id/cancel` — **khi `payment_status = PAID`** | `{ reason }` (**bắt buộc**) | `{ id, status: "CANCELLED", payment_status, restocked_quantity, loyalty_reverted: true }` + `audit_logs` `ORDER_PAID_CANCELLED` *(nếu `is_historical = true`: không hoàn kho FEFO, `restocked_quantity = 0`, không ghi bút toán đảo `cashbook_entries`, tự hoàn điểm `EARN_REVERT`/`REDEEM_REVERT` nếu có)* | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-007`, `422 BIZ-010` | **Chỉ** `ADMIN` · còn lại `403` |

### 2.6 `UC-14` — Soạn hàng, giao hàng, hoàn tủ

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-14` | `POST` | `/api/orders/:id/claim-prep` | *(không body)* | `{ id, status: "WAITING_PREP" → "PREPARING", assigned_picker_user_id }` + `status_histories` — chính người đang soạn gọi lại trả `200` idempotent; người khác gọi → `409 BIZ-006` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-006` `BIZ-007` | `ADMIN` Được · `BRANCH_OPS` CN · còn lại `403` |
| `UC-14` | `POST` | `/api/orders/:id/allocate-fefo` | `{ delivery_method, assigned_shipper_user_id? }` | `{ id, status: "READY_FOR_DELIVERY", assigned_shipper_user_id, allocations: [{ batch_id, batch_code, quantity, allocation_type }], warning? }` + `audit_logs` `INVENTORY_ALLOCATED` — `SELECT … FOR UPDATE`, FEFO **gồm cả hộp tặng**; người gọi kiêm `SHIPPER` bỏ trống thì tự gán chính mình; chi nhánh chưa có Shipper vẫn xuất kho & giữ `READY_FOR_DELIVERY` (`null` + `warning` `BIZ-009`), chỉ trả `409 BIZ-009` khi truyền `assigned_shipper_user_id` không hợp lệ | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-004` `BIZ-005` `BIZ-007` `BIZ-009` | `ADMIN` Được · `BRANCH_OPS` CN · còn lại `403` |
| `UC-14` | `GET` | `/api/deliveries` | `?branch_id, status, payment_status, q, from, to, sort, fields, page, limit` (mặc định `from` = hôm nay − 7 ngày, `to` = hôm nay) | `{ data: DeliveryCard[], meta }` — thẻ đơn gọn cho mobile: `id`, `order_code`, `customer_name`, `delivery_address`, `delivery_scheduled_at`, `total_amount_vnd`, `payment_status`; `ACCOUNTANT` chỉ xem đơn đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN (**chỉ đơn `SELF_PICKUP`**) · `SHIPPER` Của mình · `SALE_CSKH` — |
| `UC-14` | `POST` | `/api/orders/:id/start-delivery` | *(không body)* | `{ id, status: "DELIVERING" }` + `status_histories` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-007` | `ADMIN` Được · `SHIPPER` Của mình · còn lại `403` |
| `UC-14` | `POST` | `/api/orders/:id/fail-delivery` | `{ reason }` (**bắt buộc**) | `{ id, status: "DELIVERY_FAILED" }` — chỉ cho phép từ `DELIVERING`, **không** tự hoàn kho | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-007`, `422 BIZ-010` | `ADMIN` Được · `SHIPPER` Của mình · còn lại `403` |
| `UC-14` | `POST` | `/api/orders/:id/restock` | `{ note? }` | `{ id, status: "DELIVERY_FAILED", restocked_quantity, allocations: [{ batch_id, quantity, allocation_type: "RETURN_RESTOCK" }] }` + `audit_logs` `INVENTORY_RETURNED` — giữ trạng thái `DELIVERY_FAILED`, cộng lại `remaining_quantity` đúng lô đã xuất; hoàn trùng hoặc lô đã quá hạn (`expires_at <= NOW()`, chuyển xử lý hao hụt ở `UC-07`) → `409 BIZ-007` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-007` | `ADMIN` Được · `BRANCH_OPS` CN · còn lại `403` |

### 2.7 `UC-16` — Thu tiền & chốt đơn

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-16` | `POST` | `/api/orders/:id/payments` | `{ payment_method: "CASH" \| "BANK_TRANSFER", amount_paid_vnd, note? }` | `{ id, payment_status: "PAID", status: "COMPLETED", payment: { method, amount_paid_vnd, paid_at }, loyalty: { stamp_count, redeemed } }` — 1 giao dịch: chốt tiền + `COMPLETED` + sổ tích điểm | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-007` `BIZ-008`, `422 VAL-003` | `ADMIN` Được · `BRANCH_OPS` CN (chỉ đơn `SELF_PICKUP`) · `SHIPPER` Của mình · `SALE_CSKH` `ACCOUNTANT` — |

### 2.8 `UC-32` — Báo cáo Lãi lỗ

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-32` | `GET` | `/api/reports/pnl` | `?from, to` (mặc định: đầu tháng → hôm nay; tối đa 366 ngày) | `{ period: { from, to }, branches: { SG: {...}, BL: {...} }, total: {...} \| null, warnings: [{ code: "E4", message }] }` — 6 cấu phần: doanh thu thực thu (gồm đơn hàng lịch sử `UC-37` theo `order_payments.paid_at`), giá vốn & nguyên liệu (gồm hộp tặng và `orders.historical_cogs_vnd` của đơn lịch sử; mẻ `RECIPE` lấy `production_batches.ingredient_cost_vnd` từ tổng thành tiền lô xuất FIFO — **không cộng thêm** phiếu nhập `INGREDIENT_RECEIPT` của `UC-31` để tránh trùng chi phí `3A`), chi phí vận hành/marketing, hao hụt, lãi gộp. Với `ACCOUNTANT`: **`total: null`** (chặn hoàn toàn khối `Tổng hợp`), `branches` chỉ chứa đúng 1 chi nhánh được gán, `warnings` chỉ tính trên chi nhánh đó (v1.6 `2A`); truyền/xem chi nhánh khác → `403 AUTH-002` + `audit_logs.AUTH_DENIED` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh, chỉ đọc, không `total`) · còn lại `403` |
| `UC-32` | `GET` | `/api/reports/pnl/exports` | `?from, to, format=csv\|pdf` (**`format` bắt buộc**) | **Tệp nhị phân** `text/csv` hoặc `application/pdf` + `Content-Disposition: attachment` + `audit_logs` `REPORT_EXPORTED` (ghi người xuất + thời điểm); với `ACCOUNTANT` tệp chỉ chứa đúng 1 chi nhánh được gán, không có cột/dòng `Tổng hợp` (v1.6 `2A`) | `200` | `400 VAL-001` (thiếu/sai `format`), `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh, chỉ đọc, không `Tổng hợp`) · còn lại `403` |

> **Vì sao `POST /api/orders/:id/cancel` có 2 dòng:** cùng một cặp `METHOD + PATH` nhưng **2 nhánh quyền** khác nhau (đơn chưa thu tiền → `SALE_CSKH` được; đơn đã thu tiền → chỉ `ADMIN` + bắt buộc `reason`). Đây là lý do **32 dòng quyền ↔ 31 cặp `METHOD + PATH`**.

### 2.9 `UC-07` — Ghi nhận hao hụt và xuất không thu tiền *(v1.1)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-07` | `GET` | `/api/inventory/losses` | `?branch_id, reason_code, q, from, to, sort, fields, page, limit` (mặc định `from` = hôm nay − 30 ngày, `to` = hôm nay) | `{ data: LossView[], meta, summary: { total_quantity, total_loss_value_vnd } }` — mỗi dòng gồm `batch_code`, `reason_code`, `quantity`, `unit_actual_cost_vnd`, `total_loss_value_vnd`, `is_adjustment`; `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh, chỉ đọc) · `BRANCH_OPS` CN · còn lại `403` |
| `UC-07` | `POST` | `/api/inventory/losses` | `{ production_batch_id, quantity, reason_code, note? }` | `{ ...Loss, batch_code, remaining_quantity_after, estimated_loss_value_vnd }` + `audit_logs` `INVENTORY_LOSS_RECORDED` — 1 giao dịch: `SELECT ... FOR UPDATE` lô, kiểm `remaining_quantity`, trừ tồn, tính thiệt hại theo `unit_actual_cost_vnd`; không tăng doanh thu | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-014`, `422 VAL-003` | `ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403` |
| `UC-07` | `POST` | `/api/inventory/losses/:id/adjustments` | `{ quantity, reason_code, note }` (**`note` bắt buộc**) | `{ ...Loss, adjustment_of_loss_id, remaining_quantity_after, estimated_loss_value_vnd }` + `audit_logs` `INVENTORY_LOSS_ADJUSTED` — không sửa đè bản ghi gốc (`E5`) | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-014`, `422 VAL-003` `BIZ-010` | `ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403` |

### 2.10 `UC-31` — Theo dõi thu chi quỹ chi nhánh *(v1.1)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-31` | `GET` | `/api/cashbook/summary` | `?branch_id, from, to` (mặc định: đầu tháng → hôm nay; tối đa 366 ngày) | `{ period: { from, to }, branch_code, balances: { CASH, BANK_TRANSFER, total_vnd }, period_totals: { inflow_vnd, outflow_vnd }, latest_remittance_variance_vnd }` — `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SALE_CSKH` `SHIPPER` `403` |
| `UC-31` | `GET` | `/api/cashbook/entries` | `?branch_id, direction, payment_channel, source_type, from, to, sort, fields, page, limit` | `{ data: CashbookEntry[], meta }` — dòng tiền vào/ra tách từ `order_payments`, `production_batches`, `cashbook_entries` (`INGREDIENT_RECEIPT` — nhập kho nguyên liệu `UC-38`, 1 lần khi `BRANCH_FUND`), `operating_expenses`, `marketing_expense_allocations`, `cod_remittances`; mẻ nấu `RECIPE`/`INGREDIENT_STOCK` **không** sinh thêm dòng chi quỹ (`3A`); `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SALE_CSKH` `SHIPPER` `403` |
| `UC-31` | `POST` | `/api/cashbook/opening-balances` | `{ branch_id, payment_channel ("CASH" \| "BANK_TRANSFER"), direction ("IN" \| "OUT"), amount_vnd (> 0), occurred_at? ("YYYY-MM-DD", mặc định hôm nay UTC+7, không ở tương lai), note (bắt buộc, trim, tối đa 500 ký tự) }` | `{ ...CashbookEntry (source_type: "OPENING_BALANCE", source_id: null), balances_after: { CASH, BANK_TRANSFER, total_vnd } }` + `audit_logs` `CASHBOOK_OPENING_BALANCE` trong cùng `withTransaction`; cho phép nhập nhiều lần; chống gửi đúp trong cửa sổ ngắn; giữ nguyên chặn `E7` (`403 AUTH-002` + `AUTH_DENIED`) trên `POST/PUT/PATCH/DELETE /api/cashbook/summary`, `/api/cashbook/entries` và `PUT/PATCH/DELETE /api/cashbook/opening-balances` | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-015` (bù trừ `OUT` vượt số dư kênh hiện tại hoặc gửi trùng chống bấm đúp), `422 VAL-003` `VAL-004` `BIZ-010` | **Chỉ** `ADMIN` · còn lại (`ACCOUNTANT`, `BRANCH_OPS`, `SHIPPER`, `SALE_CSKH`) `403` (+ `AUTH_DENIED`) |
| `UC-31` | `GET` | `/api/cod-remittances` | `?branch_id, shipper_user_id, payment_channel, from, to, sort, fields, page, limit` | `{ data: CodRemittance[], meta }` — `SHIPPER` chỉ thấy dòng có `shipper_user_id = req.user.id`; `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · `SHIPPER` Của mình · `SALE_CSKH` `403` |
| `UC-31` | `POST` | `/api/cod-remittances` | `{ branch_id?, shipper_user_id?, payment_channel, remitted_amount_vnd, note? }` | `{ ...CodRemittance, expected_amount_vnd, variance_vnd }` + `audit_logs` `COD_REMITTANCE_RECORDED` — chênh lệch so với tổng đơn đã thu → bắt buộc `note` (`BIZ-010`) | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-015`, `422 VAL-003` `BIZ-010` | `ADMIN` Được · `SHIPPER` Của mình (chi nhánh làm việc) · còn lại `403` |

> **Ghi chú Mức 2 `UC-31` (`POST /api/cashbook/opening-balances`):** (a) khai báo route này **trước** middleware chặn `E7` trên `/api/cashbook/*` để không bị wildcard trả `403 AUTH-002`; (b) cho phép chi nhánh `ACTIVE` và `NOT_OPENED` (chuẩn bị khai trương), không tính vào báo cáo lãi lỗ `UC-32`; (c) mọi yêu cầu sửa tay trên `/api/cashbook/summary`, `/api/cashbook/entries` và `PUT/PATCH/DELETE /api/cashbook/opening-balances` vẫn bị chặn `E7` (`403 AUTH-002` + `AUTH_DENIED`).

### 2.11 `UC-29` — Ghi nhận chi phí vận hành chi nhánh *(v1.1, Mức 2 Admin sửa/xóa)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-29` | `GET` | `/api/operating-expenses` | `?branch_id, status, category, from, to, sort, fields, page, limit` | `{ data: OperatingExpense[], meta, summary: { pending_amount_vnd, approved_amount_vnd, missing_electricity_or_fuel_in_month } }` — `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán (v1.6 `1B`/`4A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · `BRANCH_OPS` CN · còn lại `403` |
| `UC-29` | `POST` | `/api/operating-expenses` | `{ branch_id?, category, expense_date, amount_vnd, funding_source, payment_channel?, note? }` | `OperatingExpense` (`status = PENDING_APPROVAL`) + `audit_logs` `OPERATING_EXPENSE_CREATED` | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-015`, `422 VAL-003` `VAL-004` | `ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` `SALE_CSKH` `SHIPPER` `403` |
| `UC-29` | `POST` | `/api/operating-expenses/:id/approve` | *(không body)* | `{ ...OperatingExpense, status: "APPROVED", cashbook_entry_id? }` + `audit_logs` `OPERATING_EXPENSE_APPROVED` — trừ quỹ chi nhánh nếu `BRANCH_FUND` (kiểm số dư → `BIZ-015`); `ACCOUNTANT` chỉ duyệt phiếu thuộc đúng 1 chi nhánh được gán, phiếu chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED` | `200` | `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · còn lại `403` |
| `UC-29` | `POST` | `/api/operating-expenses/:id/reject` | `{ reason }` (**bắt buộc**) | `{ ...OperatingExpense, status: "REJECTED", rejection_reason }` + `audit_logs` `OPERATING_EXPENSE_REJECTED`; `ACCOUNTANT` chỉ từ chối phiếu thuộc đúng 1 chi nhánh được gán, phiếu chi nhánh khác → `403 AUTH-002` + `AUTH_DENIED` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015`, `422 BIZ-010` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh) · còn lại `403` |
| `UC-29` | `PATCH` | `/api/operating-expenses/:id` | `{ category?, expense_date?, amount_vnd?, funding_source?, payment_channel?, note? }` *(ít nhất 1 trường; khóa `branch_id`, không đổi `status`)* | `{ ...OperatingExpense, reversal_cashbook_entry_ids?: number[] }` + `audit_logs` `OPERATING_EXPENSE_UPDATED` — phiếu `PENDING_APPROVAL`/`REJECTED` không tác động sổ quỹ; phiếu `APPROVED` giữ nguyên dòng `OPERATING_EXPENSE` gốc, mọi chênh lệch ghi `OPERATING_EXPENSE_REVERSAL` (`source_id = NULL`), nếu phát sinh `OUT` mới phải khóa `branches FOR UPDATE` kiểm số dư kênh (`409 BIZ-015`); `UC-32` tự cập nhật | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015`, `422 VAL-003` `VAL-004` | `ADMIN` Được · `ACCOUNTANT` `BRANCH_OPS` `SALE_CSKH` `SHIPPER` `403` |
| `UC-29` | `DELETE` | `/api/operating-expenses/:id` | *(không body)* | `{ id, deleted: true, reversal_cashbook_entry_id?: number \| null }` + `audit_logs` `OPERATING_EXPENSE_DELETED` — xóa mềm (`deleted_at = NOW()`), khóa dòng `FOR UPDATE` chống bấm đúp (gọi lần 2 → `404 APP-002`); nếu phiếu `APPROVED` dùng `BRANCH_FUND` ghi hoàn quỹ `IN` `OPERATING_EXPENSE_REVERSAL` (`source_id = NULL`, không chặn `BIZ-015`); `UC-32` tự trừ | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · `ACCOUNTANT` `BRANCH_OPS` `SALE_CSKH` `SHIPPER` `403` |

### 2.12 `UC-30` — Ghi nhận chi phí marketing theo chi nhánh *(v1.1)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-30` | `GET` | `/api/marketing-expenses` | `?branch_id, category, from, to, sort, fields, page, limit` | `{ data: MarketingExpense[], meta, summary: { total_amount_vnd, by_branch: [{ branch_id, branch_code, allocated_vnd }] } }` — với `ACCOUNTANT` (v1.6 `3A` + Bẫy 2): chỉ trả khoản chi có phân bổ thuộc đúng 1 chi nhánh được gán; mỗi dòng chỉ chứa phần `allocations` thuộc chi nhánh mình và `total_amount_vnd` hiển thị là phần phân bổ của riêng chi nhánh mình (tuyệt đối **không lộ `total_amount_vnd` gốc** của khoản chi đa chi nhánh do `ADMIN` nhập) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN (1 chi nhánh, chỉ phần phân bổ CN mình) · còn lại `403` |
| `UC-30` | `POST` | `/api/marketing-expenses` | `{ category, expense_date, total_amount_vnd, funding_source, payment_channel?, note?, allocations: [{ branch_id, allocated_amount_vnd }] }` | `{ ...MarketingExpense, allocations: [...] }` + `audit_logs` `MARKETING_EXPENSE_RECORDED` — tổng `allocations` phải bằng `total_amount_vnd` (`BIZ-016`); `ACCOUNTANT` chỉ được phân bổ **100% vào đúng 1 chi nhánh được gán** (gửi bất kỳ phân bổ sang chi nhánh khác/khoản chi đa chi nhánh → `403 AUTH-002` + `audit_logs.AUTH_DENIED`) | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-015`, `422 VAL-003` `VAL-004` `BIZ-016` | `ADMIN` Được (mọi chi nhánh + đa chi nhánh) · `ACCOUNTANT` CN (1 chi nhánh duy nhất) · `SALE_CSKH` `BRANCH_OPS` `SHIPPER` `403` |

### 2.13 `UC-25` — Nhắc gọi khách hàng mua lại *(v1.2)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-25` | `GET` | `/api/care-reminders` | `?due_scope, branch_id, assigned_sale_user_id, status, q, from, to, sort, fields, page, limit` (mặc định: `from` = hôm nay − 30 ngày, `to` = hôm nay; mặc định `status = PENDING`; `due_scope` tùy chọn `today\|overdue\|upcoming\|all`) | `{ data: CareReminder[], meta }` — mỗi dòng gồm `id`, `branch_id`, `branch_name`, `customer_id`, `customer_name`, `customer_phone`, `source_order_id`, `order_code`, `paid_box_quantity`, `reminder_days`, `due_date`, `status`, `is_overdue`, `assigned_sale_user_id`, `assigned_sale_name`, `closed_at`; `SALE_CSKH` chỉ thấy dòng có `assigned_sale_user_id = req.user.id` và chi nhánh thuộc phạm vi | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403` |
| `UC-25` | `GET` | `/api/care-reminders/:id` | *(không body)* | `{ ...CareReminder, customer_care_status, customer_care_pause_reason, customer_care_paused_at, care_logs: [{ id, outcome_code, actor_name, taste_reason, next_follow_up_date, note, contacted_at }], recent_orders: [{ id, order_code, status, paid_at, paid_box_quantity, total_quantity }] }` — kèm tối đa 5 đơn hoàn tất gần nhất và lịch sử chăm sóc gần nhất của khách; `SALE_CSKH` không phụ trách → `403 AUTH-002` + `audit_logs.AUTH_DENIED` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403` |

### 2.14 `UC-26` — Cập nhật kết quả chăm sóc khách hàng *(v1.2)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-26` | `POST` | `/api/care-reminders/:id/outcomes` | `{ outcome_code: "REORDERED" \| "STILL_HAS_STOCK" \| "TASTE_MISMATCH" \| "UNREACHABLE", taste_reason?, next_follow_up_date?, note? }` (`next_follow_up_date` bắt buộc khi `STILL_HAS_STOCK`, tùy chọn khi `UNREACHABLE` — mặc định `+1 ngày`; `taste_reason` bắt buộc khi `TASTE_MISMATCH`; `note` tối đa 500 ký tự sau `.trim()`) | `{ reminder, care_log, follow_up_reminder?, customer_care_status, create_order_prefill? }` — 1 transaction nguyên khối: đóng nhắc cũ (`COMPLETED`) + ghi `customer_care_logs` + tạo nhắc nối tiếp hoặc đổi `customers.care_status = 'PAUSED'` + `audit_logs` (`CARE_OUTCOME_RECORDED`, `CUSTOMER_CARE_PAUSED`); `create_order_prefill` trả khi `REORDERED` để chuyển nhanh `UC-09` (`/don-hang/tao?phone=...`) | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-017`, `422 VAL-004` `BIZ-010` | `ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403` |
| `UC-26` | `GET` | `/api/customers/:id/care-history` | `?page, limit` | `{ customer: { id, full_name, phone, default_address, loyalty_stamp_count, care_owner_user_id, care_owner_name, care_status, care_pause_reason, care_paused_at, has_active_monthly_plan }, active_reminder, data: CustomerCareLog[], meta }` — lịch sử chăm sóc khách phân trang; `SALE_CSKH` phải thỏa đồng thời `care_owner_user_id === req.user.id` và phạm vi chi nhánh, nếu không → `403 AUTH-002` + `audit_logs.AUTH_DENIED` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403` |
| `UC-26` | `POST` | `/api/customers/:id/care-notes` | `{ note, care_reminder_id? }` (`note` bắt buộc, tối đa 500 ký tự sau `.trim()`) | `{ care_log }` + `audit_logs` `CARE_OUTCOME_RECORDED` (`outcome_code = 'NOTE_ADDED'`) — ghi chú bổ sung khi nhắc đã đóng (`E5`) hoặc khách `Tạm dừng nhắc` (`E4`); sai quyền 2 trục → `403 AUTH-002` + `AUTH_DENIED` | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403` |
| `UC-26` | `POST` | `/api/customers/:id/resume-care` | `{ note? }` | `{ customer, care_log }` + `audit_logs` `CUSTOMER_CARE_RESUMED` (`outcome_code = 'CARE_RESUMED'`) — bật lại chăm sóc từ `PAUSED` → `ACTIVE`; nếu khách đang `ACTIVE` → `409 BIZ-017`; sai quyền 2 trục → `403 AUTH-002` + `AUTH_DENIED` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-017` | `ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403` |

### 2.15 `UC-35` & `UC-36` — Quản lý khách hàng *(v1.3)*

> **Lưu ý thứ tự route Express:** khai báo các route tĩnh `GET /api/customers/directory`, `GET /api/customers/care-owners`, `GET /api/customers/import-template` (và `POST /api/customers/imports`) **trước** `/api/customers/:id`.

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-35` | `GET` | `/api/customers/directory` | `?branch_id, care_owner_user_id, source_channel, tag, care_status, inactive_days, q, sort, page, limit` | `{ data: CustomerDirectoryItem[], meta }` — mỗi dòng gồm thông tin hồ sơ (`id`, `phone`, `full_name`, `primary_branch_id`, `primary_branch_name`, `care_owner_user_id`, `care_owner_name`, `source_channel`, `tags`, `note`, `care_status`, `loyalty_stamp_count`, `is_anonymized`) + **4 chỉ số động** từ đơn `COMPLETED` (`total_completed_orders`, `total_boxes_purchased`, `total_spent_vnd`, `last_order_at`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | `ADMIN` Được · `SALE_CSKH` CN · còn lại `403` |
| `UC-35` | `GET` | `/api/customers/care-owners` | *(không tham số)* | `{ data: [{ id, full_name, username }] }` — danh sách toàn bộ nhân sự có vai trò `ADMIN` hoặc `SALE_CSKH` đang hoạt động (`is_active = true`) phục vụ `Admin` chọn/gán và lọc Người phụ trách trên `SCR-16` | `200` | `401 AUTH-001`, `403 AUTH-002` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-35` | `POST` | `/api/customers` | `{ phone, full_name, default_address?, primary_branch_id?, care_owner_user_id?, source_channel?, tags?, note?, has_prior_delivery_history?, opening_loyalty_stamps?, opening_loyalty_reason?, initial_care_due_date? }` (`opening_loyalty_stamps` `1..4` kèm `opening_loyalty_reason` chỉ `ADMIN`) | `{ customer, initial_reminder?, loyalty_ledger? }` + `audit_logs` (`CUSTOMER_CREATED`, tùy chọn `LOYALTY_OPENING_BALANCE`) | `201` | `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-017` `BIZ-018`, `422 VAL-004` `BIZ-010` | `ADMIN` Được · `SALE_CSKH` CN · còn lại `403` |
| `UC-35` | `GET` | `/api/customers/:id` | *(không body)* | `{ customer, stats: { total_completed_orders, total_boxes_purchased, total_spent_vnd, last_order_at, favorite_product, preferred_delivery_method, freeship_eligible }, active_reminder, recent_orders: [...], loyalty_ledgers: [...], recent_care_logs: [...] }` — Hồ sơ khách 360° | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · `SALE_CSKH` CN · còn lại `403` |
| `UC-35` | `PATCH` | `/api/customers/:id` | `{ full_name?, default_address?, primary_branch_id?, care_owner_user_id?, source_channel?, tags?, note?, has_prior_delivery_history? }` (`care_owner_user_id` & `has_prior_delivery_history` chỉ `ADMIN`) | `{ customer }` + `audit_logs` (`CUSTOMER_UPDATED`, thêm `CUSTOMER_OWNER_CHANGED` nếu đổi người phụ trách; đồng thời tự động chuyển `care_reminders.assigned_sale_user_id` của lịch nhắc `PENDING` hiện có (nếu có) sang người phụ trách mới trong cùng transaction) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-018` | `ADMIN` Được · `SALE_CSKH` Của mình (phạm vi CN) · còn lại `403` |
| `UC-36` | `POST` | `/api/customers/:id/anonymize` | `{ reason }` (**bắt buộc**) | `{ customer: { id, full_name: "Khách đã ẩn danh", is_anonymized: true, anonymized_at }, cancelled_reminders_count }` + `audit_logs` `CUSTOMER_ANONYMIZED` — giữ nguyên `orders` và `order_payments` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-018`, `422 BIZ-010` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-36` | `GET` | `/api/customers/import-template` | *(không tham số)* | Tệp CSV UTF-8 BOM (`text/csv; charset=utf-8`) kèm tiêu đề cột chuẩn và 1 dòng ví dụ | `200` | `401 AUTH-001`, `403 AUTH-002` | `ADMIN` Được · `SALE_CSKH` CN · còn lại `403` |
| `UC-36` | `POST` | `/api/customers/imports` | `{ mode: "PREVIEW" \| "COMMIT", duplicate_strategy?: "SKIP" \| "FILL_EMPTY", rows: [...] }` (tối đa 500 dòng; cột `opening_loyalty_stamps` chỉ `ADMIN`) | `{ mode, summary: { total, valid, created, updated, skipped, failed }, results: [{ row_number, status, phone, issues? }] }` + `audit_logs` `CUSTOMER_IMPORTED` (khi `COMMIT`) | `200` (`PREVIEW`) / `201` (`COMMIT`) | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 BIZ-019` | `ADMIN` Được · `SALE_CSKH` CN · còn lại `403` |
| `UC-35` | `GET` | `/api/customer-tags` | `?is_active` (`true` \| `false`, tùy chọn; mặc định trả toàn bộ nhãn chưa xóa) | `{ data: [{ id, name, is_active, created_by_user_id, created_at, updated_at }] }` — danh mục nhãn khách hàng dùng chung (sắp xếp `is_active DESC, LOWER(name) ASC, id ASC`); `SALE_CSKH` dùng cả nhãn `Đang dùng` để chọn và nhãn `Ngưng dùng` để lọc trên `SCR-16` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | `ADMIN` Được · `SALE_CSKH` Được (chỉ đọc) · còn lại `403` |
| `UC-35` | `POST` | `/api/customer-tags` | `{ name }` (chuẩn hóa `Unicode NFC + trim + gộp nhiều khoảng trắng -> 1 khoảng trắng`, `1..50` ký tự) | `{ tag: { id, name, is_active: true, created_by_user_id, created_at, updated_at } }` + `audit_logs` `CUSTOMER_TAG_CREATED` (`entity_type = 'customer_tags'`); chặn trùng tên không phân biệt hoa/thường & khoảng trắng đầu/cuối (`LOWER(TRIM(name))` sau chuẩn hóa NFC) với mọi nhãn chưa xóa kể cả `Ngưng dùng` | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-018` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-35` | `PATCH` | `/api/customer-tags/:id` | `{ name?, is_active? }` (`name` chuẩn hóa `NFC + trim + gộp khoảng trắng`, `1..50` ký tự; `is_active = false` là `Ngưng dùng`, không xóa cứng) | `{ tag: { id, name, is_active, created_by_user_id, created_at, updated_at }, updated_customers_count }` + `audit_logs` `CUSTOMER_TAG_UPDATED` — khi đổi `name` (`A → B`) thì đồng bộ `array_replace` kèm khử trùng (`DISTINCT`) trên `customers.tags` của khách chưa ẩn danh đang gắn nhãn `A` trong cùng transaction, trả `updated_customers_count` = số hồ sơ thực tế có thay đổi mảng `tags` (`0` nếu không đổi tên hoặc chưa có khách nào gắn nhãn); tắt `Ngưng dùng` giữ nguyên nhãn trên hồ sơ khách cũ và vẫn lọc được | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-018` | **Chỉ** `ADMIN` · còn lại `403` |

### 2.16 `UC-37` — Nhập tay đơn hàng lịch sử *(v1.4)*

> **Lưu ý thứ tự route Express:** khai báo route tĩnh `POST /api/orders/historical` **trước** các route động `/api/orders/:id/*` để Express không hiểu `historical` là `:id`.

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-37` | `POST` | `/api/orders/historical` | `{ branch_id, paid_date (YYYY-MM-DD quá khứ), payment_method: "CASH" \| "BANK_TRANSFER", delivery_method?: "INTERNAL_BIKE" \| "SELF_PICKUP" (mặc định `SELF_PICKUP`), is_walk_in?: boolean (mặc định `false`, chỉ `SELF_PICKUP`), customer_phone?, customer_name?, delivery_address?, care_owner_user_id?, apply_loyalty? (mặc định `true` khi có SĐT), force_loyalty_redeem?, historical_cogs_vnd? (>= 0, bỏ trống = tự tính theo `unit_ref_cost_vnd`), create_care_reminder? (mặc định `false`), note?, items: [{ product_id, product_combo_id?, paid_quantity }] }` | `{ ...Order, is_historical: true, historical_cogs_vnd, branch_code, items, payment, totals: { total_quantity, bonus_quantity, subtotal_vnd, total_amount_vnd }, customer: { id, full_name, phone, created }, loyalty: { applied, stamp_count, redeemed } }` + `audit_logs` `HISTORICAL_ORDER_CREATED` — 1 giao dịch nguyên khối: tạo đơn `COMPLETED`/`PAID`, `order_items`, `order_status_histories`, `order_payments` (`paid_at` = `paid_date` theo giờ `UTC+7`), tự tạo khách nếu mới, ghi tích điểm có kiểm soát `OPENING_BALANCE`; **không** trừ FEFO/`batch_allocations`, **không** ghi `cashbook_entries`/`cod_remittances`, **không** tự tạo `care_reminders` quá hạn | `201` | `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-012` `BIZ-018` `BIZ-020`, `422 VAL-003` `VAL-004` `BIZ-013` | **Chỉ** `ADMIN` · còn lại `403` |

### 2.17 `UC-33` — Cấp, thu hồi tài khoản nhân sự và phân quyền chức vụ *(v1.5)*

> **Lưu ý thứ tự route Express:** khai báo route tĩnh `GET /api/users/roles` **trước** `GET /api/users/:id` để Express không hiểu `roles` là `:id`. Tuyệt đối không bao giờ serialize `password_hash`, `token_hash`, `deleted_at`. **v1.6 (`1B`):** `ACCOUNTANT` bắt buộc `scope_type = "BRANCH"` đúng 1 chi nhánh (`is_single_branch_required = true`, `is_global_scope_required = false`); gửi `GLOBAL` hoặc ≥ 2 chi nhánh → `422 BIZ-021`.

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-33` | `GET` | `/api/users` | `?q, status, role_code, branch_id, sort, page, limit` | `{ data: UserListItem[], meta }` — mỗi dòng gồm `id`, `username`, `full_name`, `phone`, `is_active`, `locked_until_at`, `active_sessions_count`, `assignments: [{ role_code, role_name, scope_type, branch_id, branch_code, branch_name }]`, `created_at`, `updated_at` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-33` | `GET` | `/api/users/roles` | *(không tham số)* | `{ data: [{ id, code, name, is_single_branch_required, is_global_scope_required }] }` | `200` | `401 AUTH-001`, `403 AUTH-002` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-33` | `GET` | `/api/users/:id` | *(không body)* | `{ user: UserDetail }` (gồm `id`, `username`, `full_name`, `phone`, `is_active`, `locked_until_at`, `assignments`, `active_sessions_count`, `created_at`, `updated_at`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-33` | `POST` | `/api/users` | `{ full_name, username, phone?, password, is_active?, assignments: [{ role_code, scope_type: "GLOBAL" \| "BRANCH", branch_id? }] }` | `{ user: UserDetail }` + `audit_logs` `USER_CREATED` — 1 giao dịch nguyên khối tạo `users` + `user_branch_roles` | `201` | `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-023`, `422 BIZ-021` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-33` | `PATCH` | `/api/users/:id` | `{ full_name?, phone?, is_active?, assignments? }` | `{ user: UserDetail }` + `audit_logs` `USER_UPDATED` (kể cả khi tự sửa quyền `E8`) — đồng bộ lại `user_branch_roles`; nếu bỏ `is_active = false` thì thu hồi phiên đang mở | `200` | `400 VAL-001` `VAL-002`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-022` `BIZ-023`, `422 BIZ-021` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-33` | `PATCH` | `/api/users/:id/status` | `{ is_active: boolean }` | `{ user: { id, is_active, revoked_sessions_count } }` + `audit_logs` `USER_STATUS_CHANGED` — khi khóa (`is_active = false`) thu hồi ngay mọi phiên đang mở (`E9`/`TC-20`); chặn khóa `ADMIN` cuối cùng hoặc tự khóa chính mình | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-022` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-33` | `POST` | `/api/users/:id/reset-password` | `{ new_password }` (tối thiểu 8 ký tự) | `{ updated: true, revoked_sessions_count }` + `audit_logs` `USER_PASSWORD_RESET` — cập nhật `password_hash` và thu hồi toàn bộ phiên cũ của tài khoản | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-33` | `POST` | `/api/users/:id/revoke-sessions` | *(không body)* | `{ revoked: true, revoked_sessions_count }` + `audit_logs` `USER_SESSIONS_REVOKED` | `200` | `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | **Chỉ** `ADMIN` · còn lại `403` |

### 2.18 `UC-38` — Nhập kho & tồn kho nguyên liệu theo chi nhánh *(v1.7)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-38` | `GET` | `/api/ingredients` | `?q, is_active, fields, page, limit` | `{ data: Ingredient[], meta }` — danh mục nguyên liệu (seed 6 mục: đường, muối, sữa đặc, sữa tươi, hũ đựng, nếp cẩm) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | `ADMIN` Được · `ACCOUNTANT` CN · `BRANCH_OPS` CN · còn lại `403` |
| `UC-38` | `POST` | `/api/ingredients` | `{ code, name, unit }` | `Ingredient` vừa tạo + `audit_logs` `INGREDIENT_CREATED` | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `409 BIZ-025` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-38` | `PATCH` | `/api/ingredients/:id` | `{ name?, unit?, is_active? }` | `Ingredient` sau sửa + `audit_logs` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-025` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-38` | `GET` | `/api/ingredient-receipts` | `?branch_id, ingredient_id, from, to, sort, fields, page, limit` | `{ data: IngredientReceipt[], meta }` — mỗi dòng là 1 lô FIFO gồm `receipt_code`, `received_date`, `quantity_received`, `remaining_quantity`, `unit_cost_vnd`, `total_cost_vnd`, `funding_source`, `payment_channel`; `ACCOUNTANT` chỉ xem đúng 1 chi nhánh được gán | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `422 VAL-005` | `ADMIN` Được · `ACCOUNTANT` CN · `BRANCH_OPS` CN · còn lại `403` |
| `UC-38` | `POST` | `/api/ingredient-receipts` | `{ branch_id?, ingredient_id, received_date, quantity_received, unit_cost_vnd, funding_source?, payment_channel?, note? }` | `IngredientReceipt` vừa tạo (`remaining_quantity = quantity_received`, `total_cost_vnd = Math.round(quantity_received * unit_cost_vnd)`) + `ingredient_stock_movements` `RECEIPT` + `audit_logs.INGREDIENT_RECEIPT_RECORDED`; nếu `BRANCH_FUND` ghi **đúng 1 lần** `cashbook_entries` `OUT` `source_type = INGREDIENT_RECEIPT`, `source_id = receipt.id` (`3A`) | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-025`, `422 VAL-003` `VAL-004` | `ADMIN` (chi nhánh đang hoạt động) · `BRANCH_OPS` CN (khóa cứng chi nhánh theo phiên) · còn lại `403` |
| `UC-38` | `PATCH` | `/api/ingredient-receipts/:id` | `{ ingredient_id?, received_date?, quantity_received?, unit_cost_vnd?, funding_source?, payment_channel?, note? }` (không nhận `branch_id`; trong 60 phút theo `NOW() - created_at <= 60 phút` mở toàn bộ trường; quá 60 phút chỉ nhận `{ note }`; lô đã xuất dùng khóa `ingredient_id`, `unit_cost_vnd`, `received_date` và không cho giảm `quantity_received < phần đã xuất`) | `{ receipt: IngredientReceipt, audit_logged: true }` — cập nhật phiếu + ghi bù trừ append-only `ingredient_stock_movements` `ADJUSTMENT` (`reason_code = 'RECEIPT_UPDATED'`, chỉ khi `quantity_delta <> 0`) và `cashbook_entries` `source_type = 'INGREDIENT_RECEIPT_REVERSAL'`, `source_id = NULL` khi có chênh lệch tiền/kênh/nguồn (kiểm số dư kênh nếu phát sinh `OUT` mới) + `audit_logs.INGREDIENT_RECEIPT_UPDATED` | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-015` `BIZ-027` `BIZ-028`, `422 VAL-003` `VAL-004` | `ADMIN` Được · `BRANCH_OPS` CN · còn lại `403` |
| `UC-38` | `DELETE` | `/api/ingredient-receipts/:id` | *(không body)* — chỉ trong 60 phút đầu (`NOW() - created_at <= 60 phút`) và lô chưa phát sinh xuất dùng/kiểm kê | `{ deleted: true, id, receipt_code, reversed_cashbook_entry_id: number \| null, audit_logged: true }` — xóa mềm giữ dòng cũ (`deleted_at = NOW()`, `remaining_quantity = 0`), ghi `ingredient_stock_movements` `ADJUSTMENT` (`-quantity_received`, `reason_code = 'RECEIPT_DELETED'`), ghi `cashbook_entries` `IN` `source_type = 'INGREDIENT_RECEIPT_REVERSAL'`, `source_id = NULL` nếu phiếu `BRANCH_FUND`, ghi `audit_logs.INGREDIENT_RECEIPT_DELETED` | `200` | `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-003` `BIZ-027` `BIZ-028` | `ADMIN` Được · `BRANCH_OPS` CN · còn lại `403` |
| `UC-38` | `GET` | `/api/ingredient-stock` | `?branch_id, ingredient_id` | `{ data: [{ ingredient_id, code, name, unit, on_hand, lots: [{ ingredient_receipt_id, receipt_code, received_date, remaining_quantity, unit_cost_vnd }] }] }` — tồn = `SUM(remaining_quantity)` theo `(chi nhánh, nguyên liệu)`, sắp FIFO (`received_date ASC, created_at ASC, id ASC`), **không quản lý hạn dùng nguyên liệu** (`8A`) | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | `ADMIN` Được · `ACCOUNTANT` CN · `BRANCH_OPS` CN · còn lại `403` |
| `UC-38` | `POST` | `/api/ingredient-stock/adjustments` | `{ branch_id?, ingredient_id, actual_quantity, reason, ingredient_receipt_id?, unit_cost_vnd? }` (**`reason` bắt buộc**) | `{ ingredient_id, previous_on_hand, actual_quantity, delta, movements: [...], audit_logged: true }` — giảm tồn trừ FIFO lô cũ nhất (hoặc lô chỉ định); tăng tồn tạo lô điều chỉnh cần `unit_cost_vnd`; ghi `ingredient_stock_movements` `ADJUSTMENT` + `audit_logs.INGREDIENT_STOCK_ADJUSTED` | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-027`, `422 VAL-003` `BIZ-010` | `ADMIN` Được · `BRANCH_OPS` CN · còn lại `403` |

### 2.19 `UC-39` — Định mức công thức mẻ nấu theo chi nhánh *(v1.7)*

| Mã UC | Phương thức | Đường dẫn | Dữ liệu vào | Dữ liệu ra | Mã thành công | Các mã lỗi | Vai trò được gọi |
|---|---|---|---|---|---|---|---|
| `UC-39` | `GET` | `/api/recipes` | `?branch_id, product_id, is_active, page, limit` | `{ data: Recipe[], meta }` — mỗi định mức gồm `branch_id`, `product_id`, `name`, `standard_output_quantity`, `is_active`, `items: [{ ingredient_id, ingredient_name, unit, quantity_per_batch }]`; `ACCOUNTANT`/`BRANCH_OPS` chỉ xem chi nhánh được gán | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002` | `ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` CN · còn lại `403` |
| `UC-39` | `POST` | `/api/recipes` | `{ branch_id, product_id, name, standard_output_quantity (mặc định 63), items: [{ ingredient_id, quantity_per_batch }] }` | `Recipe` vừa tạo + `audit_logs` `RECIPE_CREATED` — chặn trùng định mức active hoặc trùng nguyên liệu trong cùng định mức (`BIZ-025`) | `201` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-025`, `422 VAL-003` `BIZ-026` | **Chỉ** `ADMIN` · còn lại `403` |
| `UC-39` | `GET` | `/api/recipes/:id` | *(không body)* | `{ recipe: Recipe, items: RecipeItem[] }` | `200` | `401 AUTH-001`, `403 AUTH-002`, `404 APP-002` | `ADMIN` Được · `BRANCH_OPS` CN · `ACCOUNTANT` CN · còn lại `403` |
| `UC-39` | `PATCH` | `/api/recipes/:id` | `{ name?, standard_output_quantity?, items?, is_active? }` (sửa trực tiếp — `5A`) | `Recipe` sau sửa + `audit_logs` `RECIPE_UPDATED` — mẻ cũ giữ snapshot `production_batch_ingredients`, mẻ mới dùng định mức mới | `200` | `400 VAL-001`, `401 AUTH-001`, `403 AUTH-002`, `404 APP-002`, `409 BIZ-025`, `422 VAL-003` `BIZ-026` | **Chỉ** `ADMIN` · còn lại `403` |

### 2.20 `PUB-01` — Route Handler công khai trên Next.js (`src/web`)

> **Lưu ý phạm vi:** endpoint dưới đây là Route Handler phía server của Next.js (`src/web`), **không** thuộc Express `src/api`, không yêu cầu đăng nhập/cookie JWT, không ghi DB và **không** tính vào bảng phân quyền RBAC nội bộ hay số 87 cặp `METHOD + PATH` của `src/api` (giữ nguyên tương thích ngược 100% cho toàn bộ API cũ).

- **Đường dẫn:** `POST /api/public/landing-orders` (công khai cho khách B2C trên Landing Page `PUB-01`).
- **Đầu vào JSON:** `{ package_id, delivery_method, name, phone, address?, website? }`
  - Validate chặt phía server: `package_id` thuộc danh sách gói hợp lệ trong `landing-data` (server tự tra tên/giá gói, không tin chuỗi tên/giá tự do từ client); `delivery_method` thuộc `delivery | pickup-sg | pickup-bl`; `name` 2–80 ký tự sau khi cắt khoảng trắng; `phone` đúng định dạng SĐT Việt Nam sau chuẩn hóa; `address` bắt buộc 5–250 ký tự khi `delivery_method = delivery` (bỏ qua khi nhận tại quầy); trường bẫy bot tùy chọn `website` phải rỗng; giới hạn kích thước body yêu cầu.
- **Bảo mật & bí mật:**
  - Chỉ đọc `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` từ `process.env` phía server (`src/web`); **tuyệt đối không** dùng tiền tố `NEXT_PUBLIC_`, không trả token/URL Telegram về client và không ghi log lộ token.
  - Gửi tin nhắn dạng plain text hoặc thoát ký tự đặc biệt an toàn khi gọi Telegram `sendMessage` để tránh lỗi định dạng/chèn liên kết ngoài; đặt timeout gọi Telegram (8–10 giây).
- **Rate-limit & chống ngập nhóm:** giới hạn theo IP (ví dụ tối đa 5 yêu cầu / 10 phút / IP) kết hợp giới hạn chung mức nhóm để bảo vệ ngưỡng **20 tin nhắn/phút/group** của Telegram; vượt ngưỡng trả `429` (`APP-003`) kèm header `Retry-After` và thông báo tiếng Việt hướng dẫn gửi Zalo/gọi Hotline.
- **Phản hồi chuẩn khuôn dự án:**
  - `200`: `{ sent: true, message }` — đã gửi thông báo đơn mới vào Telegram group thành công (vẫn trả kèm nội dung đơn để UI hiển thị khung dự phòng Zalo/Hotline).
  - `400` (`VAL-001`/`VAL-002`): thiếu trường, sai định dạng, gói không hợp lệ.
  - `429` (`APP-003`): vượt ngưỡng tần suất gửi.
  - `502`/`503` (`APP-000`): Telegram lỗi/timeout hoặc thiếu biến môi trường cấu hình trên server — thông báo tiếng Việt chung, không lộ chi tiết kỹ thuật.
- **Lưu ý hạ tầng Reverse Proxy:** trên Production `nhungcogai.com` (`nhungcogai.com.conf` của OpenResty đang chặn `/api/` trả `404`) và Staging `staging.nhungcogai.com` (đang chuyển `/api/` tới `src/api`), khi triển khai cần cấu hình OpenResty chuyển riêng `POST /api/public/landing-orders` tới `web` (`127.0.0.1:3103` / `127.0.0.1:3003`), giữ nguyên chặn phần `/api/*` còn lại trên `nhungcogai.com`.

---

## 3. Tự soát đường dẫn theo 5 nguyên tắc REST

### 3.1 Các dòng **vi phạm** trong [phan-quyen.md](phan-quyen.md) và cách sửa

Tôi đã quét toàn bộ 32 dòng của ma trận quyền. **4 đường dẫn** không qua được 5 nguyên tắc ở Mục 1.2. Đã chuẩn hóa như sau (cột "Đường dẫn" ở Mục 2 **đã dùng bản đã sửa**):

| # | Đường dẫn gốc trong `phan-quyen.md` | Đường dẫn đã chuẩn hóa | Nguyên tắc vi phạm | Cách sửa |
|---|---|---|---|---|
| 1 | `GET /api/customers/lookup` | `GET /api/customers` | **#1** (danh từ số nhiều) + **#2** (động từ `lookup` gắn vào `GET`) | Tra cứu là *đọc danh sách có lọc* → chính là `GET /api/customers`, điều kiện tìm nằm ở `?q`. Giữ nguyên ngoại lệ NĐ 13/2023 ở Mục 1.8 |
| 2 | `POST /api/orders/counter-sale` | `POST /api/orders/counter-sales` | **#1** (số ít `counter-sale` → phải là tài nguyên số nhiều) | Đổi thành danh từ số nhiều `counter-sales`. **Bắt buộc** khai báo route tĩnh này **trước** `POST /api/orders/:id/cancel` để Express không hiểu `counter-sales` là `:id` |
| 3 | `POST /api/orders/:id/delivery-failed` | `POST /api/orders/:id/fail-delivery` | **#4** (dùng *tên trạng thái* thay vì *động từ hành động*) | Đổi sang động từ thì hiện tại `fail-delivery`, đồng bộ với họ động từ đã có: `claim-prep`, `allocate-fefo`, `start-delivery`, `restock`, `override-freeship`, `cancel` |
| 4 | `GET /api/reports/pnl/export` | `GET /api/reports/pnl/exports` (+ `?format=csv\|pdf`) | **#1** + **#2** (động từ `export` gắn vào `GET`) | Xuất tệp là *sinh ra một tài nguyên mới* → `POST`-style không hợp với "tải xuống"; giữ `GET` (idempotent, tải được bằng link) nhưng đổi sang **danh từ số nhiều** `exports`; loại tệp chuyển thành tham số `format` |

### 3.2 Các đường dẫn **đúng** nhưng dễ bị cho là sai — kèm lý do giữ nguyên

| Đường dẫn | Trông giống vi phạm | Vì sao **đúng** |
|---|---|---|
| `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh` | #1/#2: động từ `login`/`logout`/`refresh` | Nguyên tắc **#4**: đây là hành động **không phải CRUD** trên tài nguyên `auth`, không có "thực thể phiên" để tạo bằng `POST /api/sessions` ở v1.0 vì Access JWT + Refresh Token đi qua cookie `HttpOnly` ([ADR 002](adr/002-doi-co-che-xac-thuc-jwt.md)). Nếu sau này cần liệt kê phiên đăng nhập, thêm `GET /api/sessions` riêng |
| `GET /api/auth/me` | #1: `me` không phải số nhiều | Là **alias của phiên hiện tại**, không phải bộ sưu tập. Không có `GET /api/users/:id` cho tự xem ở v1.0 (tránh mở đường IDOR). `me` là quy ước phổ quát, không sinh danh sách |
| `GET /api/products/options` | #3: quan hệ lồng không có `:id` | Đây là **route tĩnh** (danh sách rút gọn cho ô chọn), không phải tài nguyên con của 1 sản phẩm. Đặt số nhiều `options` để không đụng `:id`; **phải khai báo trước** `/api/products/:id` |
| `PATCH /api/combos/:id` | #3: không lồng dưới `/api/products/:product_id/combos/:id` | **Lồng nông có chủ đích**: combo có PK riêng và được sửa trực tiếp từ `SCR-02`; client đã biết `combo_id` nên không cần `product_id` để định danh. Lồng sâu sẽ buộc client mang 2 khóa cho 1 bản ghi. *Tạo mới* vẫn lồng đúng: `POST /api/products/:id/combos` |
| `GET /api/inventory/batches` | #1: `inventory` là danh từ không đếm được | `inventory` là **không gian tên** (tồn kho), không phải bộ sưu tập; danh từ số nhiều thật là `batches`. Cách khác là `GET /api/batches?view=inventory` — nhưng sẽ trùng path với `UC-04` trong khi **quyền khác nhau** (Sale được xem tồn khả dụng nhưng không được xem mẻ nấu) |
| `GET /api/reports/pnl` | #1: `pnl` là từ viết tắt | Là **tên báo cáo** (profit & loss), một tài nguyên số ít không đếm được như `summary`. Bản `exports` bên dưới đã đúng số nhiều |

### 3.3 Kết luận tự soát

- **90/90 dòng** trong bảng Mục 2 đã qua đủ 5 nguyên tắc (1 dòng `GET /api/health` + 89 dòng RBAC; riêng `POST /api/orders/:id/cancel` tách 2 nhánh `UNPAID`/`PAID`). Không còn đường dẫn dạng động từ (`/api/getOrder`, `/api/doConfirm`, `/api/deleteOrder`), không còn chữ in hoa, không còn `snake_case` trong path.
- **89 cặp `METHOD + PATH` duy nhất** (đúng bằng số dòng bảng trừ 1 do `cancel` tách 2 nhánh), tương ứng **70 key `paths`** trong OpenAPI `src/api/docs/openapi.js` *(2 endpoint `PATCH`/`DELETE /api/operating-expenses/:id` sẽ đồng bộ vào `openapi.js` khi triển khai code Mức 2 `UC-29`)*.
- **Quyền không đổi 1 ô nào**: mọi dòng giữ nguyên chức vụ + phạm vi chi nhánh như [phan-quyen.md](phan-quyen.md). Chỉ **hình dạng đường dẫn** được chuẩn hóa, không thêm/bớt quyền, không lộ Use Case Bản sau (`UC-03`, `UC-05`, `UC-07`, `UC-08`, `UC-10`…`UC-33` trừ `UC-32` đều **không** xuất hiện).

### 3.4 Trạng thái đồng bộ với các tài liệu khác (đã xử lý ngày 2026-12-15)

| Tệp | Nội dung | Trạng thái |
|---|---|---|
| [phan-quyen.md](phan-quyen.md) | 4 đường dẫn theo bảng 3.1: `customers/lookup` → `customers`, `counter-sale` → `counter-sales`, `delivery-failed` → `fail-delivery`, `pnl/export` → `pnl/exports`. Toàn bộ cột phân quyền **giữ nguyên 100%** | ✅ Đã cập nhật |
| [bang-ma-loi.md](bang-ma-loi.md) | `VAL-001`/`VAL-002` ở `400`; **`APP-002`** (`404`) cho "không tìm thấy bản ghi theo `id`"; tinh chỉnh v1.2: thêm **`APP-003`** (`429`), **`VAL-006`** (`400`), **`BIZ-013`** (`422`), tách E9 khỏi `BIZ-009` → `403 AUTH-002` — bảng hiện có **45 mã** | ✅ Đã cập nhật |
| [man-hinh.md](man-hinh.md) | Điền cột **"API cần"** cho `SCR-01`…`SCR-10` theo đúng 31 endpoint ở Mục 2 | ✅ Đã cập nhật |
