# Đo hiệu năng — Giai đoạn 6, Bước 6.A (Bản đầu v1.0)

> **Phạm vi:** 8 Use Case BẢN ĐẦU (`UC-01`, `UC-02`, `UC-04`, `UC-06`, `UC-09`, `UC-14`, `UC-16`, `UC-32`) trên nhánh `main` (`f552f42`).
> **Trạng thái:** Đo hiện trạng (Mục 1–4) → đã sửa **C1** (dung lượng màn hình) và **A1** (`GET /api/orders/:id`) và đo lại (Mục 5). **Chưa thêm cache**; các điểm `A2`, `A3`, `B1–B4`, `C2` còn nguyên, chờ Chủ dự án quyết định.
> **Ngày đo:** 2026-12-20.

---

## 1. Bối cảnh & phương pháp đo

- **Môi trường đo:**
  - PostgreSQL 16 cục bộ trong container tạm `postgres:16-alpine` (`127.0.0.1:55434`, tên `ncg-pg16-perf`, dựng riêng — không đụng CSDL dev/staging).
  - API Express chạy trực tiếp trên `127.0.0.1:3103` (`src/api/index.js` / `createApp`).
  - Web Next.js 15 **bản build production** (`API_URL=http://127.0.0.1:3103 npm run build` + `next start` trên `127.0.0.1:3102`), không đo dev server HMR.
  - Trình duyệt đo tải màn hình: Chromium headless qua Playwright (`@playwright/test` đã có trong devDependencies).
  - Đăng nhập đo bằng tài khoản seed giả lập `ADMIN`: `admin@nhungcogai.local` (dữ liệu seed giả lập, không dùng dữ liệu khách thật).
- **Hai đợt dữ liệu:**
  - **Đợt 1 — Dữ liệu seed hiện có** (`001_auth_seed.js`, `002_orders_seed.js`, `003_full_mvp_seed.js`): 2 chi nhánh, 5 chức vụ, 10 tài khoản, 3 sản phẩm, 5 combo, 5 lô mẻ nấu, 5 khách, 12 đơn, 13 `order_items`, 11 `order_payments`, 8 `customer_loyalty_ledgers`, 2 `batch_allocations`.
  - **Đợt 2 — Dữ liệu giả lập ẩn danh quy mô vận hành** (bơm vào container tạm, không ghi vào repo): thêm 200 khách (`098xxxxxxx`, `Khách giả lập N`), 200 mẻ nấu (`SG-PERF-0001..0200`), 1.000 đơn (`ORD-PERF-00001..01000` rải 19 ngày 01–19/12/2026), 2.000 `order_items`, 2.000 `order_status_histories`, 1.600 `batch_allocations`, 402 `order_payments`, 402 `customer_loyalty_ledgers` → sau `ANALYZE`, tổng `orders = 1.012`, `order_items = 2.013`, `batch_allocations = 1.607`, `order_payments = 404`, `order_status_histories = 2.026`, `customer_loyalty_ledgers = 403`, `production_batches = 205`, `customers = 205`.
- **Cách đo API:**
  - 5 request khởi động (warmup), sau đó 50 request tuần tự liên tiếp cho mỗi endpoint; báo cáo `min / p50 / p95 / max` (ms) bằng `performance.now()`.
  - Đếm số câu SQL thực thi mỗi request bằng cách chặn `pg.Client.prototype.query` trong tiến trình đo (tách riêng 3 câu xác thực AuthN trên mọi request đã đăng nhập và số câu của chính endpoint).
  - Chạy `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)` cho mọi câu SQL của endpoint trên chính CSDL đo.
- **Cách đo Web:**
  - Với 7 màn hình chính: `/san-pham` (`SCR-02`), `/me-nau` (`SCR-03`), `/ton-kho` (`SCR-04`), `/don-hang` (`SCR-05`), `/don-hang/10` (`SCR-07` — đơn `ORD-SG-20261218-006`), `/giao-hang` (`SCR-08`), `/bao-cao` (`SCR-09`).
  - Ghi nhận `domContentLoaded`, `load`, `networkidle` và thời gian chờ ổn định thêm 300ms sau `networkidle` (để React effect gọi API hoàn tất); cộng dung lượng giải nén (decoded bytes) của toàn bộ request (HTML + JS + CSS + font + ảnh + API JSON) và tách riêng phần API JSON, cho cả **cold cache** (xóa cache trước mỗi màn) và **warm cache**.

---

## 2. Kết quả đo 5 ngưỡng hiệu năng hiện tại

### 2.1. Bảng tổng hợp 7 endpoint chính

#### Đợt 1 — Dữ liệu seed hiện có

| Endpoint | p50 (ms) | p95 (ms) | Ngưỡng `> 500ms` | Tổng SQL/request | Ngưỡng `> 10 câu` | SQL nặng nhất `EXPLAIN` (ms) | Ngưỡng `> 100ms` | Payload (bytes) |
|---|---:|---:|---|---:|---|---:|---|---:|
| `GET /api/products` | 3.29 | 4.85 | Đạt | 6 (3 AuthN + 3) | Đạt | 0.025 | Đạt | 2.107 B (~2,1 KB) |
| `GET /api/batches?from=2026-12-01&to=2026-12-31` | 2.59 | 5.80 | Đạt | 5 (3 + 2) | Đạt | 0.115 | Đạt | 2.971 B (~2,9 KB) |
| `GET /api/inventory/batches` | 2.58 | 2.91 | Đạt | 6 (3 + 3) | Đạt | 0.177 | Đạt | 2.485 B (~2,4 KB) |
| `GET /api/orders?from=2026-12-01&to=2026-12-31` | 2.36 | 2.66 | Đạt | 5 (3 + 2) | Đạt | 0.355 | Đạt | 8.458 B (~8,3 KB) |
| **`GET /api/orders/:id`** | 2.93 | 3.17 | Đạt | **11 (3 + 8)** | **VƯỢT (11 > 10)** | 0.062 | Đạt | 4.370 B (~4,3 KB) |
| `GET /api/deliveries?from=2026-12-01&to=2026-12-31` | 2.36 | 2.85 | Đạt | 5 (3 + 2) | Đạt | 0.082 | Đạt | 2.011 B (~2,0 KB) |
| `GET /api/reports/pnl?from=2026-12-01&to=2026-12-31` | 2.39 | 3.01 | Đạt | 5 (3 + 2) | Đạt | 0.166 | Đạt | 1.059 B (~1,0 KB) |

#### Đợt 2 — Dữ liệu giả lập ẩn danh (~1.012 đơn, 2.013 dòng hàng, 205 lô, 404 thanh toán)

