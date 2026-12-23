# Truy vấn quan trọng

> Nơi lưu các truy vấn **không hiển nhiên**: truy vấn phức tạp, truy vấn nóng về
> hiệu năng, và lý do đằng sau mỗi chỉ mục. Truy vấn tầm thường không cần ghi.

## 1. Truy vấn nghiệp vụ cốt lõi

### Q-001 — Báo cáo Lãi lỗ P&L theo chi nhánh (`UC-32` · kỳ tháng 12/2026)

- **Dùng ở đâu:** `GET /api/reports/pnl` — `report.repository.js` (`findBranchPnlRows`)
- **Tần suất:** Theo yêu cầu (mở `SCR-09` / bấm Xem báo cáo / Xuất CSV-PDF)
- **Mục đích:** Tổng hợp doanh thu thực thu (`order_payments`) và giá vốn thực xuất (`batch_allocations`: `OUTBOUND − RETURN_RESTOCK`, gồm hộp tặng combo & hộp tặng Thẻ tích điểm) theo từng chi nhánh trong kỳ `[2026-12-01 00:00:00+07, 2026-12-20 00:00:00+07)` theo **Phương án B** (khớp kỳ doanh thu — chỉ đơn không hủy có `order_payments` trong kỳ). Hai CTE `rev` và `cogs` gom `GROUP BY o.branch_id` độc lập rồi mới `LEFT JOIN` vào `branches` để **tránh tuyệt đối nhân đôi dòng** khi 1 đơn có nhiều `order_items`/`batch_allocations`, đồng thời giữ đủ dòng chi nhánh chưa có đơn (`Bảo Lộc` = `0 đ`).
- **Số tự đếm tay trên `seed/` (`2026-12-01` → `2026-12-19`, giờ VN):**
  - `Sài Gòn (SG)`: `actual_revenue_vnd = 105.000 đ` (`006`: `69.000` + `007`: `36.000`), `cogs_vnd = 44.693 đ` (`006`: `7 × 4.063 = 28.441` + `007`: `4 × 4.063 = 16.252`), `net_profit_vnd = +60.307 đ` (`payment_count = 2`, `allocation_count = 2`).
  - `Bảo Lộc (BL)`: `actual_revenue_vnd = 0 đ`, `cogs_vnd = 0 đ`, `net_profit_vnd = 0 đ` (`payment_count = 0`, `allocation_count = 0`).

```sql
-- Q-001: Báo cáo Lãi lỗ theo chi nhánh kỳ tháng 12/2026 (2026-12-01 -> 2026-12-19, UTC+7)
WITH rev AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(op.amount_paid_vnd), 0)::bigint AS actual_revenue_vnd,
    COUNT(DISTINCT op.id)::int AS payment_count
  FROM order_payments op
  INNER JOIN orders o ON o.id = op.order_id
  WHERE op.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND op.paid_at >= '2026-12-01T00:00:00+07:00'::timestamptz
    AND op.paid_at <  '2026-12-20T00:00:00+07:00'::timestamptz
  GROUP BY o.branch_id
),
cogs AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(
      CASE ba.allocation_type
        WHEN 'OUTBOUND' THEN ba.quantity * ba.unit_actual_cost_vnd
        WHEN 'RETURN_RESTOCK' THEN -(ba.quantity * ba.unit_actual_cost_vnd)
        ELSE 0
      END
    ), 0)::bigint AS cogs_vnd,
    COUNT(DISTINCT ba.id)::int AS allocation_count
  FROM batch_allocations ba
  INNER JOIN order_items oi ON oi.id = ba.order_item_id AND oi.deleted_at IS NULL
  INNER JOIN orders o ON o.id = oi.order_id
  WHERE ba.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND EXISTS (
      SELECT 1
      FROM order_payments op
      WHERE op.order_id = o.id
        AND op.deleted_at IS NULL
        AND op.paid_at >= '2026-12-01T00:00:00+07:00'::timestamptz
        AND op.paid_at <  '2026-12-20T00:00:00+07:00'::timestamptz
    )
  GROUP BY o.branch_id
)
SELECT
  b.id AS branch_id,
  b.code AS branch_code,
  b.name AS branch_name,
  b.status AS branch_status,
  COALESCE(rev.actual_revenue_vnd, 0)::bigint AS actual_revenue_vnd,
  COALESCE(rev.payment_count, 0)::int AS payment_count,
  COALESCE(cogs.cogs_vnd, 0)::bigint AS cogs_vnd,
  COALESCE(cogs.allocation_count, 0)::int AS allocation_count,
  (COALESCE(rev.actual_revenue_vnd, 0) - COALESCE(cogs.cogs_vnd, 0))::bigint AS net_profit_vnd
FROM branches b
LEFT JOIN rev ON rev.branch_id = b.id
LEFT JOIN cogs ON cogs.branch_id = b.id
WHERE b.deleted_at IS NULL
ORDER BY CASE b.code WHEN 'SG' THEN 1 WHEN 'BL' THEN 2 ELSE 3 END, b.id ASC;
```

