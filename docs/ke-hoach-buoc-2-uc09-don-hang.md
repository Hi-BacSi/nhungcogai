# Kế hoạch Bước 2 — Lát mẫu Use Case lõi `UC-09` (Tạo, cập nhật và hủy đơn hàng)

> **Trạng thái:** Đã trình bày, **chờ duyệt** — chưa sửa tệp mã nguồn nào.
> **Nhánh dự kiến:** `feat/uc09-orders` (tách từ `feat/uc01-auth-rbac` sau khi chốt).
> **Phạm vi:** `UC-09` + `SCR-05` (Danh sách đơn), `SCR-06` (Tạo/Sửa đơn), `SCR-07` (Chi tiết đơn).
> **Ngoài phạm vi:** thanh toán thật qua cổng, in hoá đơn, báo cáo lãi lỗ (thuộc `UC-14`/`UC-16`/`UC-18`).

---

## 1. Giải thích thay đổi ở `docs/usecase/pham-vi.md` và `docs/usecase/use-case.md`

Hai tệp này xuất hiện trong `git status`/`git diff` của nhánh `feat/uc01-auth-rbac` nhưng **không có thay đổi nội dung nghiệp vụ**.

Bằng chứng đã chạy:

```bash
git diff --ignore-all-space docs/usecase/pham-vi.md docs/usecase/use-case.md
# → không có output (rỗng)
```

Kết luận:

- Toàn bộ khác biệt là **căn lại bảng Markdown tự động** (dạng `|---|---|` → `| --- | ------- |`, thêm `|` cuối dòng) do formatter của IDE chạy khi mở tệp.
- Hai tệp **đã ở trạng thái `M` trên `main` trước khi tạo nhánh**, nên không phải sản phẩm của Bước 1 (`auth`).
- Không ảnh hưởng Use Case, phân quyền, API hay kế hoạch nào.

Nếu muốn làm sạch diff (khuyến nghị, để PR Bước 1 chỉ chứa đúng phần `auth`):

```bash
git checkout -- docs/usecase/pham-vi.md docs/usecase/use-case.md
```

> Việc này **xoá thay đổi cục bộ** ở 2 tệp. Vì diff chỉ là khoảng trắng và bản gốc đã nằm trong `main`, khôi phục được bằng `git checkout main -- <tệp>`. Cần bạn xác nhận trước khi tôi chạy.

---

## 2. Kế hoạch chi tiết Bước 2 — Lát mẫu `UC-09`

### 2.1. Cơ sở dữ liệu — migration `up`/`down` + `/soat-schema` + `seed/`

**Tệp mới**

| Tệp | Nội dung |
|---|---|
| `src/api/db/migrations/002_init_orders_and_catalog.up.sql` | 10 bảng còn lại của sơ đồ |
| `src/api/db/migrations/002_init_orders_and_catalog.down.sql` | `DROP` đúng 10 bảng đó, thứ tự ngược khoá ngoại |
| `seed/002_orders_seed.js` | Dữ liệu mẫu tiếng Việt có dấu, idempotent |

**10 bảng của migration 002** (nâng tổng sơ đồ lên 16 bảng):

1. `products` — danh mục sữa chua / topping, `unit_price INTEGER` VND, `is_active`.
2. `product_combos` — combo 5 / 10 / 20 hũ, `bonus_quantity` (hũ tặng).
3. `production_batches` — lô sản xuất, `expires_at` (FEFO), `branch_id`.
4. `customers` — khách hàng, `phone` chuẩn hoá, `loyalty_stamp_count` (0..4), GIN `pg_trgm` cho tìm theo tên/SĐT.
5. `orders` — 18 ràng buộc `ck_orders_*`: khách lẻ tại quầy (không cần `customer_id`), quy tắc trạng thái (`WAITING_PREP` → `WAITING_NEXT_BATCH` → `READY_FOR_DELIVERY` → `COMPLETED`/`CANCELLED`), `shipping_fee >= 0`, `discount_amount >= 0`, tổng tiền khớp công thức.
6. `order_items` — `total_quantity` là cột `GENERATED ALWAYS AS (quantity + bonus_quantity) STORED`; FK `product_combo_id` cho phép `NULL`.
7. `order_status_histories` — vết trạng thái, chỉ `INSERT`.
8. `batch_allocations` — phân bổ lô theo FEFO cho từng `order_item`.
9. `order_payments` — thanh toán (tiền mặt / chuyển khoản / COD), `paid_at`.
10. `customer_loyalty_ledgers` — sổ tích tem, mỗi đơn `COMPLETED` ghi 1 dòng.

