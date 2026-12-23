/**
 * repositories/report.repository.js — Truy vấn tổng hợp báo cáo Lãi lỗ UC-32 (`SCR-09`).
 *
 * Chỉ đọc CSDL; không chứa luật nghiệp vụ, không ném `AppError`.
 *
 * Nguyên tắc chống nhân đôi dòng khi JOIN 1–nhiều:
 *  - Gom từng nguồn (`rev`, `cogs`, `losses`, `opex`, `mkt`) trong các CTE độc lập
 *    `GROUP BY branch_id`, rồi mới `LEFT JOIN` vào `branches`.
 *  - Mỗi chi nhánh tối đa 1 dòng ở mỗi CTE ⇒ đơn có nhiều `order_items` / `batch_allocations`
 *    không bao giờ nhân đôi doanh thu; chi nhánh chưa khai trương (`BL`) vẫn giữ 1 dòng 0 đ.
 *
 * Ranh giới ngày đồng nhất theo giờ Việt Nam (UTC+7):
 *  - Cột `TIMESTAMPTZ` (`order_payments.paid_at`, `inventory_losses.recorded_at`):
 *    khoảng nửa mở `[fromTs, toTs)` = `[from 00:00+07, (to+1) 00:00+07)`.
 *  - Cột `DATE` (`operating_expenses.expense_date`, `marketing_expenses.expense_date`):
 *    khoảng đóng `[fromYmd, toYmd]`.
 */

import { getPool } from "../db/pool.js";

const BRANCH_ORDER_SQL = "CASE b.code WHEN 'SG' THEN 1 WHEN 'BL' THEN 2 ELSE 3 END";

function createRequirePool(resolvePool) {
  return () => {
    const pool = resolvePool();
    if (!pool) {
      const err = new Error("Cơ sở dữ liệu chưa được cấu hình (DATABASE_URL).");
      err.code = "ECONNREFUSED";
      throw err;
    }
    return pool;
  };
}

const BRANCH_PNL_QUERY = `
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
      AND op.paid_at < $2::timestamptz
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
          AND op.paid_at < $2::timestamptz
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
          AND op.paid_at < $2::timestamptz
      )
    GROUP BY o.branch_id
  ),
  losses AS (
    SELECT
      il.branch_id,
      COALESCE(SUM(il.total_loss_value_vnd), 0)::bigint AS wastage_cost_vnd,
      COUNT(il.id)::int AS loss_count
    FROM inventory_losses il
    WHERE il.deleted_at IS NULL
      AND il.recorded_at >= $1::timestamptz
      AND il.recorded_at < $2::timestamptz
    GROUP BY il.branch_id
  ),
  opex AS (
    SELECT
      oe.branch_id,
      COALESCE(SUM(oe.amount_vnd), 0)::bigint AS operating_cost_vnd,
      COUNT(oe.id)::int AS operating_expense_count
    FROM operating_expenses oe
    WHERE oe.deleted_at IS NULL
      AND oe.status = 'APPROVED'
      AND oe.expense_date >= $3::date
      AND oe.expense_date <= $4::date
    GROUP BY oe.branch_id
  ),
  mkt AS (
    SELECT
      mea.branch_id,
      COALESCE(SUM(mea.allocated_amount_vnd), 0)::bigint AS marketing_cost_vnd,
      COUNT(DISTINCT mea.id)::int AS marketing_allocation_count
    FROM marketing_expense_allocations mea
    INNER JOIN marketing_expenses me ON me.id = mea.marketing_expense_id
    WHERE mea.deleted_at IS NULL
      AND me.deleted_at IS NULL
      AND me.expense_date >= $3::date
      AND me.expense_date <= $4::date
    GROUP BY mea.branch_id
  )
  SELECT
    b.id AS branch_id,
    b.code AS branch_code,
    b.name AS branch_name,
    b.status AS branch_status,
    COALESCE(rev.actual_revenue_vnd, 0)::bigint AS actual_revenue_vnd,
    COALESCE(rev.payment_count, 0)::int AS payment_count,
    (COALESCE(cogs.cogs_vnd, 0) + COALESCE(hist_cogs.historical_cogs_vnd, 0))::bigint AS cogs_vnd,
    COALESCE(cogs.allocation_count, 0)::int AS allocation_count,
    COALESCE(losses.wastage_cost_vnd, 0)::bigint AS wastage_cost_vnd,
    COALESCE(losses.loss_count, 0)::int AS loss_count,
    COALESCE(opex.operating_cost_vnd, 0)::bigint AS operating_cost_vnd,
    COALESCE(opex.operating_expense_count, 0)::int AS operating_expense_count,
    COALESCE(mkt.marketing_cost_vnd, 0)::bigint AS marketing_cost_vnd,
    COALESCE(mkt.marketing_allocation_count, 0)::int AS marketing_allocation_count
  FROM branches b
  LEFT JOIN rev ON rev.branch_id = b.id
  LEFT JOIN cogs ON cogs.branch_id = b.id
  LEFT JOIN hist_cogs ON hist_cogs.branch_id = b.id
  LEFT JOIN losses ON losses.branch_id = b.id
  LEFT JOIN opex ON opex.branch_id = b.id
  LEFT JOIN mkt ON mkt.branch_id = b.id
  WHERE b.deleted_at IS NULL
    AND ($5::bigint[] IS NULL OR b.id = ANY($5::bigint[]))
  ORDER BY ${BRANCH_ORDER_SQL}, b.id ASC
`;