- **Chỉ mục cần có:** `idx_order_payments_paid_at` (lọc `paid_at` trong kỳ), `uq_order_payments_order_id_active` (`EXISTS` theo `order_id`), `idx_order_items_order_id` (nối `order_items → orders`), `idx_batch_allocations_order_item_id` (nối `batch_allocations → order_items`), `idx_orders_branch_status_created` (lọc `o.status <> 'CANCELLED'`).
- **Kế hoạch thực thi (EXPLAIN):** Chạy `EXPLAIN (ANALYZE, BUFFERS)` trên PostgreSQL 16 thật (seed 001+002+003): `Sort` → `Hash Left Join (b.id = cogs.branch_id)` → `Hash Left Join (b.id = rev.branch_id)` → `Bitmap Heap Scan on branches`; nhánh `rev` dùng `Index Scan using idx_orders_branch_status_created` + `Index Scan using idx_order_payments_paid_at` (khoảng `paid_at`); nhánh `cogs` dùng `Index Scan using idx_orders_branch_status_created` → `idx_order_items_order_id` → `idx_batch_allocations_order_item_id` + `Nested Loop Semi Join` qua `uq_order_payments_order_id_active`. `Planning Time: 0.444 ms`, `Execution Time: 0.248 ms`, `Buffers: shared hit=69`.
- **Thời gian đo được:** `26 ms` (kể cả round-trip node `pg`), 2 dòng trả về; `EXPLAIN ANALYZE` nội bộ `0.248 ms`.

---

### Q-002 — Kiểm chứng chống nhân đôi JOIN trên đơn `ORD-SG-20261218-006`

- **Dùng ở đâu:** Kiểm chứng `UC-32` với đơn có **2 dòng `order_items`** và `order_payments` `69.000 đ`.
- **Tần suất:** Kiểm thử hồi quy / đối chiếu bảng tính tay.
- **Mục đích:** Chứng minh trực tiếp nhánh `rev` (chỉ đọc `order_payments`) không bị nhân `× 2` do `JOIN` sang `order_items`, và nhánh `cogs` (`batch_allocations` trên 2 dòng `order_items`) vẫn ra đúng `28.441 đ`.
- **Số tự đếm tay trên `seed/`:**
  - `actual_revenue_vnd = 69.000 đ` (`1` dòng `order_payments`, **không phải** `138.000 đ`), `cogs_vnd = 28.441 đ` (`7 × 4.063`), `net_profit_vnd = +40.559 đ`.

```sql
-- Q-002: Đối chiếu riêng đơn ORD-SG-20261218-006 (2 order_items, chống nhân đôi JOIN)
WITH target_order AS (
  SELECT o.id, o.branch_id, o.order_code, o.status
  FROM orders o
  WHERE o.deleted_at IS NULL
    AND o.order_code = 'ORD-SG-20261218-006'
),
rev AS (
  SELECT
    t.id AS order_id,
    COALESCE(SUM(op.amount_paid_vnd), 0)::bigint AS actual_revenue_vnd,
    COUNT(DISTINCT op.id)::int AS payment_count
  FROM target_order t
  LEFT JOIN order_payments op
    ON op.order_id = t.id
   AND op.deleted_at IS NULL
   AND op.paid_at >= '2026-12-01T00:00:00+07:00'::timestamptz
   AND op.paid_at <  '2026-12-20T00:00:00+07:00'::timestamptz
  WHERE t.status <> 'CANCELLED'
  GROUP BY t.id
),
cogs AS (
  SELECT
    t.id AS order_id,
    COALESCE(SUM(
      CASE ba.allocation_type
        WHEN 'OUTBOUND' THEN ba.quantity * ba.unit_actual_cost_vnd
        WHEN 'RETURN_RESTOCK' THEN -(ba.quantity * ba.unit_actual_cost_vnd)
        ELSE 0
      END
    ), 0)::bigint AS cogs_vnd,
    COUNT(DISTINCT ba.id)::int AS allocation_count
  FROM target_order t
  LEFT JOIN order_items oi ON oi.order_id = t.id AND oi.deleted_at IS NULL
  LEFT JOIN batch_allocations ba ON ba.order_item_id = oi.id AND ba.deleted_at IS NULL
  WHERE t.status <> 'CANCELLED'
  GROUP BY t.id
)
SELECT
  t.order_code,
  rev.actual_revenue_vnd,
  rev.payment_count,
  cogs.cogs_vnd,
  cogs.allocation_count,
  (rev.actual_revenue_vnd - cogs.cogs_vnd)::bigint AS net_profit_vnd
FROM target_order t
JOIN rev ON rev.order_id = t.id
JOIN cogs ON cogs.order_id = t.id;
```

