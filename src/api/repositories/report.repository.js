/**
 * repositories/report.repository.js — Truy vấn tổng hợp báo cáo Lãi lỗ UC-32 (`SCR-09`).
 *
 * Chỉ đọc CSDL; không chứa luật nghiệp vụ, không ném `AppError`.
 *
 * Nguyên tắc chống nhân đôi dòng khi JOIN 1–nhiều:
 *  - Gom `rev` (doanh thu từ `order_payments`) và `cogs` (giá vốn từ `batch_allocations`)
 *    trong 2 CTE độc lập `GROUP BY o.branch_id`, rồi mới `LEFT JOIN` vào `branches`.
 *  - Mỗi chi nhánh tối đa 1 dòng ở mỗi CTE ⇒ đơn có nhiều `order_items` / `batch_allocations`
 *    không bao giờ nhân đôi doanh thu; chi nhánh chưa khai trương (`BL`) vẫn giữ 1 dòng 0 đ.
 *
 * Phạm vi doanh thu & giá vốn (Phương án B — Chủ dự án chốt 2026-12-19):
 *  - Doanh thu: `order_payments` có `paid_at` trong `[fromTs, toTs)`, đơn không hủy.
 *  - Giá vốn: `batch_allocations` (`OUTBOUND` trừ `RETURN_RESTOCK`) của các đơn KHÔNG
 *    hủy và CÓ `order_payments` trong cùng kỳ `[fromTs, toTs)` (khớp kỳ doanh thu).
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
  )
  SELECT
    b.id AS branch_id,
    b.code AS branch_code,
    b.name AS branch_name,
    b.status AS branch_status,
    COALESCE(rev.actual_revenue_vnd, 0)::bigint AS actual_revenue_vnd,
    COALESCE(rev.payment_count, 0)::int AS payment_count,
    COALESCE(cogs.cogs_vnd, 0)::bigint AS cogs_vnd,
    COALESCE(cogs.allocation_count, 0)::int AS allocation_count
  FROM branches b
  LEFT JOIN rev ON rev.branch_id = b.id
  LEFT JOIN cogs ON cogs.branch_id = b.id
  WHERE b.deleted_at IS NULL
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
     * Trả mỗi chi nhánh 1 dòng gồm doanh thu thực thu và giá vốn thực xuất trong kỳ
     * `[fromTs, toTs)` (khoảng nửa mở theo giờ Việt Nam UTC+7).
     * @param {{ fromTs: string, toTs: string }} params
     */
    async findBranchPnlRows({ fromTs, toTs }) {
      const pool = requirePool();
      const { rows } = await pool.query(BRANCH_PNL_QUERY, [fromTs, toTs]);
      return rows.map((row) => ({
        branch_id: Number(row.branch_id),
        branch_code: row.branch_code,
        branch_name: row.branch_name,
        branch_status: row.branch_status,
        actual_revenue_vnd: Number(row.actual_revenue_vnd ?? 0),
        payment_count: Number(row.payment_count ?? 0),
        cogs_vnd: Number(row.cogs_vnd ?? 0),
        allocation_count: Number(row.allocation_count ?? 0),
      }));
    },

    /**
     * Đếm mẻ nấu trong kỳ có chi phí nguyên liệu thiếu hoặc <= 0 (phục vụ cảnh báo E4).
     * @param {{ fromYmd: string, toYmd: string }} params
     */
    async countUncostedBatches({ fromYmd, toYmd }) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS count
           FROM production_batches
          WHERE deleted_at IS NULL
            AND cooked_date >= $1::date
            AND cooked_date <= $2::date
            AND (ingredient_cost_vnd IS NULL OR ingredient_cost_vnd <= 0)`,
        [fromYmd, toYmd],
      );
      return Number(rows[0]?.count ?? 0);
    },
  };
}

export default createReportRepository;