/**
 * Tạo repository báo cáo Lãi lỗ.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createReportRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    /**
     * Trả mỗi chi nhánh 1 dòng gồm doanh thu thực thu, giá vốn, hao hụt, vận hành đã duyệt
     * và marketing phân bổ trong kỳ `[fromYmd, toYmd]` theo giờ Việt Nam UTC+7.
     * @param {{ fromTs: string, toTs: string, fromYmd: string, toYmd: string }} params
     */
    async findBranchPnlRows({ fromTs, toTs, fromYmd, toYmd, allowedBranchIds = null }) {
      const pool = requirePool();
      const branchFilter = Array.isArray(allowedBranchIds)
        ? allowedBranchIds.map(Number)
        : null;
      const { rows } = await pool.query(BRANCH_PNL_QUERY, [
        fromTs,
        toTs,
        fromYmd,
        toYmd,
        branchFilter,
      ]);
      return rows.map((row) => ({
        branch_id: Number(row.branch_id),
        branch_code: row.branch_code,
        branch_name: row.branch_name,
        branch_status: row.branch_status,
        actual_revenue_vnd: Number(row.actual_revenue_vnd ?? 0),
        payment_count: Number(row.payment_count ?? 0),
        cogs_vnd: Number(row.cogs_vnd ?? 0),
        allocation_count: Number(row.allocation_count ?? 0),
        wastage_cost_vnd: Number(row.wastage_cost_vnd ?? 0),
        loss_count: Number(row.loss_count ?? 0),
        operating_cost_vnd: Number(row.operating_cost_vnd ?? 0),
        operating_expense_count: Number(row.operating_expense_count ?? 0),
        marketing_cost_vnd: Number(row.marketing_cost_vnd ?? 0),
        marketing_allocation_count: Number(row.marketing_allocation_count ?? 0),
      }));
    },

    /**
     * Đếm mẻ nấu trong kỳ có chi phí nguyên liệu thiếu hoặc <= 0 (phục vụ cảnh báo E4).
     * @param {{ fromYmd: string, toYmd: string }} params
     */
    async countUncostedBatches({ fromYmd, toYmd, allowedBranchIds = null }) {
      const pool = requirePool();
      const branchFilter = Array.isArray(allowedBranchIds)
        ? allowedBranchIds.map(Number)
        : null;
      const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS count
           FROM production_batches
          WHERE deleted_at IS NULL
            AND cooked_date >= $1::date
            AND cooked_date <= $2::date
            AND (ingredient_cost_vnd IS NULL OR ingredient_cost_vnd <= 0)
            AND ($3::bigint[] IS NULL OR branch_id = ANY($3::bigint[]))`,
        [fromYmd, toYmd, branchFilter],
      );
      return Number(rows[0]?.count ?? 0);
    },

    /**
     * Đếm số chi nhánh đang hoạt động (`ACTIVE`) chưa ghi phiếu chi vận hành đã duyệt
     * cho xăng ship HOẶC điện tủ lạnh trong kỳ `[fromYmd, toYmd]` (phục vụ cảnh báo E4).
     * @param {{ fromYmd: string, toYmd: string }} params
     */
    async countActiveBranchesMissingCoreOpex({ fromYmd, toYmd, allowedBranchIds = null }) {
      const pool = requirePool();
      const branchFilter = Array.isArray(allowedBranchIds)
        ? allowedBranchIds.map(Number)
        : null;
      const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS count
           FROM branches b
          WHERE b.deleted_at IS NULL
            AND b.status = 'ACTIVE'
            AND ($3::bigint[] IS NULL OR b.id = ANY($3::bigint[]))
            AND (
              NOT EXISTS (
                SELECT 1
                  FROM operating_expenses oe
                 WHERE oe.branch_id = b.id
                   AND oe.deleted_at IS NULL
                   AND oe.status = 'APPROVED'
                   AND oe.category = 'DELIVERY_FUEL'
                   AND oe.expense_date >= $1::date
                   AND oe.expense_date <= $2::date
              )
              OR NOT EXISTS (
                SELECT 1
                  FROM operating_expenses oe
                 WHERE oe.branch_id = b.id
                   AND oe.deleted_at IS NULL
                   AND oe.status = 'APPROVED'
                   AND oe.category = 'FRIDGE_ELECTRICITY'
                   AND oe.expense_date >= $1::date
                   AND oe.expense_date <= $2::date
              )
            )`,
        [fromYmd, toYmd, branchFilter],
      );
      return Number(rows[0]?.count ?? 0);
    },
  };
}

export default createReportRepository;