- **Chỉ mục cần có:** `uq_orders_order_code_active`, `uq_order_payments_order_id_active`, `idx_order_items_order_id`, `idx_batch_allocations_order_item_id`.
- **Kế hoạch thực thi (EXPLAIN):** _(truy vấn đơn 1 đơn `ORD-SG-20261218-006` chạy 1 ms — đối chiếu kết quả trực tiếp)_
- **Thời gian đo được:** `1 ms`, 1 dòng trả về: `actual_revenue_vnd = 69000`, `payment_count = 1`, `cogs_vnd = 28441`, `allocation_count = 1`, `net_profit_vnd = 40559`.

---

### Q-003 — Đối chiếu kỳ tháng trước (`2026-11-01` → `2026-11-30`)

- **Dùng ở đâu:** Kiểm thử bộ lọc khoảng ngày `UC-32` (loại đơn ngoài kỳ).
- **Mục đích:** Chỉ `ORD-SG-20261110-001` (`order_payments = 45.000 đ`, `batch_allocations = 0`) nằm trong kỳ; đơn năm trước `ORD-SG-20251115-001` (`90.000 đ`) phải bị loại.
- **Số tự đếm tay trên `seed/`:** SG `actual_revenue_vnd = 45.000 đ`, `cogs_vnd = 0 đ`, `net_profit_vnd = 45.000 đ` (`payment_count = 1`); BL `0 đ`.

```sql
-- Q-003: Báo cáo Lãi lỗ kỳ tháng trước (2026-11-01 -> 2026-11-30, UTC+7)
WITH rev AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(op.amount_paid_vnd), 0)::bigint AS actual_revenue_vnd,
    COUNT(DISTINCT op.id)::int AS payment_count
  FROM order_payments op
  INNER JOIN orders o ON o.id = op.order_id
  WHERE op.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND op.paid_at >= '2026-11-01T00:00:00+07:00'::timestamptz
    AND op.paid_at <  '2026-12-01T00:00:00+07:00'::timestamptz
  GROUP BY o.branch_id
),
cogs AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(
      CASE ba.allocation_type
        WHEN 'OUTBOUND' THEN ba.quantity * ba.unit_actual_cost_vnd
        WHEN 'RETURN_RESTOCK' THEN -(ba.quantity * ba.unit_actual_cost_vnd)
        ELSE 0
      END
    ), 0)::bigint AS cogs_vnd,
    COUNT(DISTINCT ba.id)::int AS allocation_count
  FROM batch_allocations ba
  INNER JOIN order_items oi ON oi.id = ba.order_item_id AND oi.deleted_at IS NULL
  INNER JOIN orders o ON o.id = oi.order_id
  WHERE ba.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND EXISTS (
      SELECT 1
      FROM order_payments op
      WHERE op.order_id = o.id
        AND op.deleted_at IS NULL
        AND op.paid_at >= '2026-11-01T00:00:00+07:00'::timestamptz
        AND op.paid_at <  '2026-12-01T00:00:00+07:00'::timestamptz
    )
  GROUP BY o.branch_id
)
SELECT
  b.code AS branch_code,
  COALESCE(rev.actual_revenue_vnd, 0)::bigint AS actual_revenue_vnd,
  COALESCE(rev.payment_count, 0)::int AS payment_count,
  COALESCE(cogs.cogs_vnd, 0)::bigint AS cogs_vnd,
  COALESCE(cogs.allocation_count, 0)::int AS allocation_count,
  (COALESCE(rev.actual_revenue_vnd, 0) - COALESCE(cogs.cogs_vnd, 0))::bigint AS net_profit_vnd
FROM branches b
LEFT JOIN rev ON rev.branch_id = b.id
LEFT JOIN cogs ON cogs.branch_id = b.id
WHERE b.deleted_at IS NULL
ORDER BY CASE b.code WHEN 'SG' THEN 1 WHEN 'BL' THEN 2 ELSE 3 END, b.id ASC;
```

