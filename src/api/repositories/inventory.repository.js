/**
 * repositories/inventory.repository.js — Truy vấn tồn kho tủ lạnh FEFO UC-06 (`GET /api/inventory/batches`).
 *
 * Chỉ đọc PostgreSQL; không chứa luật nghiệp vụ, không ném `AppError`.
 * Chống N+1: chỉ tối đa 3 câu SQL độc lập (summary, count, danh sách JOIN branches + products).
 */

import { getPool } from "../db/pool.js";

const SORT_COLUMN_MAP = Object.freeze({
  expires_at: "pb.expires_at",
  batch_code: "pb.batch_code",
});

const EMPTY_SUMMARY = Object.freeze({
  available_quantity: 0,
  expiring_soon_quantity: 0,
  expired_quantity: 0,
});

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

/**
 * Dựng mệnh đề WHERE chung (phạm vi chi nhánh, sản phẩm, từ khóa, khoảng `expires_at` UTC+7).
 * @param {{
 *   branchIds?: string[] | null,
 *   isGlobal?: boolean,
 *   branchId?: number | null,
 *   productId?: number | null,
 *   q?: string | null,
 *   fromIso: string,
 *   toExclusiveIso: string,
 * }} params
 */
function buildBaseWhere({
  branchIds = null,
  isGlobal = true,
  branchId = null,
  productId = null,
  q = null,
  fromIso,
  toExclusiveIso,
}) {
  const conditions = ["pb.deleted_at IS NULL"];
  const params = [];

  params.push(fromIso);
  conditions.push(`pb.expires_at >= $${params.length}::timestamptz`);
  params.push(toExclusiveIso);
  conditions.push(`pb.expires_at < $${params.length}::timestamptz`);

  if (branchId != null) {
    params.push(branchId);
    conditions.push(`pb.branch_id = $${params.length}`);
  } else if (!isGlobal) {
    const numericIds = (branchIds ?? []).map(Number).filter(Number.isInteger);
    if (numericIds.length === 0) {
      return { emptyScope: true, conditions, params };
    }
    params.push(numericIds);
    conditions.push(`pb.branch_id = ANY($${params.length}::bigint[])`);
  }

  if (productId != null) {
    params.push(productId);
    conditions.push(`pb.product_id = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`pb.batch_code ILIKE $${params.length}`);
  }

  return { emptyScope: false, conditions, params };
}

/**
 * Dựng điều kiện lọc trạng thái hạn dùng (`CON_HAN`, `SAP_HET_HAN`, `DA_QUA_HAN`).
 * Ngày lịch tính theo `Asia/Ho_Chi_Minh` khớp `classifyExpiryStatus` trong service.
 * @param {string[] | null} statuses
 * @returns {string | null}
 */
function buildStatusClause(statuses) {
  if (!Array.isArray(statuses) || statuses.length === 0) return null;

  const clauses = [];
  for (const status of statuses) {
    if (status === "DA_QUA_HAN") {
      clauses.push("pb.expires_at <= NOW()");
    } else if (status === "SAP_HET_HAN") {
      clauses.push(
        `(pb.expires_at > NOW() AND ((pb.expires_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) <= p.expiring_soon_days)`,
      );
    } else if (status === "CON_HAN") {
      clauses.push(
        `(pb.expires_at > NOW() AND ((pb.expires_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) > p.expiring_soon_days)`,
      );
    }
  }

  return clauses.length > 0 ? `(${clauses.join(" OR ")})` : null;
}

/**
 * Truy vấn tổng hợp `summary` toàn tủ (không lọc theo chip `status` để 3 thẻ KPI ổn định).
 * @param {import("pg").Pool} pool
 * @param {string} whereSql
 * @param {unknown[]} params
 */
async function querySummary(pool, whereSql, params) {
  const { rows } = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN pb.expires_at > NOW() THEN pb.remaining_quantity ELSE 0 END), 0)::int AS available_quantity,
       COALESCE(SUM(CASE WHEN pb.expires_at > NOW()
         AND ((pb.expires_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) <= p.expiring_soon_days
         THEN pb.remaining_quantity ELSE 0 END), 0)::int AS expiring_soon_quantity,
       COALESCE(SUM(CASE WHEN pb.expires_at <= NOW() THEN pb.remaining_quantity ELSE 0 END), 0)::int AS expired_quantity
     FROM production_batches pb
     JOIN products p ON p.id = pb.product_id
     WHERE ${whereSql}`,
    params,
  );
  return rows[0] ?? { ...EMPTY_SUMMARY };
}

/**
 * Tạo repository tồn kho tủ lạnh FEFO.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createInventoryRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    /**
     * Danh sách lô tồn kho FEFO kèm `summary` (không N+1, không ghi DB).
     * @param {{
     *   branchIds?: string[] | null,
     *   isGlobal?: boolean,
     *   branchId?: number | null,
     *   productId?: number | null,
     *   statuses?: string[] | null,
     *   includeEmpty?: boolean,
     *   q?: string | null,
     *   fromIso: string,
     *   toExclusiveIso: string,
     *   sortBy?: string,
     *   sortDir?: "ASC" | "DESC",
     *   page?: number,
     *   limit?: number,
     * }} params
     * @returns {Promise<{ data: object[], total: number, summary: { available_quantity: number, expiring_soon_quantity: number, expired_quantity: number } }>}
     */
    async listInventoryBatches({
      branchIds = null,
      isGlobal = true,
      branchId = null,
      productId = null,
      statuses = null,
      includeEmpty = false,
      q = null,
      fromIso,
      toExclusiveIso,
      sortBy = "expires_at",
      sortDir = "ASC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const base = buildBaseWhere({
        branchIds,
        isGlobal,
        branchId,
        productId,
        q,
        fromIso,
        toExclusiveIso,
      });
      if (base.emptyScope) {
        return { data: [], total: 0, summary: { ...EMPTY_SUMMARY } };
      }

      const baseWhereSql = base.conditions.join(" AND ");
      const summary = await querySummary(pool, baseWhereSql, base.params);

      const listConditions = [...base.conditions];
      if (!includeEmpty) listConditions.push("pb.remaining_quantity > 0");
      const statusClause = buildStatusClause(statuses);
      if (statusClause) listConditions.push(statusClause);

      const listWhereSql = listConditions.join(" AND ");
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM production_batches pb
         JOIN products p ON p.id = pb.product_id
         WHERE ${listWhereSql}`,
        base.params,
      );
      const total = countRes.rows[0]?.total ?? 0;
      if (total === 0) return { data: [], total: 0, summary };

      const orderCol = SORT_COLUMN_MAP[sortBy] ?? "pb.expires_at";
      const orderDirection = sortDir === "DESC" ? "DESC" : "ASC";
      const offset = (page - 1) * limit;
      const listParams = [...base.params, limit, offset];

      const listRes = await pool.query(
        `SELECT pb.id,
                pb.branch_id,
                b.code AS branch_code,
                b.name AS branch_name,
                pb.product_id,
                p.name AS product_name,
                p.shelf_life_days,
                p.expiring_soon_days,
                pb.batch_code,
                TO_CHAR(pb.cooked_date, 'YYYY-MM-DD') AS cooked_date,
                pb.expires_at,
                pb.initial_quantity,
                pb.remaining_quantity,
                pb.ingredient_cost_vnd,
                pb.unit_actual_cost_vnd,
                pb.funding_source,
                pb.purchase_note,
                pb.created_at,
                pb.updated_at
         FROM production_batches pb
         JOIN branches b ON b.id = pb.branch_id
         JOIN products p ON p.id = pb.product_id
         WHERE ${listWhereSql}
         ORDER BY ${orderCol} ${orderDirection}, pb.id ASC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );

      return { data: listRes.rows, total, summary };
    },
  };
}

export default createInventoryRepository;