**Kiểm chứng bắt buộc (theo thứ tự)**

```bash
# 1) Rà soát schema tĩnh — phải đạt 100%
/soat-schema

# 2) Vòng đời trên DB trống (container dùng một lần, KHÔNG phải DB staging)
docker run -d --name ncg-pg16-verify -p 55432:5432 \
  -e POSTGRES_USER=ncg_verify -e POSTGRES_PASSWORD=*** -e POSTGRES_DB=ncg_verify \
  postgres:16-alpine
node src/api/db/migrate.js up          # → applied=["001_...","002_init_orders_and_catalog"]
node src/api/db/migrate.js down 1      # → reverted=["002_init_orders_and_catalog"]
node src/api/db/migrate.js up          # → applied=["002_init_orders_and_catalog"]
node -e "require('./seed/001_auth_seed.js')…"   # seed auth
node -e "require('./seed/002_orders_seed.js')…" # seed đơn hàng — chạy 2 lần
docker rm -f ncg-pg16-verify
```

Tiêu chí đạt: `down` để lại đúng 12 bảng (16 − 10 + `schema_migrations`), `up` lại đủ 16; chạy seed 2 lần cho **cùng số dòng** (`orders`, `order_items`, `batch_allocations` không nhân đôi).

**Dữ liệu `seed/002_orders_seed.js`** (tiếng Việt có dấu, SĐT bắt đầu `0`, mốc ngày cũ, phủ đủ trạng thái để chạy trọn `UC-09`):

- 1 sản phẩm gốc + 3 combo: 5 hũ / 10 hũ / 20 hũ = 45.000 / 90.000 / 180.000, tặng 0 / 1 / 3.
- 3 lô tại Sài Gòn: 1 lô **đã hết hạn** (12 ngày trước), 2 lô FEFO hợp lệ (10 hũ cận hạn, 50 hũ mới) — để test chọn lô & chặn lô hết hạn.
- 4 khách: `Chị Thảo – 0903111222` (4/5 tem, đơn `COMPLETED` giao xe nội bộ), `Chị Lan – 0901234567` (1/5, chỉ có đơn `CANCELLED`), `Anh Minh – 0908765432` (0/5, chỉ `SELF_PICKUP` đã xong), `Chị Hương – 0909444555` (2/5, có đơn đang mở hôm nay).
- 5 đơn mẫu phủ `WAITING_PREP`, `WAITING_NEXT_BATCH`, `READY_FOR_DELIVERY`, `COMPLETED` (đã `PAID`), `CANCELLED`.
- Idempotent bằng khoá nghiệp vụ tự nhiên (`products.code`, `product_combos.code`, `orders.code`, `customers.phone`) + `ON CONFLICT DO NOTHING`.

### 2.2. Backend — 3 lớp, `transaction`, DTO

**Tiện ích dùng chung**

- `src/api/lib/phone.js` — chuẩn hoá `+84…` → `0…`, che `0912***678`, bỏ dấu tiếng Việt để tìm kiếm.
- `src/api/lib/order-pricing.js` — tính tiền thuần (không I/O): tiền hàng theo combo, phí ship, giảm giá, freeship; dùng lại cho unit test.

**Repository** (`src/api/repositories/`)

| Tệp | Trách nhiệm |
|---|---|
| `customer.repository.js` | tìm/tạo khách theo SĐT đã chuẩn hoá, danh sách có `meta` phân trang |
| `product.repository.js` | đọc sản phẩm + combo đang bán (`/products/options`) |
| `order.repository.js` | `withTransaction(fn)`, CRUD `orders`, `order_items`, `order_status_histories`, `order_payments`; `SELECT … FOR UPDATE` trên `production_batches` khi phân bổ FEFO |

**Service** (`src/api/services/`)

- `customer.service.js` — `listCustomers`, `findOrCreateByPhone` (che SĐT khi người dùng chỉ có quyền 1 chi nhánh).
- `order.service.js` — 7 use case nội bộ, **mọi thao tác ghi nhiều bảng đều bọc trong một `withTransaction`**, hỏng một bước → `ROLLBACK` toàn bộ:
  1. `listOrders(query)`
  2. `getOrderDetail(id)`
  3. `createOrder(dto)` — `orders` + `order_items` + `order_status_histories` + `batch_allocations`
  4. `createCounterSale(dto)` — như trên, khách lẻ tại quầy
  5. `updateOrder(id, dto)` — so trạng thái, cấm sửa khi đã `COMPLETED`/`CANCELLED`
  6. `overrideFreeship(id, dto)` — chỉ `ADMIN`/`ACCOUNTANT`, ghi `audit_logs`
  7. `cancelOrder(id, dto)` — hoàn kho `batch_allocations`, ghi trạng thái + audit