- **Chỉ mục cần có:** `idx_order_payments_paid_at`.
- **Kế hoạch thực thi (EXPLAIN):** _(đối chiếu kỳ tháng trước — xem báo cáo `/kiem-truy-van`)_
- **Thời gian đo được:** `1 ms`, 2 dòng trả về: SG `45000 / 1 / 0 / 0 / 45000`; BL `0 / 0 / 0 / 0 / 0`.

---

### Q-004 — Đối chiếu kỳ rỗng (`2024-01-01` → `2024-01-31`)

- **Dùng ở đâu:** Kiểm thử trường hợp `E3` / `TC-132` — kỳ không có giao dịch.
- **Mục đích:** Xác nhận trả đủ 2 dòng chi nhánh với mọi chỉ số `0 đ` (nhờ `LEFT JOIN` + `COALESCE`), không bị mất dòng `Bảo Lộc` hay `Sài Gòn`.
- **Số tự đếm tay trên `seed/`:** SG `0 đ` / `0 đ` / `0 đ`, BL `0 đ` / `0 đ` / `0 đ`.

```sql
-- Q-004: Báo cáo Lãi lỗ kỳ rỗng (2024-01-01 -> 2024-01-31, UTC+7)
WITH rev AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(op.amount_paid_vnd), 0)::bigint AS actual_revenue_vnd,
    COUNT(DISTINCT op.id)::int AS payment_count
  FROM order_payments op
  INNER JOIN orders o ON o.id = op.order_id
  WHERE op.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND op.paid_at >= '2024-01-01T00:00:00+07:00'::timestamptz
    AND op.paid_at <  '2024-02-01T00:00:00+07:00'::timestamptz
  GROUP BY o.branch_id
),
cogs AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(
      CASE ba.allocation_type
        WHEN 'OUTBOUND' THEN ba.quantity * ba.unit_actual_cost_vnd
        WHEN 'RETURN_RESTOCK' THEN -(ba.quantity * ba.unit_actual_cost_vnd)
        ELSE 0
      END
    ), 0)::bigint AS cogs_vnd,
    COUNT(DISTINCT ba.id)::int AS allocation_count
  FROM batch_allocations ba
  INNER JOIN order_items oi ON oi.id = ba.order_item_id AND oi.deleted_at IS NULL
  INNER JOIN orders o ON o.id = oi.order_id
  WHERE ba.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND EXISTS (
      SELECT 1
      FROM order_payments op
      WHERE op.order_id = o.id
        AND op.deleted_at IS NULL
        AND op.paid_at >= '2024-01-01T00:00:00+07:00'::timestamptz
        AND op.paid_at <  '2024-02-01T00:00:00+07:00'::timestamptz
    )
  GROUP BY o.branch_id
)
SELECT
  b.code AS branch_code,
  COALESCE(rev.actual_revenue_vnd, 0)::bigint AS actual_revenue_vnd,
  COALESCE(rev.payment_count, 0)::int AS payment_count,
  COALESCE(cogs.cogs_vnd, 0)::bigint AS cogs_vnd,
  COALESCE(cogs.allocation_count, 0)::int AS allocation_count,
  (COALESCE(rev.actual_revenue_vnd, 0) - COALESCE(cogs.cogs_vnd, 0))::bigint AS net_profit_vnd
FROM branches b
LEFT JOIN rev ON rev.branch_id = b.id
LEFT JOIN cogs ON cogs.branch_id = b.id
WHERE b.deleted_at IS NULL
ORDER BY CASE b.code WHEN 'SG' THEN 1 WHEN 'BL' THEN 2 ELSE 3 END, b.id ASC;
```

- **Chỉ mục cần có:** `idx_order_payments_paid_at` (theo dõi kế hoạch khi kỳ rỗng).
- **Kế hoạch thực thi (EXPLAIN):** _(đối chiếu kỳ rỗng — xem báo cáo `/kiem-truy-van`)_
- **Thời gian đo được:** `2 ms`, 2 dòng trả về: SG `0 / 0 / 0 / 0 / 0`; BL `0 / 0 / 0 / 0 / 0`.

---

### Q-005 — Báo cáo Lãi lỗ P&L cộng giá vốn đơn lịch sử (`UC-32` + `UC-37`, CTE `hist_cogs`)

