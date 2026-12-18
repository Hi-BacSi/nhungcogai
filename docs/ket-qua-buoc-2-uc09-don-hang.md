# Kết quả & Bằng chứng Bước 2 — Lát mẫu `UC-09` (Đơn hàng)

| | |
|---|---|
| **Ngày báo cáo** | 2026-12-18 |
| **Nhánh Git** | `feat/uc09-orders` (tách từ `feat/uc01-auth-rbac`) |
| **Kế hoạch gốc** | [ke-hoach-buoc-2-uc09-don-hang.md](ke-hoach-buoc-2-uc09-don-hang.md) |
| **Nhật ký phiên** | [2026-12-18.md (Phiên 3)](nhat-ky/2026-12-18.md) |

---

## 1. Tổng hợp thay đổi đã thực hiện

- **Làm sạch nhánh:** khôi phục formatter diff ở `docs/usecase/pham-vi.md` và `docs/usecase/use-case.md`, tạo nhánh `feat/uc09-orders` (không đụng `main`, không `git push`).
- **CSDL, `/soat-schema` & Seed giả lập:**
  - Migration [002_init_orders_and_catalog.up.sql](../src/api/db/migrations/002_init_orders_and_catalog.up.sql) / [002_init_orders_and_catalog.down.sql](../src/api/db/migrations/002_init_orders_and_catalog.down.sql): thêm extension `pg_trgm` và 10 bảng (`products`, `product_combos`, `production_batches`, `customers`, `orders`, `order_items`, `order_status_histories`, `batch_allocations`, `order_payments`, `customer_loyalty_ledgers`) kèm đầy đủ 4 cột audit, ràng buộc `CHECK`, khóa ngoại `ON DELETE RESTRICT`.
  - Seed idempotent [002_orders_seed.js](../seed/002_orders_seed.js): 1 sản phẩm đang bán, 3 combo (5/10/20), 3 lô (`SG-20261206-01` hết hạn, `SG-20261210-01` sắp hết hạn, `SG-20261217-01` mới), 4 khách tiếng Việt có dấu với SĐT bắt đầu `0`, và 6 đơn mẫu (bao gồm đơn ngày cũ `ORD-SG-20251115-001` và đơn tháng trước `ORD-SG-20261110-001`).
- **Backend API (`src/api`) — ranh giới 3 lớp:**
  - Thư viện thuần: [phone.js](../src/api/lib/phone.js) (chuẩn hoá `+84`/`0`, che SĐT `0903***222` & địa chỉ cho `BRANCH_OPS` đơn lẻ), [order-pricing.js](../src/api/lib/order-pricing.js) (tính combo/mua lẻ, phí ship & freeship đơn đầu, tích điểm 4/5 tự tặng 2 hũ, khóa trạng thái).
  - Rate limit: bổ sung `createCustomerSearchRateLimiter` (`429 APP-003`) trong [rate-limit.js](../src/api/middlewares/rate-limit.js).
  - Repositories: [product.repository.js](../src/api/repositories/product.repository.js) (ẩn `unit_ref_cost_vnd` ở `/options`), [customer.repository.js](../src/api/repositories/customer.repository.js), [order.repository.js](../src/api/repositories/order.repository.js) (bọc `withTransaction`, khóa dòng `FOR UPDATE` theo thứ tự FEFO, truy vấn đơn có lọc/phân trang), và cập nhật [audit-log.repository.js](../src/api/repositories/audit-log.repository.js) để nhận `client` giao dịch.
  - Services: [product.service.js](../src/api/services/product.service.js), [customer.service.js](../src/api/services/customer.service.js) (`VAL-006`), [order.service.js](../src/api/services/order.service.js) (toàn bộ nghiệp vụ `UC-09`, 2 nhánh hủy `UNPAID`/`PAID`, POS nhanh 1 transaction, ghi `AUTH_DENIED` ngoài transaction khi từ chối cấp service).
  - Routes & OpenAPI: [product.route.js](../src/api/routes/product.route.js), [customer.route.js](../src/api/routes/customer.route.js), [order.route.js](../src/api/routes/order.route.js) (`POST /counter-sales` khai báo trước `/:id`, Zod DTO tách rõ `VAL-001`/`VAL-002`/`VAL-003`/`VAL-004`/`VAL-005`/`BIZ-010`), [routes/index.js](../src/api/routes/index.js), [app.js](../src/api/app.js), [openapi.js](../src/api/docs/openapi.js).