Mã lỗi lấy **nguyên văn** từ `src/api/loi.js` / [bang-ma-loi.md](bang-ma-loi.md): `VAL-001..006`, `AUTH-002`, `BIZ-003`, `BIZ-004`, `BIZ-007`, `BIZ-010`…`BIZ-013`. `service` chỉ ném `AppError`; `loi.js` là nơi duy nhất dịch sang HTTP.

**Route + DTO** (`src/api/routes/`)

| Endpoint | Vai trò | Ghi chú |
|---|---|---|
| `GET /api/orders` | `ADMIN`, `SALE_CSKH`, `BRANCH_OPS`, `ACCOUNTANT` | `meta` phân trang, lọc trạng thái/chi nhánh/ngày |
| `GET /api/orders/:id` | như trên | kiểm phạm vi chi nhánh |
| `POST /api/orders` | `ADMIN`, `SALE_CSKH`, `BRANCH_OPS` | Zod DTO |
| `POST /api/orders/counter-sales` | `ADMIN`, `SALE_CSKH`, `BRANCH_OPS` | **khai báo TRƯỚC `/:id`** để không bị route động nuốt |
| `PATCH /api/orders/:id` | `ADMIN`, `SALE_CSKH`, `BRANCH_OPS` | DTO theo trạng thái |
| `POST /api/orders/:id/freeship-override` | `ADMIN`, `ACCOUNTANT` | ghi `audit_logs` |
| `POST /api/orders/:id/cancel` | `ADMIN`, `BRANCH_OPS` | hoàn kho |
| `GET /api/customers` | `ADMIN`, `SALE_CSKH` | che SĐT nếu thiếu quyền chi nhánh |
| `GET /api/products/options` | mọi vai trò đã đăng nhập | nguồn combo cho form |

- Mỗi route gắn `requireRoles` / `requireAllRoles` **ngay trên khai báo** — đọc mã là thấy quyền.
- `validate(schema)` chạy **trước** khi vào `service`; sai → `400 VAL-001` hoặc `422 VAL-003/004/005` kèm danh sách trường sai.
- Cập nhật `routes/index.js`, `app.js` (DI 3 repository mới), `docs/openapi.js` (tag `Đơn hàng`, `Khách hàng`).

### 2.3. Frontend — component nền + 3 màn hình

**Bổ sung `src/web/components/ui/`** (không tạo trùng, không hardcode màu/khoảng cách — dùng token trong `globals.css`):

- `Badge.tsx` — nhãn trạng thái đơn (màu theo token).
- `MoneyText.tsx` — định dạng `45.000 ₫`.
- `Pagination.tsx` — **chỉ đọc `meta.page / limit / total / total_pages` từ API**, không tự tính.
- `StateView.tsx` — gom 4 trạng thái: đang tải / rỗng / lỗi / có dữ liệu.
- `ConfirmDialog.tsx` — xác nhận huỷ đơn.

**Tầng dữ liệu:** `src/web/api/orders.ts`, `customers.ts`, `products.ts`; hook `use-orders.ts`, `use-order-detail.ts`, `use-order-form.ts` (mỗi hook trả `{ data, meta, isLoading, error, refetch }`).

**Màn hình (100% tiếng Việt, đủ 4 UI states):**

| Màn | Đường dẫn | Thao tác → endpoint |
|---|---|---|
| `SCR-05` Danh sách đơn | `src/web/app/(admin)/don-hang/page.tsx` | tải trang → `GET /api/orders`; đổi trang → `GET /api/orders?page=` (số trang lấy từ `meta`); nút "Tạo đơn" → điều hướng `/don-hang/tao`; bấm 1 dòng → `/don-hang/[id]` |
| `SCR-06` Tạo / Sửa đơn | `.../don-hang/tao/page.tsx`, `.../don-hang/[id]/sua/page.tsx` | chọn combo → `GET /api/products/options`; nhập SĐT → `GET /api/customers?q=`; "Lưu" → `POST /api/orders` hoặc `PATCH /api/orders/:id`; "Bán tại quầy" → `POST /api/orders/counter-sales` |
| `SCR-07` Chi tiết đơn | `.../don-hang/[id]/page.tsx` | `GET /api/orders/:id`; "Xác nhận đã giao" → `PATCH /api/orders/:id`; "Huỷ đơn" → mở `ConfirmDialog` → `POST /api/orders/:id/cancel`; "Miễn phí ship" (chỉ hiện với `ADMIN`/`ACCOUNTANT`) → `POST /api/orders/:id/freeship-override` |