| Endpoint | p50 (ms) | p95 (ms) | Ngưỡng `> 500ms` | Tổng SQL/request | Ngưỡng `> 10 câu` | SQL nặng nhất `EXPLAIN` (ms) | Ngưỡng `> 100ms` | Payload (bytes) |
|---|---:|---:|---|---:|---|---:|---|---:|
| `GET /api/products` | 2.57 | 3.47 | Đạt | 6 (3 + 3) | Đạt | 0.013 | Đạt | 2.107 B (~2,1 KB) |
| `GET /api/batches?from=2026-12-01&to=2026-12-31` | 2.84 | 3.57 | Đạt | 5 (3 + 2) | Đạt | 0.154 | Đạt | 12.207 B (~11,9 KB) |
| `GET /api/inventory/batches` | 3.36 | 4.60 | Đạt | 6 (3 + 3) | Đạt | 0.183 | Đạt | 12.533 B (~12,2 KB) |
| `GET /api/orders?from=2026-12-01&to=2026-12-31` | 4.95 | 6.32 | Đạt | 5 (3 + 2) | Đạt | 2.322 | Đạt | 17.612 B (~17,2 KB) |
| **`GET /api/orders/:id`** | 3.18 | 4.92 | Đạt | **11 (3 + 8)** | **VƯỢT (11 > 10)** | 0.100 | Đạt | 5.142 B (~5,0 KB) |
| `GET /api/deliveries?from=2026-12-01&to=2026-12-31` | 4.00 | 5.01 | Đạt | 5 (3 + 2) | Đạt | 0.760 | Đạt | 21.268 B (~20,8 KB) |
| `GET /api/reports/pnl?from=2026-12-01&to=2026-12-31` | 3.28 | 4.22 | Đạt | 5 (3 + 2) | Đạt | 1.315 | Đạt | 1.081 B (~1,1 KB) |

**Kết quả truy vấn tìm kiếm `q=...` trên Đợt 2 (bổ sung để quan sát `ILIKE`):**

| Endpoint có `q` | p95 (ms) | Tổng SQL | `EXPLAIN` nặng nhất (ms) | Ghi nhận kế hoạch |
|---|---:|---:|---:|---|
| `GET /api/orders?from=2026-12-01&to=2026-12-31&q=0980000` | 9.04 | 5 | 3.776 | `Seq Scan on orders` + `LATERAL` quét `order_items` cho **1.010 đơn** trước khi `Sort top-N` và cắt `LIMIT 20` |
| `GET /api/deliveries?from=2026-12-01&to=2026-12-31&q=PERF` | 6.40 | 5 | 0.871 | `Seq Scan on orders` (lọc còn 202 đơn) + `Sort top-N` theo `delivery_scheduled_at` |
| `GET /api/batches?from=2026-12-01&to=2026-12-31&q=PERF` | 4.26 | 5 | 0.157 | `Seq Scan on production_batches` (lọc còn 59 lô) + `Sort top-N` theo `cooked_date` |

### 2.2. Kết quả đo tải màn hình Web (production build, Playwright Chromium)

#### Đợt 1 — Dữ liệu seed hiện có

| Màn hình | Cold: DCL / `networkidle` / settled (ms) | Warm: `networkidle` / settled (ms) | Ngưỡng `> 2 giây` | Cold tổng dung lượng | Warm tổng dung lượng | API JSON (cold) | Ngưỡng `> 500KB/màn` |
|---|---:|---:|---|---:|---:|---:|---|
| `SCR-02` `/san-pham` | 41.2 / 651.2 / 954.4 | 568.0 / 869.5 | Đạt | **846.8 KB** | **535.6 KB** | 2.8 KB (3 req) | **VƯỢT (cold & warm)** |
| `SCR-03` `/me-nau` | 59.0 / 657.9 / 959.9 | 564.2 / 866.0 | Đạt | **848.5 KB** | **537.3 KB** | 4.5 KB (4 req) | **VƯỢT (cold & warm)** |
| `SCR-04` `/ton-kho` | 49.7 / 644.8 / 947.2 | 545.8 / 848.4 | Đạt | **848.1 KB** | **536.8 KB** | 4.0 KB (4 req) | **VƯỢT (cold & warm)** |
| `SCR-05` `/don-hang` | 53.0 / 655.3 / 954.8 | 567.9 / 870.5 | Đạt | **854.3 KB** | **543.1 KB** | 9.0 KB (3 req) | **VƯỢT (cold & warm)** |
| `SCR-07` `/don-hang/10` | 60.3 / 647.6 / 948.1 | 559.9 / 861.8 | Đạt | **886.0 KB** | **574.8 KB** | 5.0 KB (3 req) | **VƯỢT (cold & warm)** |
| `SCR-08` `/giao-hang` | 43.2 / 632.5 / 933.9 | 559.2 / 861.0 | Đạt | **847.1 KB** | **535.9 KB** | 2.7 KB (3 req) | **VƯỢT (cold & warm)** |
| `SCR-09` `/bao-cao` | 49.5 / 645.2 / 946.6 | 552.3 / 853.5 | Đạt | **845.4 KB** | **534.2 KB** | 1.4 KB (2 req) | **VƯỢT (cold & warm)** |

#### Đợt 2 — Dữ liệu giả lập ẩn danh (~1.012 đơn)

| Màn hình | Cold: DCL / `networkidle` / settled (ms) | Warm: `networkidle` / settled (ms) | Cold tổng dung lượng | Warm tổng dung lượng | API JSON (cold) |
|---|---:|---:|---:|---:|---:|
| `SCR-02` `/san-pham` | 41.3 / 609.2 / 911.9 | 558.2 / 862.4 | **846.8 KB** | **535.6 KB** | 2.8 KB |
| `SCR-03` `/me-nau` | 44.7 / 614.3 / 917.5 | 551.5 / 854.2 | **857.5 KB** | **546.3 KB** | 13.5 KB |
| `SCR-04` `/ton-kho` | 47.8 / 610.4 / 912.1 | 560.0 / 861.9 | **857.9 KB** | **546.6 KB** | 13.8 KB |
| `SCR-05` `/don-hang` | 43.6 / 635.1 / 937.2 | 578.0 / 880.4 | **863.3 KB** | **552.0 KB** | 17.9 KB |
| `SCR-07` `/don-hang/10` | 68.1 / 634.0 / 935.9 | 563.1 / 864.3 | **886.8 KB** | **575.5 KB** | 5.8 KB |
| `SCR-08` `/giao-hang` | 44.2 / 612.3 / 913.6 | 580.9 / 882.5 | **866.1 KB** | **554.9 KB** | 21.5 KB |
| `SCR-09` `/bao-cao` | 46.7 / 614.8 / 916.2 | 556.1 / 857.2 | **845.5 KB** | **534.2 KB** | 1.4 KB |

**Phân tích nguyên nhân dung lượng > 500KB/màn (từ bản ghi request Playwright):**
- `/logo.jpg` **287,5 KB** — hiển thị ở khung avatar sidebar `h-10 w-10` (`40×40px`, `src/web/app/(admin)/layout.tsx:210-215`), không resize/không dùng `next/image`.
- 2 chunk JS dùng chung: `chunks/18-*.js` **170,0 KB** + `chunks/87c73c54-*.js` **169,0 KB** (~339 KB decoded).
- Sidebar dùng `<Link>` nên Next.js prefetch **5 route RSC** song song mỗi lần mở trang (`/don-hang`, `/ton-kho`, `/me-nau`, `/giao-hang`, `/bao-cao`) ≈ **5,8 KB × 5 = ~29 KB** mỗi màn (cả ở warm load vẫn tải lại 5 prefetch này).
- Google Font `Corinthia` (stylesheet 2,5 KB + 2 file `.woff2` 24,7 KB + 6,6 KB ≈ **33,8 KB**) tải từ `fonts.googleapis.com` / `fonts.gstatic.com`.
- Riêng dữ liệu nghiệp vụ từ API JSON rất nhẹ: **1,4–21,5 KB/màn** — không phải nguyên nhân vượt 500KB.
- Thời gian tải thực tế đều **< 1 giây** (cold settled 912–937 ms; warm settled 854–882 ms), đạt ngưỡng `> 2 giây`. Đáng chú ý `networkidle` bị kéo lên ~550–635ms chủ yếu do chờ 5 request RSC prefetch và font Google; DOM content loaded chỉ 41–68ms (cold) / 15–33ms (warm).