- **Frontend (`src/web`) — 100% tiếng Việt, dùng token `globals.css`:**
  - Component nền: [Badge.tsx](../src/web/components/ui/Badge.tsx), [MoneyText.tsx](../src/web/components/ui/MoneyText.tsx), [Pagination.tsx](../src/web/components/ui/Pagination.tsx) (đọc thẳng `meta` từ API), [StateView.tsx](../src/web/components/ui/StateView.tsx) (đủ 4 UI states), [ConfirmDialog.tsx](../src/web/components/ui/ConfirmDialog.tsx).
  - API & Hooks: [products.ts](../src/web/api/products.ts), [customers.ts](../src/web/api/customers.ts), [orders.ts](../src/web/api/orders.ts), [use-orders.ts](../src/web/hooks/use-orders.ts), [use-order-detail.ts](../src/web/hooks/use-order-detail.ts), [use-order-form.ts](../src/web/hooks/use-order-form.ts).
  - Giao diện & màn hình: [(admin)/layout.tsx](../src/web/app/(admin)/layout.tsx), [OrderForm.tsx](../src/web/components/orders/OrderForm.tsx) (`SCR-06` + POS nhanh), [don-hang/page.tsx](../src/web/app/(admin)/don-hang/page.tsx) (`SCR-05`), [don-hang/tao/page.tsx](../src/web/app/(admin)/don-hang/tao/page.tsx), [don-hang/[id]/sua/page.tsx](../src/web/app/(admin)/don-hang/[id]/sua/page.tsx), [don-hang/[id]/page.tsx](../src/web/app/(admin)/don-hang/[id]/page.tsx) (`SCR-07`).
- **Kiểm thử:**
  - Unit: [order-pricing.test.js](../tests/unit/order-pricing.test.js) (6 ca), [order.service.test.js](../tests/unit/order.service.test.js) (2 ca giả lập lỗi giữa chừng khẳng định `ROLLBACK`).
  - Integration: [orders.test.js](../tests/integration/orders.test.js) (6 ca phủ `401`, mọi ô `403 AUTH-002` + `AUTH_DENIED`, `VAL-001..006`, `BIZ-003/004/007/010/011/012/013`, `meta` phân trang, che PII `BRANCH_OPS`, FEFO POS, hủy đơn `PAID`).

---

## 2. Kết quả `/soat-schema` (trước khi nạp `seed/`)

| # | Tiêu chí kiểm tra | Kết quả | Chi tiết phát hiện |
|---|---|---|---|
| 1 | Bảng thiếu `id`, `created_at`, `updated_at` hoặc `deleted_at` | `Đạt` | 16/16 bảng (6 ở migration `001` + 10 ở migration `002`) đều đủ 4 cột audit |
| 2 | Quan hệ thiếu khóa ngoại | `Đạt` | 30 khóa ngoại (24 ở `002` + 6 ở `001`), toàn bộ `ON DELETE RESTRICT` |
| 3 | Index chưa ghi lý do gắn với truy vấn thật | `Đạt` | 31 chỉ mục (`22` ở `002` + `9` ở `001`) đều có chú thích `-- UC-xx:` ngay phía trên |
| 4 | Cột chuỗi nhét cả một danh sách | `Đạt` | Không phát hiện; các cột trạng thái/loại dùng `TEXT + CHECK (...)` |

---

## 3. Bằng chứng thực thi (PostgreSQL cục bộ + Bộ kiểm tra)

### Migration `up → down 1 → up` & `seed/002_orders_seed.js` x2 (trên container tạm `ncg-pg16-verify`, đã xóa sau khi kiểm)