- **Dùng ở đâu:** `GET /api/reports/pnl` — `report.repository.js` (`findBranchPnlRows`, CTE `hist_cogs`)
- **Tần suất:** Theo yêu cầu (mở `SCR-09` / bấm Xem báo cáo / Xuất CSV-PDF)
- **Mục đích:** Cộng giá vốn `orders.historical_cogs_vnd` của các đơn nhập tay lịch sử (`is_historical = true`, không có `batch_allocations`) vào `cogs_vnd` của `UC-32` theo đúng kỳ phát sinh `order_payments.paid_at` (`[from, to)` giờ UTC+7). CTE `hist_cogs` gom độc lập `GROUP BY o.branch_id` rồi `LEFT JOIN` vào `branches`, sau đó cộng `COALESCE(cogs.cogs_vnd, 0) + COALESCE(hist_cogs.historical_cogs_vnd, 0)` — tránh nhân đôi dòng khi 1 đơn lịch sử có nhiều `order_items`; đơn bị hủy (`status = 'CANCELLED'`) tự bị loại khỏi cả `rev` lẫn `hist_cogs`.
- **Số đối chiếu thực đo trên PG16 (`001`–`007` + `seed/`, SG, kỳ `12/2026`):**
  - Trước nhập đơn lịch sử: `actual_revenue_vnd = 105.000 đ`, `cogs_vnd = 44.693 đ`, `net_profit_vnd = 60.307 đ`.
  - Sau nhập 1 đơn lịch sử 2 `order_items` (`69.000 đ`, `historical_cogs_vnd = 55.000 đ`, `0` `batch_allocations`): `actual_revenue_vnd = 174.000 đ`, `cogs_vnd = 99.693 đ`, `net_profit_vnd = 74.307 đ` (`+69.000 / +55.000 / +14.000`).
  - Sau hủy đơn lịch sử đó: quay về đúng `105.000 đ / 44.693 đ / 60.307 đ` (lệch `0`).

```sql
-- Q-005: CTE hist_cogs cộng giá vốn đơn lịch sử vào cogs_vnd của UC-32
WITH rev AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(op.amount_paid_vnd), 0)::bigint AS actual_revenue_vnd,
    COUNT(DISTINCT op.id)::int AS payment_count
  FROM order_payments op
  INNER JOIN orders o ON o.id = op.order_id
  WHERE op.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND op.paid_at >= $1::timestamptz
    AND op.paid_at <  $2::timestamptz
  GROUP BY o.branch_id
),
cogs AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(
      CASE ba.allocation_type
        WHEN 'OUTBOUND' THEN ba.quantity * ba.unit_actual_cost_vnd
        WHEN 'RETURN_RESTOCK' THEN -(ba.quantity * ba.unit_actual_cost_vnd)
        ELSE 0
      END
    ), 0)::bigint AS cogs_vnd,
    COUNT(DISTINCT ba.id)::int AS allocation_count
  FROM batch_allocations ba
  INNER JOIN order_items oi ON oi.id = ba.order_item_id AND oi.deleted_at IS NULL
  INNER JOIN orders o ON o.id = oi.order_id
  WHERE ba.deleted_at IS NULL
    AND o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND EXISTS (
      SELECT 1
      FROM order_payments op
      WHERE op.order_id = o.id
        AND op.deleted_at IS NULL
        AND op.paid_at >= $1::timestamptz
        AND op.paid_at <  $2::timestamptz
    )
  GROUP BY o.branch_id
),
hist_cogs AS (
  SELECT
    o.branch_id,
    COALESCE(SUM(o.historical_cogs_vnd), 0)::bigint AS historical_cogs_vnd
  FROM orders o
  WHERE o.deleted_at IS NULL
    AND o.status <> 'CANCELLED'
    AND o.is_historical = true
    AND EXISTS (
      SELECT 1
      FROM order_payments op
      WHERE op.order_id = o.id
        AND op.deleted_at IS NULL
        AND op.paid_at >= $1::timestamptz
        AND op.paid_at <  $2::timestamptz
    )
  GROUP BY o.branch_id
)
SELECT
  b.code AS branch_code,
  COALESCE(rev.actual_revenue_vnd, 0)::bigint AS actual_revenue_vnd,
  (COALESCE(cogs.cogs_vnd, 0) + COALESCE(hist_cogs.historical_cogs_vnd, 0))::bigint AS cogs_vnd,
  (COALESCE(rev.actual_revenue_vnd, 0) - (COALESCE(cogs.cogs_vnd, 0) + COALESCE(hist_cogs.historical_cogs_vnd, 0)))::bigint AS net_profit_vnd
FROM branches b
LEFT JOIN rev ON rev.branch_id = b.id
LEFT JOIN cogs ON cogs.branch_id = b.id
LEFT JOIN hist_cogs ON hist_cogs.branch_id = b.id
WHERE b.deleted_at IS NULL
ORDER BY CASE b.code WHEN 'SG' THEN 1 WHEN 'BL' THEN 2 ELSE 3 END, b.id ASC;
```