### 2.3. Chi tiết `EXPLAIN (ANALYZE, BUFFERS)` các truy vấn nặng nhất (Đợt 2)

1. **`GET /api/orders` — truy vấn danh sách (`2.322 ms`, `shared hit=4103`):**
   - `Seq Scan on orders o` quét toàn bộ **1.010 dòng** (lọc `created_at` tháng 12) → `Nested Loop Left Join` với `branches` và `users picker` (Rows Removed by Join Filter: 2.058) → `Nested Loop Left Join` với `LATERAL item_agg` chạy **1.010 lần** `Index Scan using idx_order_items_order_id` (`shared hit=4030`) → `Sort top-N (o.created_at DESC, o.id DESC)` → `Limit 20`.
   - **Điểm nóng:** `LATERAL` tính `STRING_AGG` cho toàn bộ 1.010 đơn trước khi `ORDER BY ... LIMIT 20` loại bớt, thay vì phân trang trước rồi mới gom `order_items` cho 20 dòng.
2. **`GET /api/deliveries` — truy vấn danh sách (`0.760 ms`, `shared hit=880`):**
   - `Seq Scan on orders o` (Rows Removed by Filter: 810, còn 202 dòng `READY_FOR_DELIVERY`/`DELIVERING`) → 2 `LEFT JOIN users` → `LATERAL item_agg` chạy **202 lần** → `Sort top-N (o.delivery_scheduled_at, o.id DESC)` → `Limit 20`.
   - Không có index trên `(status, delivery_scheduled_at)` hay `(branch_id, status, delivery_scheduled_at)`; ở chế độ Admin toàn hệ thống cũng không có index dẫn đường theo `created_at`/`status`.
3. **`GET /api/reports/pnl` — CTE P&L (`1.315 ms`, `shared hit=266`):**
   - Nhánh `rev`: `Sort` 402 `order_payments` theo `(branch_id, op.id)` → `GroupAggregate`. Nhánh `cogs`: `Sort` 1.607 `batch_allocations` theo `(branch_id, ba.id)` → `GroupAggregate`.
   - Trên 1.000 đơn đạt ngưỡng 100ms dễ dàng; với 1 triệu dòng như `docs/database/truy-van.md` dự phòng, cần chỉ mục bao phủ (`INCLUDE`) hoặc bảng tổng hợp.
4. **`GET /api/batches` (`0.154 ms`):**
   - `Seq Scan on production_batches pb` (205 dòng, Rows Removed by Filter: 141) + `Hash Join` `branches`, `products`, `Hash Left Join users` → `Sort top-N (pb.cooked_date DESC, pb.id DESC)`.
   - Chưa có index trên `production_batches(cooked_date)` — `idx_production_batches_branch_product_expires` có cột đầu là `branch_id`, nên khi Admin lọc theo khoảng `cooked_date` không kèm `branch_id`, PostgreSQL phải quét toàn bảng.
5. **`GET /api/inventory/batches` (`0.183 ms`):**
   - Cả 3 truy vấn (`summary`, `count`, `list`) đều `Seq Scan on production_batches pb` (205 dòng, Rows Removed by Filter 100–162) + `Hash Join products` vì index `idx_production_batches_branch_product_expires` đứng đầu bằng `branch_id` trong khi mặc định Admin xem toàn bộ chi nhánh (`branch_id` không lọc).
6. **`GET /api/orders/:id` — 8 câu endpoint + 3 câu AuthN = 11 câu/request:**
   - 1. `SELECT o.*, b.code, picker.full_name, shipper.full_name FROM orders ...`
   - 2. `order_items` (theo `order_id`)
   - 3. `order_payments` (theo `order_id`)
   - 4. `customer_loyalty_ledgers` (theo `order_id`, `deleted_at IS NULL`) — **không có index trên `order_id` toàn phần** (chỉ có partial unique cho `event_type = 'EARN'` và `'REDEEM'`)
   - 5. `order_status_histories` + `LEFT JOIN users`
   - 6. `batch_allocations` + `JOIN production_batches` (subquery `order_items` theo `order_id`)
   - 7. `listActiveShippersByBranch` (`users` JOIN `user_branch_roles` JOIN `roles`)
   - 8. `listAvailableFefoBatchesByProducts` (`production_batches` theo `branch_id`, `product_id`, `remaining_quantity > 0`, `expires_at > NOW()`)
   - **Lưu ý:** 2 câu 7 & 8 (`available_shippers` và `fefo_preview`) luôn chạy cho mọi đơn khi người xem là `ADMIN`/`BRANCH_OPS` — **kể cả đơn đã `COMPLETED` / `CANCELLED` / `DELIVERING`**, dù UI `OrderPrepSection.tsx:236` chỉ hiển thị `fefoPreview` khi `status === "PREPARING"` và `shippers` khi `PREPARING`.

---

## 3. Rà soát 3 nguyên nhân chậm hay gặp nhất trong `src/api/`

### 3.1. Gọi cơ sở dữ liệu bên trong vòng lặp (`N+1`) & chuỗi truy vấn lặp

| # | Vị trí | Mô tả hiện trạng | Hệ quả |
|---|---|---|---|
| 1 | `src/api/repositories/order.repository.js:534-563` (`insertOrderItems`) | `for (const line of lines) { await runner.query("INSERT INTO order_items ...") }` — chèn từng dòng một bằng 1 câu `INSERT` riêng. | Với đơn N dòng (điển hình 1–5, tối đa theo payload `items`), tốn N câu round-trip DB thay vì 1 câu `UNNEST` (giống `delivery.repository.js:insertBatchAllocationsMulti`). |
| 2 | `src/api/services/order.service.js:644-685` (`createCounterOrder` — POS gạch) | Vòng lặp lồng nhau: `for (const item of insertedItems)` → `lockFefoBatchesForUpdate` (1 SQL), bên trong `for (const batch of batches)` → `deductBatchQuantity` (1 UPDATE) + `insertBatchAllocation` (1 INSERT). | Mỗi dòng hàng tốn 1 `SELECT FOR UPDATE` + 2 SQL/lô xuất. Đơn 3 dòng trải 2 lô = 3 + 12 = **15 SQL** chỉ riêng khâu xuất kho. `delivery.repository.js` đã có `lockFefoBatchesByProductsForUpdate` + `deductBatchQuantities` + `insertBatchAllocationsMulti` bằng `UNNEST` nhưng POS chưa dùng. |
| 3 | `src/api/services/order.service.js:1053-1071` (`cancelOrder`) | `for (const alloc of outbounds)` → `restockBatchQuantity` (UPDATE từng dòng) + `insertBatchAllocation` (INSERT từng dòng). | Đơn xuất qua M lô tốn 2M câu SQL trong transaction thay vì 2 câu `UNNEST` (`incrementBatchQuantities` + `insertBatchAllocationsMulti` đã có sẵn trong `delivery.repository.js`). |
| 4 | `src/api/services/auth.service.js:318-362` (`authenticateAccessToken`) | Trên **MỌI request** đã đăng nhập, middleware AuthN chạy tuần tự 3 câu SQL: `findSessionById` (`user_sessions`), `findUserById` (`users`), `findActiveAssignmentsByUserId` (`user_branch_roles` + `roles` + `branches`). | 3 câu/request × mọi endpoint. Đây là lý do `GET /api/orders/:id` chạm 11 câu/request (vượt ngưỡng > 10). Có thể gộp thành 1 câu `JOIN` duy nhất trong 1 round-trip. |
| 5 | `src/web/app/(admin)/layout.tsx:84` + từng trang `orders/page.tsx:82`, `giao-hang/page.tsx:52`, `san-pham/page.tsx:60` | Mỗi lần mở màn hình gọi `GET /api/auth/me` **2 lần** (một ở `AdminLayout`, một ở trang con), mỗi lần `/api/auth/me` chạy 4 câu SQL (`findUserById`, `findActiveAssignmentsByUserId`, `resolveUserBranches` → `listBranches` nếu GLOBAL). | Thêm ~8 SQL phụ mỗi lần chuyển màn (phía browser thấy 2 request `/api/auth/me` mỗi màn — xác nhận từ Playwright). |