- `migrate up` → `applied=["001_init_auth_and_audit","002_init_orders_and_catalog"]`
- `migrate down` (lùi 1 bước) → `reverted=["002_init_orders_and_catalog"]`, còn lại 7 bảng (`schema_migrations` + 6 bảng auth)
- `migrate up` lại → `total_tables = 17`
- `seed/001_auth_seed.js` → `2 chi nhánh, 5 chức vụ, 8 tài khoản`
- `seed/002_orders_seed.js` lần 1 → `nạp mới 6` đơn mẫu; lần 2 → `nạp mới 0` (idempotent)
- Kiểm đếm sau 2 lần chạy seed: `products=1`, `combos=3`, `batches=3`, `customers=4`, `orders=6` (gồm mốc ngày `2025-11-15`, `2026-11-10`, `2026-12-16/17/18`), `items=6`, `histories=6`, `alloc=1`, `payments=2`, `loyalty=1`.

### `npm run lint && npm run typecheck && npm run build`

```text
> nhungcogai-final@0.1.0 lint
> eslint src tests

> nhungcogai-final@0.1.0 typecheck
> npm --workspace src/web run typecheck

> @nhungcogai/web@0.1.0 typecheck
> tsc --noEmit

> nhungcogai-final@0.1.0 build
> npm --workspace src/web run build

> @nhungcogai/web@0.1.0 build
> next build

   ▲ Next.js 15.5.31
   Creating an optimized production build ...
 ✓ Compiled successfully in 1691ms
 ✓ Linting and checking validity of types
 ✓ Collecting page data
 ✓ Generating static pages (7/7)
 ✓ Collecting build traces
 ✓ Finalizing page optimization

Route (app)                                 Size  First Load JS
┌ ○ /                                      122 B         103 kB
├ ○ /_not-found                            985 B         104 kB
├ ○ /don-hang                            3.42 kB         113 kB
├ ƒ /don-hang/[id]                        4.3 kB         114 kB
├ ƒ /don-hang/[id]/sua                    1.3 kB         116 kB
├ ○ /don-hang/tao                          641 B         116 kB
└ ○ /login                               3.89 kB         107 kB
+ First Load JS shared by all             103 kB
```

### `npm test` (chạy ngoài sandbox)

```text
> nhungcogai-final@0.1.0 test
> vitest run

 RUN  v3.2.7 /Users/bsleducduy/nhungcogai-final

 ✓ tests/unit/env.test.js (14 tests) 6ms
 ✓ tests/unit/jwt.test.js (4 tests) 6ms
 ✓ tests/unit/password.test.js (2 tests) 69ms
 ✓ tests/unit/loi.test.js (12 tests) 5ms
 ✓ tests/unit/order.service.test.js (2 tests) 5ms
 ✓ tests/unit/auth.service.test.js (4 tests) 99ms
 ✓ tests/unit/order-pricing.test.js (6 tests) 3ms
 ✓ tests/unit/rbac.test.js (4 tests) 3ms
 ✓ tests/integration/debug.test.js (7 tests) 34ms
 ✓ tests/integration/health.test.js (9 tests) 38ms
 ✓ tests/integration/orders.test.js (6 tests) 113ms
 ✓ tests/integration/auth.test.js (6 tests) 132ms
 ✓ tests/integration/rbac.test.js (3 tests) 149ms

 Test Files  13 passed (13)
      Tests  79 passed (79)
```

### `git diff --stat` (so với `main`)

```text
 AGENTS.md                  |   6 +-
 docs/nhat-ky/2026-12-17.md |  38 +++++++
 package-lock.json          |  50 ++++++++-
 src/api/app.js             | 107 ++++++++++++++++--
 src/api/docs/openapi.js    | 272 +++++++++++++++++++++++++++++++++++++++++++++
 src/api/package.json       |   3 +
 src/api/routes/index.js    |  83 +++++++++++++-
 src/web/api/client.ts      |  69 +++++++++---
 src/web/app/globals.css    |  25 +++++
 9 files changed, 618 insertions(+), 35 deletions(-)
```

*(Các tệp mới thuộc Bước 1 & Bước 2 hiện ở trạng thái untracked trên nhánh `feat/uc09-orders`, chưa `git commit` và chưa `git push`.)*