- **Chỉ mục cần có:** `idx_orders_is_historical` (`(branch_id, is_historical) WHERE deleted_at IS NULL`), `uq_order_payments_order_id_active` (`EXISTS` theo `order_id`), `idx_order_payments_paid_at` (lọc kỳ `paid_at`).
- **Kế hoạch thực thi (EXPLAIN):** CTE `hist_cogs` quét nhanh `orders` qua `idx_orders_is_historical` rồi bán kết nối `Nested Loop Semi Join` qua `uq_order_payments_order_id_active`.
- **Thời gian đo được:** `~1–2 ms` trên dữ liệu `seed/` PG16 (lệch `0` trước/sau hủy đơn lịch sử).

## 2. Bảng chỉ mục

| Chỉ mục | Bảng | Cột | Phục vụ truy vấn | Lý do |
|---|---|---|---|---|
| `idx_order_payments_paid_at` | `order_payments` | `(paid_at) WHERE deleted_at IS NULL` | Q-001, Q-002, Q-003, Q-004 | Lọc nhanh giao dịch thực thu trong kỳ `[from, to)` |
| `uq_order_payments_order_id_active` | `order_payments` | `(order_id) WHERE deleted_at IS NULL` | Q-001 (`EXISTS`), Q-002 | Tra tối đa 1 chứng từ/đơn; chống thu trùng & tăng tốc `EXISTS` |
| `idx_order_items_order_id` | `order_items` | `(order_id) WHERE deleted_at IS NULL` | Q-001, Q-002 | Nối dòng hàng theo đơn để gom `batch_allocations` |
| `idx_batch_allocations_order_item_id` | `batch_allocations` | `(order_item_id)` | Q-001, Q-002 | Nối nhanh phân bổ lô theo dòng hàng |
| `idx_orders_branch_status_created` | `orders` | `(branch_id, status, created_at DESC) WHERE deleted_at IS NULL` | Q-001, Q-003, Q-004 | Lọc `branch_id` & `status <> 'CANCELLED'` |
| `idx_orders_is_historical` | `orders` | `(branch_id, is_historical) WHERE deleted_at IS NULL` | Q-005 | Lọc nhanh đơn lịch sử theo chi nhánh khi gom CTE `hist_cogs` |

## 3. Lưu ý hiệu năng

- Luôn tách riêng các nhánh `1–n` thành CTE `GROUP BY` trước khi `LEFT JOIN` bảng chi nhánh để tránh nhân bôi dòng (`JOIN` chéo `order_payments × order_items × batch_allocations`).
- Ở quy mô 1 triệu dòng: `idx_order_payments_paid_at` (partial index `WHERE deleted_at IS NULL`) đủ chọn phạm vi `paid_at` theo kỳ; `EXISTS` trên `uq_order_payments_order_id_active` cung cấp đường tra 1 dòng/đơn (`Index Only Scan` / `Index Scan`). Nếu `order_payments` & `batch_allocations` tăng lớn, cân nhắc chỉ mục composite bao phủ (`(paid_at) INCLUDE (order_id, amount_paid_vnd)` và `(order_item_id) INCLUDE (allocation_type, quantity, unit_actual_cost_vnd)`) hoặc bảng tổng hợp theo tháng nếu truy vấn chậm > 150 ms.
- Tránh `SELECT *` trên bảng lớn; chỉ lấy cột cần thiết.
- Phân trang bằng keyset (cursor) thay vì `OFFSET` lớn.
- Đo trước khi tối ưu — ghi lại số liệu, không đoán.
- Truy vấn chậm (> 150 ms trên dữ liệu thật) phải được ghi vào đây kèm nguyên nhân.

## 4. Truy vấn cấm dùng

| Truy vấn | Vì sao cấm |
|---|---|
| `DELETE` không có `WHERE` | Xóa toàn bảng |
| `UPDATE` không có `WHERE` | Ghi đè toàn bảng |
| Join bảng lớn trong vòng lặp | N+1, sập hiệu năng |