### 3.2. Truy vấn lọc hoặc sắp xếp theo cột chưa có `index`

Đối chiếu toàn bộ 32 index trong `src/api/db/migrations/001` + `002` với các truy vấn thực tế:

| # | Truy vấn / Endpoint | Cột lọc / sắp xếp | Index hiện có | Vấn đề |
|---|---|---|---|---|
| 1 | `GET /api/batches` (`batch.repository.js:74-160`) | `WHERE pb.deleted_at IS NULL AND pb.cooked_date >= $1 AND pb.cooked_date <= $2 ORDER BY pb.cooked_date DESC, pb.id DESC` | Không có index trên `cooked_date` (chỉ có `uq_production_batches_batch_code_active` và `idx_production_batches_branch_product_expires(branch_id, product_id, expires_at)`). | `Seq Scan` toàn bộ `production_batches` + `Sort top-N`. Cũng ảnh hưởng `report.repository.js:countUncostedBatches` lọc theo `cooked_date`. |
| 2 | `GET /api/orders` chế độ Admin toàn hệ thống (`order.repository.js:88-192`) | `WHERE o.deleted_at IS NULL AND o.created_at >= $1::date AND o.created_at < ($2::date + INTERVAL '1 day') ORDER BY o.created_at DESC, o.id DESC` (không lọc `branch_id`/`status`) | `idx_orders_branch_status_created(branch_id, status, created_at DESC)` có `branch_id` đứng đầu; `idx_orders_shipper_status` có `assigned_shipper_user_id` đứng đầu. | Không index nào phủ `created_at` khi `branch_id`/`status` rỗng → `Seq Scan on orders` + `Sort top-N` trên toàn bộ bảng (Đợt 2: 1.012 dòng). |
| 3 | `GET /api/deliveries` (`delivery.repository.js:34-101, 141-215`) | `ORDER BY o.delivery_scheduled_at ASC, o.id DESC` mặc định; lọc `status = ANY(...)` + `created_at` khoảng ngày (không `branch_id`). | Không có index trên `orders(delivery_scheduled_at)`; `idx_orders_branch_status_created` không phủ `created_at` toàn hệ thống. | `Seq Scan` 1.012 dòng (loại 810) + `Sort top-N` theo `delivery_scheduled_at`. |
| 4 | `GET /api/orders?q=...`, `GET /api/deliveries?q=...` (`order.repository.js:138-143`, `delivery.repository.js:88-93`) | `o.order_code ILIKE '%...%' OR o.customer_name_snapshot ILIKE '%...%' OR COALESCE(o.customer_phone_snapshot,'') ILIKE '%...%'` | Không có index `pg_trgm`/GIN trên `orders`. (`pg_trgm` mới bật cho `customers`). | `Seq Scan` toàn bộ `orders` mỗi lần gõ tìm kiếm. Ở 1.012 dòng đã tốn 3.776 ms (trong `EXPLAIN` thô, có `LATERAL`). |
| 5 | `GET /api/batches?q=...`, `GET /api/inventory/batches?q=...` | `pb.batch_code ILIKE '%...%'` | Chỉ có `uq_production_batches_batch_code_active` (B-tree trên `batch_code` không hỗ trợ `%...%` hoặc `ILIKE`). | `Seq Scan` `production_batches`. |
| 6 | `GET /api/orders/:id` câu #4 (`order.repository.js:274-280`) + `cancelOrder` (`listLoyaltyLedgersByOrderId`) | `WHERE deleted_at IS NULL AND order_id = $1` trên `customer_loyalty_ledgers` | Chỉ có `uq_customer_loyalty_ledgers_order_earn (order_id) WHERE event_type = 'EARN'` và `..._redeem (order_id) WHERE event_type = 'REDEEM'`, cùng `idx_customer_loyalty_ledgers_customer_created(customer_id, created_at)`. | Khi đơn có nhiều bút toán `EARN_REVERT` / `REDEEM_REVERT` hoặc có `order_id` khác `EARN`/`REDEEM`, planner không có index tổng quát trên `order_id` → quét bảng. |
| 7 | `generateOrderCode` (`order.repository.js:437-440`) & `generateBatchCode` (`batch.repository.js:208-213`) | `WHERE order_code LIKE 'ORD-SG-YYYYMMDD-%'` / `WHERE batch_code LIKE 'SG-YYYYMMDD-%'` | `uq_orders_order_code_active` và `uq_production_batches_batch_code_active` là partial unique B-tree không có `text_pattern_ops` và dùng cột `TEXT` (locale-dependent). | PostgreSQL không dùng được index B-tree mặc định cho `LIKE 'prefix%'` khi DB locale không phải `C` → `Seq Scan` mỗi lần sinh mã đơn/lô mới. |
| 8 | `GET /api/inventory/batches` (`inventory.repository.js:119-133, 215-242`) | `WHERE pb.deleted_at IS NULL AND pb.expires_at >= $1 AND pb.expires_at < $2` không lọc `branch_id`/`product_id` (mặc định Admin). | `idx_production_batches_branch_product_expires(branch_id, product_id, expires_at)` có `branch_id` đứng đầu → không dùng được khi thiếu `branch_id`. | `Seq Scan` toàn bộ `production_batches` cho cả `summary`, `count`, `list`. |

### 3.3. Endpoint trả về nhiều dữ liệu hơn mức màn hình cần (Over-fetching)