> Ẩn/hiện nút theo vai trò **chỉ để gọn mắt** — lớp bảo mật thật vẫn là `requireRoles` ở backend.

### 2.4. Kiểm thử & Definition of Done

**Unit test** (`tests/unit/`)

- `order-pricing.test.js` — tiền hàng combo, phí ship, giảm giá, freeship, làm tròn VND.
- `order.service.test.js` — luật chuyển trạng thái (cấm nhảy cóc, cấm sửa đơn đã đóng), **ca hỏng giữa transaction → `ROLLBACK` toàn bộ** (giả lập lỗi ở bước ghi `batch_allocations`).

**Integration test** (`tests/integration/orders.test.js`)

- `401` khi thiếu / hết hạn token.
- `403` cho **từng ô "Không"** trong bảng quyền của `UC-09` + kiểm tra có ghi `audit_logs` hành động `AUTH_DENIED`.
- `400`/`422` cho DTO sai: thiếu trường bắt buộc, sai kiểu, sai khoảng giá trị (`VAL-001`, `VAL-002`, `VAL-006`, `VAL-003`…`VAL-005`).
- `409` nghiệp vụ: `BIZ-003`, `BIZ-004`, `BIZ-007`, `BIZ-011`, `BIZ-012`.
- Đổi `id` trên URL sang đơn của chi nhánh khác → `403`.
- Phân trang: `meta.total_pages` khớp số bản ghi seed.
- Che SĐT khi người dùng chỉ có quyền một chi nhánh.

**Bộ kiểm tra phải chạy xanh (kèm output thật)**

```bash
npm run lint
npm run typecheck
npm test          # chạy NGOÀI sandbox (Supertest cần mở socket)
npm run build
```

**Definition of Done**

- [ ] `/soat-schema` đạt 100% sau migration 002.
- [ ] `up → down 1 → up` trên DB trống thành công; seed chạy 2 lần không trùng.
- [ ] 3 lớp tách bạch: `route` chỉ validate DTO + gọi `service`; `service` chỉ ném `AppError`; `repository` chỉ đọc/ghi CSDL; chỉ `loi.js` dịch HTTP.
- [ ] Mọi thao tác ghi nhiều bảng nằm trong `transaction`.
- [ ] 100% chữ trên màn hình là tiếng Việt; phân trang đọc từ `meta`.
- [ ] `lint` / `typecheck` / `test` / `build` xanh; không thêm thư viện test ngoài bộ đã chốt.
- [ ] Nhật ký `docs/nhat-ky/2026-12-18.md` thêm mục "Phiên 3"; báo cáo `docs/ket-qua-buoc-2-uc09-don-hang.md` kèm `git diff --stat`.

---

## 3. Điểm cần bạn duyệt trước khi tôi bắt đầu

1. **Phạm vi `SCR-10` (bán tại quầy / POS):** Backend `POST /api/orders/counter-sales` **nằm trong Bước 2** ở cả hai phương án. Câu hỏi là **có dựng luôn giao diện POS** hay **hoãn sang đợt `UC-14`/`UC-16`**?
   - (a) Chỉ backend + màn tạo đơn có lựa chọn "bán tại quầy" — gọn, đúng phạm vi lát mẫu.
   - (b) Dựng luôn `SCR-10` đầy đủ — tốn thêm thời gian, lấn sang đợt sau.
2. **Hai tệp Markdown bị formatter:** đồng ý chạy `git checkout -- docs/usecase/pham-vi.md docs/usecase/use-case.md` để PR Bước 1 sạch diff, hay giữ nguyên?
3. **Nhánh làm việc:** tạo `feat/uc09-orders` tách từ `feat/uc01-auth-rbac` (giữ lịch sử lát mẫu liền mạch) — xác nhận được không?

Sau khi bạn chốt 3 điểm trên, tôi sẽ thực thi theo đúng thứ tự mục 2.1 → 2.4 và dừng lại báo cáo bằng chứng trước khi sang Bước 3.