| # | Endpoint | Trường dư / hành vi dư | Màn hình thực tế cần | Ghi chú |
|---|---|---|---|---|
| 1 | `GET /api/orders/:id` (`order.repository.js:224-233` + `order.service.js:331-349`) | (a) Dùng `SELECT o.*` → lộ `deleted_at` ra JSON API; (b) Luôn chạy thêm 2 truy vấn `available_shippers` (câu #7) và `fefo_preview` (câu #8) cho mọi đơn khi người xem là `ADMIN`/`BRANCH_OPS`, **kể cả khi đơn đã `COMPLETED` / `CANCELLED` / `DELIVERING`** — dù `OrderPrepSection.tsx:236` chỉ render `fefo_preview` khi `status === "PREPARING"`. | `OrderInfoSection`, `OrderPrepSection`, `OrderAllocationHistory` | Bỏ 2 câu SQL #7/#8 khi đơn không ở `PREPARING` + thay `o.*` bằng danh sách cột tường minh → giảm từ **11 câu → 9 câu** (hoặc 7 nếu gộp AuthN) và loại `deleted_at` khỏi payload. |
| 2 | `GET /api/batches` (`batch.repository.js:129-148`) | Trả `branch_id`, `product_id`, `shelf_life_days`, `created_by_user_id`, `created_by_name`, `created_at`, `updated_at` (7 trường). | `BatchHistoryTable.tsx` chỉ dùng: `id`, `batch_code`, `branch_name`/`branch_code`, `product_name`, `cooked_date`, `expires_at`, `initial_quantity`, `remaining_quantity`, `ingredient_cost_vnd`, `unit_actual_cost_vnd`, `funding_source`, `purchase_note`. | Không dùng `created_by_name`/`created_by_user_id` → có thể bỏ luôn `LEFT JOIN users u` (giảm 1 join mỗi truy vấn). |
| 3 | `GET /api/inventory/batches` (`inventory.repository.js:216-234`) | Trả `branch_id`, `product_id`, `shelf_life_days`, `expiring_soon_days`, `ingredient_cost_vnd`, `funding_source`, `purchase_note`, `created_at`, `updated_at`. | `InventoryBatchTable.tsx` chỉ dùng: `id`, `batch_code`, `branch_name`/`branch_code`, `product_name`, `cooked_date`, `expires_at`, `days_remaining`, `expiry_status`, `initial_quantity`, `remaining_quantity`, `unit_actual_cost_vnd` (khi có quyền). | `ingredient_cost_vnd`, `funding_source`, `purchase_note` không hiển thị trên bảng tồn kho FEFO (chỉ có trên bảng mẻ nấu). |
| 4 | `GET /api/orders` (`order.repository.js:163-172`) | Trả `customer_id`, `delivery_address_snapshot`, `delivery_scheduled_at`, `subtotal_vnd`, `shipping_fee_customer_vnd`, `note`, `assigned_picker_user_id`, `assigned_shipper_user_id`, `updated_at` (9 trường). | `orders/page.tsx` dùng: `id`, `order_code`, `created_at`, `customer_name_snapshot`, `customer_phone_snapshot`, `is_first_order_freeship`, `branch_code`, `delivery_method`, `items_summary`, `total_quantity`, `total_payable_vnd`, `payment_status`, `picker_name`, `status`. | `updated_at` không dùng; các trường còn lại thuộc `OrderSummary` interface dùng chung với màn khác/API public nên cần cân nhắc tương thích `docs/api.md` trước khi cắt. |
| 5 | `GET /api/deliveries` (`delivery.repository.js:184-192` + `delivery.service.js:219-221`) | Service gắn thêm **3 alias trùng lặp** vào mỗi thẻ: `customer_name` (= `customer_name_snapshot`), `delivery_address` (= `delivery_address_snapshot`), `total_amount_vnd` (= `total_payable_vnd`). UI `DeliveryCard.tsx:71-73` đọc fallback `card.customer_name ?? card.customer_name_snapshot`. | `DeliveryCard.tsx` | 3 trường trùng lặp ~60–90 byte/thẻ × 20 thẻ ≈ 1,5–2 KB/lần tải; còn `note`, `created_at`, `updated_at`, `assigned_picker_user_id` không hiển thị trên thẻ. |
| 6 | `GET /api/products` (`product.repository.js:112-114, 126-127`) | Trả `created_at`, `updated_at` trên từng sản phẩm và `created_at`, `updated_at` trên từng combo. | `ProductTable.tsx` / `ComboTable.tsx` không hiển thị thời gian tạo/cập nhật. | Dư ~80 byte/sản phẩm & combo. |
| 7 | Toàn bộ Web shell (`src/web/app/(admin)/layout.tsx:210-215` + `src/web/app/layout.tsx:15-22`) | Ảnh `/logo.jpg` nặng **287,5 KB** (ảnh gốc độ phân giải lớn) hiển thị ở khung `h-10 w-10` (`40×40px`); Google Font `Corinthia` tải 2 file `.woff2` (~31 KB) từ bên thứ ba; `<Link>` sidebar prefetch 5 route RSC (~29 KB) mỗi lần mở màn. | Avatar 40×40px + tiêu đề chữ | `/logo.jpg` chiếm ~34% tổng dung lượng cold và ~54% warm; resize xuống 80×80px WebP/PNG hoặc `next/image` sẽ cắt ~270 KB/màn ngay lập tức. |

---

## 4. Bảng tổng hợp các điểm chậm & phương án xử lý

| Mô tả | Ước lượng mức ảnh hưởng | Cách sửa | Rủi ro khi sửa |
|---|---|---|---|
| **A1. `GET /api/orders/:id` chạy 11 câu SQL/request** (vượt ngưỡng > 10 câu): 3 câu AuthN + 8 câu endpoint; luôn gọi `available_shippers` và `fefo_preview` kể cả đơn đã đóng (`COMPLETED`/`CANCELLED`/`DELIVERING`), và dùng `SELECT o.*` trả cả `deleted_at`. | Cao (vượt ngưỡng cứng `> 10 câu`). Mỗi lần mở chi tiết đơn tốn 2 round-trip DB thừa (~0,1–0,3ms thô nhưng tăng latency trên mạng VPS xa + ~1–2 KB payload thừa). | (1) Chỉ chạy `available_shippers` & `fefo_preview` khi `detail.status === "PREPARING"` (khớp UI `OrderPrepSection.tsx:236`); (2) thay `SELECT o.*` bằng danh sách cột tường minh (bỏ `deleted_at`); (3) gộp 3 câu AuthN (`user_sessions` + `users` + `user_branch_roles`) thành 1 câu `JOIN` duy nhất. | Thấp–Trung bình: cần kiểm tra test tích hợp `tests/integration/` có assert `available_shippers`/`fefo_preview` trên đơn `COMPLETED` hay không; gộp câu AuthN cần giữ nguyên ngữ nghĩa thu hồi phiên tức thì (`revoked_at`, `is_active`). |
| **A2. `authenticateAccessToken` chạy 3 câu SQL tuần tự trên mọi request** (`auth.service.js:333-350`) + Web gọi `GET /api/auth/me` 2 lần mỗi lần mở màn (`AdminLayout` + page con). | Trung bình–Cao: nhân 3 câu SQL cho 100% traffic API đã đăng nhập; `/api/auth/me` tốn thêm 4 SQL × 2 lần/màn. | (1) Gộp `findSessionById` + `findUserById` + `findActiveAssignmentsByUserId` thành 1 truy vấn `JOIN` duy nhất trong repository; (2) bỏ gọi trùng `getMe()` ở các trang con (truyền `me` từ `AdminLayout` qua context hoặc cache client-side trong session). | Trung bình: gộp query cần xử lý đúng trường hợp user có nhiều assignment (tránh nhân dòng session/user khi JOIN `user_branch_roles` — dùng `json_agg` hoặc 2 query song song `Promise.all`); cache `me` trên client phải xóa khi logout/refresh. |
| **A3. `N+1` khi ghi đơn & xuất kho**: `insertOrderItems` chèn từng dòng trong `for` (`order.repository.js:538-560`); `createCounterOrder` (POS) lặp `for item → for batch → deduct + insert allocation` (`order.service.js:644-685`); `cancelOrder` lặp `for alloc → restock + insert allocation` (`order.service.js:1053-1071`). | Trung bình: với đơn 3 dòng × 2 lô, POS tốn thêm ~15–20 round-trip SQL trong transaction (tăng độ giữ lock trên `production_batches` và nguy cơ timeout khi nhiều đơn đồng thời). | (1) `insertOrderItems` đổi sang 1 câu `INSERT ... SELECT ... FROM UNNEST(...)` (giữ `RETURNING *`); (2) POS dùng lại các hàm `UNNEST` đã có ở `delivery.repository.js` (`lockFefoBatchesByProductsForUpdate`, `deductBatchQuantities`, `insertBatchAllocationsMulti`); (3) `cancelOrder` dùng `incrementBatchQuantities` + `insertBatchAllocationsMulti`. | Trung bình: phải giữ đúng thứ tự FEFO (`product_id ASC, expires_at ASC, id ASC`), xử lý `BIZ-004`/`BIZ-005` khi thiếu tồn/không trừ được lô, và giữ khóa `FOR UPDATE` trong cùng transaction để không đổi hành vi chống xuất âm. |
| **B1. Thiếu index cho `GET /api/batches` & `countUncostedBatches` trên `production_batches(cooked_date)`** — hiện `Seq Scan` toàn bảng + `Sort top-N`. | Trung bình: ở 205 lô mới ~0,15 ms; tăng tuyến tính theo số lô (dự kiến 15–30 lô/tháng → ~500–1.000 lô/3 năm sẽ ~1–5 ms; phức tạp hơn nếu lọc `q`). | Tạo migration mới (theo quy ước không sửa migration cũ) thêm partial index `idx_production_batches_cooked_date ON production_batches (cooked_date DESC, id DESC) WHERE deleted_at IS NULL`. | Thấp: chỉ thêm index đọc, không đổi schema/logic; ảnh hưởng nhẹ tốc độ ghi `production_batches` (rất thấp vì 15–30 mẻ/tháng). |
| **B2. Thiếu index cho `GET /api/orders` (Admin toàn hệ thống) & `GET /api/deliveries`**: không có index trên `orders(created_at)` toàn cục và `orders(delivery_scheduled_at)`, kèm `LATERAL` tính `items_summary` cho **tất cả** đơn khớp lọc trước khi `LIMIT 20`. | Trung bình–Cao: ở 1.012 đơn `EXPLAIN` đã 2.322 ms (`shared hit=4103`) cho `/api/orders` và 0,760 ms (`shared hit=880`) cho `/api/deliveries`. Với 500 đơn/ngày (~15.000 đơn/tháng) sẽ vượt 100 ms. | (1) Thêm index `idx_orders_created_active ON orders (created_at DESC, id DESC) WHERE deleted_at IS NULL` và `idx_orders_delivery_scheduled ON orders (delivery_scheduled_at ASC, id DESC) WHERE deleted_at IS NULL AND status IN ('READY_FOR_DELIVERY','DELIVERING')`; (2) tách `LATERAL item_agg` ra sau khi `LIMIT/OFFSET` (ví dụ subquery/CTE lấy 20 `order_id` trước rồi mới `JOIN` gom `order_items` cho đúng 20 dòng thay vì 1.010 dòng). | Trung bình: tách `LATERAL` cần giữ nguyên chữ ký response `items_summary`/`total_quantity` và các bộ lọc/sắp xếp (`sortBy`); thêm index cần migration mới và kiểm tra lại `EXPLAIN` không làm chậm kế hoạch hiện tại của các role có lọc `branch_id`/`status`. |
| **B3. Thiếu index cho tìm kiếm `q ILIKE '%...%'` trên `orders` và `production_batches`**, và `LIKE 'prefix%'` cho `generateOrderCode`/`generateBatchCode`. | Trung bình–Cao khi dữ liệu tăng: `orders?q=0980000` đã 3,776 ms ở 1.012 đơn (tăng tuyến tính N); sinh mã đơn/lô `LIKE 'prefix%'` `Seq Scan` mỗi lần tạo mới. | (1) Bật `pg_trgm` (đã dùng cho `customers`) + tạo GIN index `gin_trgm_ops` trên `orders(order_code)`, `orders(customer_name_snapshot)`, `orders(customer_phone_snapshot)` và `production_batches(batch_code)` (partial `WHERE deleted_at IS NULL`); (2) tạo index `text_pattern_ops` (hoặc dùng `COLLATE "C"`) cho `orders(order_code)` và `production_batches(batch_code)` để `LIKE 'prefix%'` dùng index. | Trung bình: GIN index tăng dung lượng đĩa & thời gian ghi `orders` (mỗi đơn thêm 1 cập nhật GIN); cần kiểm tra tham số `q` ngắn (1–2 ký tự) vì trigram cần ≥ 3 ký tự để dùng index; migration phải tạo index mới không đụng ràng buộc `uq_` hiện có. |
| **B4. Thiếu index tổng quát `customer_loyalty_ledgers(order_id)` và index `expires_at` không kèm `branch_id` cho `GET /api/inventory/batches` (Admin).** | Thấp–Trung bình hiện tại (203–205 lô, 403 ledger): 0,18 ms; tăng theo lượng sổ cái tích điểm và lô. | (1) Thêm partial index `idx_customer_loyalty_ledgers_order_id ON customer_loyalty_ledgers (order_id) WHERE deleted_at IS NULL`; (2) thêm partial index `idx_production_batches_expires_active ON production_batches (expires_at ASC, id ASC) WHERE deleted_at IS NULL` để `summary`/`count`/`list` không lọc `branch_id` dùng được index. | Thấp: chỉ thêm index đọc; cần migration mới + `EXPLAIN` lại. |
| **C1. Over-fetching Web shell — `/logo.jpg` nặng 287,5 KB cho khung 40×40px** (cộng 339 KB JS shared + ~29 KB prefetch RSC + 34 KB Google Font) đẩy **mọi màn hình lên 845–886 KB (cold) / 534–575 KB (warm)**, vượt ngưỡng `> 500 KB/màn`. | Cao (vượt ngưỡng cứng `> 500 KB/màn` trên cả 7 màn): ảnh logo chiếm ~34% cold / ~54% warm; trên mạng 4G yếu làm tăng đáng kể thời gian tải. | (1) Resize `/logo.jpg` xuống 80×80px (WebP/PNG nén còn ~3–6 KB, tiết kiệm ~280 KB/màn) hoặc dùng `next/image` với `width={40} height={40}`; (2) chuyển `<Link>` sidebar sang `prefetch={false}` hoặc chỉ prefetch khi hover để bớt ~29 KB và 5 request RSC mỗi màn; (3) cân nhắc `next/font` self-host cho `Corinthia` hoặc bỏ font script ngoài (tiết kiệm ~34 KB và tránh phụ thuộc mạng ngoài). | Thấp: thay ảnh/tối ưu ảnh chỉ ảnh hưởng hiển thị thị giác (cần kiểm tra độ sắc nét ở 40×40px); `prefetch={false}` làm chuyển trang lần đầu chậm hơn ~50–100ms nhưng giảm tải lúc mở màn. |
| **C2. Over-fetching API nhỏ lẻ trên các danh sách** — `GET /api/batches` trả `created_by_name`/`created_by_user_id`/`shelf_life_days`/`created_at`/`updated_at` (còn `LEFT JOIN users` thừa); `GET /api/inventory/batches` trả `ingredient_cost_vnd`/`funding_source`/`purchase_note`; `GET /api/deliveries` gắn thêm 3 alias trùng (`customer_name`, `delivery_address`, `total_amount_vnd`); `GET /api/products` trả `created_at`/`updated_at`. | Thấp: ở 20 dòng tiết kiệm ~2–5 KB/response; giảm 1 `LEFT JOIN` ở `/api/batches`. | Cắt các cột UI không dùng (đối chiếu từng cột ở Mục 3.3) hoặc thêm tham số `fields=` rút gọn nếu vẫn cần giữ tương thích `docs/api.md`; bỏ 3 alias trùng ở `delivery.service.js:219-221` sau khi rà `DeliveryCard.tsx` dùng `*_snapshot`/`total_payable_vnd`. | Thấp–Trung bình: phải cập nhật interface TypeScript `src/web/api/*.ts`, các test tích hợp/E2E đang assert field cũ, và `docs/api.md`/`openapi.js` nếu đổi chữ ký trả về. |

---

## 5. Kết quả sau khi sửa C1 & A1 (Trước / Sau)

> **Thay đổi đã áp dụng (2026-12-20):**
> - **C1:** `src/web/public/logo.jpg` resize `1024×1024` → `128×128` (`sips -Z 128 -s formatOptions 80`, 281 KB → **8,4 KB**); thêm `prefetch={false}` cho `<Link>` logo và toàn bộ `<Link>` menu sidebar trong `src/web/app/(admin)/layout.tsx`.
> - **A1:** `SELECT o.*` → danh sách 25 cột tường minh trong `findOrderDetailById` (`order.repository.js`), bỏ `deleted_at` khỏi JSON; `getOrderDetail` (`order.service.js`) chỉ truy vấn `available_shippers` + `fefo_preview` khi `status === "PREPARING"`, các trạng thái khác trả `[]` / `null`; nới type `fefo_preview?: OrderFefoPreview | null` trong `src/web/api/orders.ts`.

### 5.1. C1 — Dung lượng tải màn hình (đo lại trên cùng môi trường, cùng tài khoản `ADMIN`, dữ liệu seed)

| Màn hình | Cold trước | Cold sau | Chênh lệch | Warm trước | Warm sau | Chênh lệch | Ngưỡng `< 500 KB` |
|---|---:|---:|---:|---:|---:|---:|---|
| `SCR-02` `/san-pham` | 846,8 KB | **458,8 KB** | −388,0 KB (−45,8 %) | 535,6 KB | **420,0 KB** | −115,6 KB | **ĐẠT** |
| `SCR-03` `/me-nau` | 848,5 KB | **486,1 KB** | −362,4 KB (−42,7 %) | 537,3 KB | **447,3 KB** | −90,0 KB | **ĐẠT** |
| `SCR-04` `/ton-kho` | 848,1 KB | **485,7 KB** | −362,4 KB (−42,7 %) | 536,8 KB | **446,8 KB** | −90,0 KB | **ĐẠT** |
| `SCR-05` `/don-hang` | 854,3 KB | **458,9 KB** | −395,4 KB (−46,3 %) | 543,1 KB | **420,1 KB** | −123,0 KB | **ĐẠT** |
| `SCR-07` `/don-hang/10` | 886,0 KB | **472,4 KB** | −413,6 KB (−46,7 %) | 574,8 KB | **433,5 KB** | −141,3 KB | **ĐẠT** |
| `SCR-08` `/giao-hang` | 847,1 KB | **461,6 KB** | −385,5 KB (−45,5 %) | 535,9 KB | **422,7 KB** | −113,2 KB | **ĐẠT** |
| `SCR-09` `/bao-cao` | 845,4 KB | **449,8 KB** | −395,6 KB (−46,8 %) | 534,2 KB | **411,0 KB** | −123,2 KB | **ĐẠT** |

- **Kết luận C1:** cả 7/7 màn hình đã **dưới 500 KB** ở cả cold (449,8–486,1 KB) và warm (411,0–447,3 KB) → **đạt ngưỡng** `> 500 KB/màn`. Giảm trung bình ~−386 KB/màn (cold, −45 %) và ~−114 KB/màn (warm, −21 %).
- **Tác động thời gian tải (không đổi đáng kể, vẫn đạt `< 2 giây`):** `networkidle` cold 608–639 ms (trước 632–658 ms), settled cold 909,6–940,6 ms (trước 933,9–959,9 ms); warm settled 843,5–865,5 ms (trước 848,4–870,5 ms). Màn nhẹ nhất `SCR-09` `/bao-cao`: cold 946,6 ms → 925,6 ms, warm 853,5 ms → 843,5 ms.
- **Nguồn giảm chính:** `/logo.jpg` 281 KB → 8,4 KB (tiết kiệm ~272,6 KB/mỗi lượt tải ảnh) + bỏ 5 prefetch RSC sidebar (~29 KB + 5 request/màn); phần JS dùng chung (339 KB) và Google Font (~34 KB) giữ nguyên nên vẫn còn ~450–490 KB.

### 5.2. A1 — `GET /api/orders/:id` (đo trên cùng container PostgreSQL 16 tạm, dữ liệu seed, đơn `ORD-SG-20261218-006` = `id 10`, trạng thái `COMPLETED`)

| Chỉ số | Trước khi sửa | Sau khi sửa | Chênh lệch | Ngưỡng |
|---|---:|---:|---|---|
| **Tổng số câu SQL / request** | **11** (3 AuthN + 8 endpoint) | **9** (3 AuthN + **6** endpoint) | **−2 câu** (`available_shippers` + `fefo_preview` không còn chạy) | **ĐẠT** `≤ 10` |
| p50 (ms) | 2,93 | 2,60 | −0,33 ms | Đạt `< 500ms` |
| p95 (ms) | 3,17 | 3,28 | +0,11 ms (nhiễu đo, cùng bậc) | Đạt `< 500ms` |
| Payload JSON | 4.370 B | **3.537 B** | **−833 B (−19,1 %)** | Đạt `< 500 KB` |
| Trường `deleted_at` trong JSON | **có** | **không còn** | — | Đạt |
| `available_shippers` / `fefo_preview` (đơn `COMPLETED`) | chạy 2 câu SQL, trả dữ liệu không dùng | `[]` / `null`, **0 câu SQL** | −2 câu | Đạt |
| Số khoá JSON của đơn | 36 | 35 | −1 | — |

- **Hành vi theo trạng thái (giữ nguyên nghiệp vụ):** khi đơn ở `PREPARING`, `ADMIN`/`BRANCH_OPS` vẫn nhận đủ `available_shippers` + `fefo_preview` (test `tests/integration/deliveries.test.js:518` xanh). Khi đơn không `PREPARING`, hai trường trả `[]` / `null` — UI `OrderPrepSection.tsx` chỉ render hai khối này khi `status === "PREPARING"` nên không đổi giao diện.
- **Phân quyền không đổi:** `SALE_CSKH` / `ACCOUNTANT` / `SHIPPER` vẫn **không** nhận 2 trường này (giữ `undefined`), đúng như test tích hợp hiện có.

### 5.3. Bằng chứng kiểm thử sau khi sửa

| Lệnh | Kết quả |
|---|---|
| `npm run lint` | thoát `0`, không cảnh báo |
| `npm run typecheck` | thoát `0` (`tsc --noEmit`) |
| `npm test` | `Test Files 25 passed (25)` · `Tests 261 passed (261)` · `Duration 1.55s` |
| `npm run test:e2e` | xem Mục 5.4 |

### 5.4. Kết quả E2E

Lệnh: `npm run test:e2e` → **29 passed · 2 failed · 4 did not run · 2.5m**.

2 test đỏ (cùng một triệu chứng, **không liên quan C1/A1**):
- `tests/e2e/mvp-full-sales-cycle.spec.js:419` — `delivery-card-ORD-SG-20261219-001` không hiện trên tab "Đã hoàn tất hôm nay".
- `tests/e2e/uc16-payments-flow.spec.js:147` — `delivery-card-ORD-SG-20261218-004` không hiện trên tab "Đã hoàn tất hôm nay".

**Nguyên nhân (lỗi tiềm ẩn sẵn có, chỉ lộ trong khung 00:00–07:00 giờ VN):**
- Tab "Đã hoàn tất hôm nay" (`src/web/hooks/use-deliveries.ts:81-82`) gửi `from = to = today` dạng `YYYY-MM-DD` theo giờ Việt Nam (ví dụ `2026-12-20`).
- Backend lọc `o.created_at >= $::date AND o.created_at < ($::date + INTERVAL '1 day')` tại `src/api/repositories/delivery.repository.js:96-98`; khi ép `::date` trên cột `timestamptz`, PostgreSQL chuyển theo **múi giờ của phiên** — container `postgres:16-alpine` dùng **UTC** (chỉ `api`/`web` có `TZ=Asia/Ho_Chi_Minh`).
- Lúc chạy test là **00:46 ngày 20/12 giờ VN = 17:46 ngày 19/12 UTC**; đơn vừa thu tiền mang `created_at ≈ 2026-12-19T17:46Z` nên rơi **ngoài** khoảng `[2026-12-20 00:00 UTC, 21/12 00:00 UTC)` → bị loại khỏi tab "hôm nay".
- Ngoài khung 00:00–07:00 giờ VN (khi ngày UTC trùng ngày VN) hoặc khi container PostgreSQL đặt `TZ=Asia/Ho_Chi_Minh`, hiện tượng không xảy ra. Xác nhận bổ sung: hai test này chưa từng đỏ ở các lần chạy trước trong ngày 19–20/12 (kể cả lần chốt Cổng 4 với `7 passed (17.5s)` lúc 23:36–00:05).
- **Không liên quan C1 hay A1:** C1 chỉ đổi ảnh tĩnh + `prefetch` phía Web; A1 chỉ đổi danh sách cột và bỏ 2 truy vấn phụ khi đơn không ở `PREPARING`. Cả hai không chạm `created_at`, `::date`, hay bộ lọc ngày của `/api/deliveries`.

---

## 6. Trạng thái & bước tiếp theo

### 6.1. Trạng thái sau 2 chặng sửa C1 & A1 (2026-12-20)

- **Đã sửa & đạt ngưỡng (chờ Chủ dự án duyệt để commit):**
  - **C1 — Dung lượng màn hình `< 500 KB`:** 7/7 màn hình cold 449,8–486,1 KB / warm 411,0–447,3 KB (giảm ~386 KB/màn cold). Thời gian tải vẫn `< 2 giây`.
  - **A1 — `GET /api/orders/:id` `≤ 10` câu SQL:** **11 → 9 câu/request** (3 AuthN + 6 endpoint), payload 4.370 → 3.537 B (−19,1 %), đã bỏ `deleted_at` khỏi JSON và không còn chạy 2 truy vấn `available_shippers`/`fefo_preview` khi đơn không ở `PREPARING`.
- **Kiểm thử:** `npm run lint` 0, `npm run typecheck` 0, `npm test` 261/261 xanh, `npm run test:e2e` 29 passed / 2 failed (lỗi múi giờ khung 00:00–07:00 giờ VN, xem Mục 5.4 — không liên quan C1/A1), 4 did not run.
- **Chưa sửa (còn nợ theo báo cáo):** `A2`, `A3`, `B1`, `B2`, `B3`, `B4`, `C2`.
- **Chưa thêm cache**, không đọc `.env`, không đụng CSDL dev/staging; chỉ dùng container PostgreSQL 16 tạm bị xoá sau khi đo.

### 6.2. Việc cần Chủ dự án quyết định trước khi commit

1. **Duyệt commit 2 chặng C1 & A1** (5 tệp thay đổi: `src/web/public/logo.jpg`, `src/web/app/(admin)/layout.tsx`, `src/api/repositories/order.repository.js`, `src/api/services/order.service.js`, `src/web/api/orders.ts`, cùng `docs/hieu-nang.md`).
2. **Hướng xử lý lỗi múi giờ tab "Đã hoàn tất hôm nay"** (lỗi tiềm ẩn sẵn có, chỉ lộ trong khung 00:00–07:00 giờ VN):
   - **Cách A:** chỉ ghi nhận thành nợ kỹ thuật mới (`TD-017`), không sửa đợt này; chạy lại `npm run test:e2e` ngoài khung giờ đó để xác nhận xanh.
   - **Cách B:** đặt `TZ: Asia/Ho_Chi_Minh` cho container `postgres` trong `tests/e2e/e2e-harness.js` (và/hoặc `docker-compose.staging.yml`) — chỉ sửa môi trường test, không sửa logic nghiệp vụ.
   - **Cách C:** sửa tầng API để lọc ngày theo `Asia/Ho_Chi_Minh` giống `inventory.repository.js` — sửa logic nghiệp vụ thật, cần chạy lại toàn bộ test.
3. **Quyết định có làm tiếp `B1–B4` / `A3`** hay chuyển thẳng sang **Bước 6.B (Bảo mật, Sao lưu & Diễn tập khôi phục)**.

### 6.3. Ngưỡng hiệu năng hiện tại (sau C1 & A1)

| Ngưỡng cảnh báo | Trạng thái |
|---|---|
| p95 `> 500ms` | **Đạt** (cao nhất 9,04 ms ở `orders?q=...`) |
| `> 10` câu SQL/request | **Đạt** sau A1 (`GET /api/orders/:id` = 9 câu; các endpoint còn lại 5–6) |
| `EXPLAIN ANALYZE` `> 100ms` | **Đạt** trên tải 1.000 đơn (cao nhất 3,776 ms), còn rủi ro khi lên 500 đơn/ngày nếu chưa làm `B2`/`B3` |
| Tải màn hình `> 2 giây` | **Đạt** (cold settled ≤ 941 ms, warm ≤ 866 ms) |
| Dung lượng `> 500KB/màn` | **Đạt** sau C1 (cold 449,8–486,1 KB, warm 411,0–447,3 KB) |
