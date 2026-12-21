/**
 * repositories/batch.repository.js — Truy vấn mẻ nấu & lô tồn tủ lạnh (UC-04, UC-06).
 *
 * Chỉ đọc/ghi PostgreSQL; không chứa luật nghiệp vụ, không ném `AppError`.
 * Mọi hàm nhận `client` tùy chọn để chạy trong `withTransaction`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

const SORT_COLUMN_MAP = Object.freeze({
  expires_at: "pb.expires_at",
  cooked_date: "pb.cooked_date",
  batch_code: "pb.batch_code",
});

function buildBatchWhereClause({
  branchIds = null,
  isGlobal = true,
  branchId = null,
  productId = null,
  q = null,
  from,
  to,
}) {
  const conditions = ["pb.deleted_at IS NULL"];
  const params = [];

  params.push(from);
  conditions.push(`pb.cooked_date >= $${params.length}::date`);
  params.push(to);
  conditions.push(`pb.cooked_date <= $${params.length}::date`);

  if (branchId != null) {
    params.push(branchId);
    conditions.push(`pb.branch_id = $${params.length}`);
  } else if (!isGlobal) {
    const numericIds = (branchIds ?? []).map(Number).filter(Number.isInteger);
    if (numericIds.length === 0) return { emptyScope: true, conditions, params };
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
 * Tạo repository mẻ nấu & lô tồn kho.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createBatchRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    /** Chạy callback trong 1 transaction PostgreSQL (BEGIN/COMMIT/ROLLBACK). */
    async withTransaction(fn) {
      const pool = requirePool();
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Bỏ qua lỗi rollback phụ để giữ nguyên lỗi gốc.
        }
        throw err;
      } finally {
        client.release();
      }
    },

    /**
     * Danh sách mẻ nấu có lọc + phân trang (1 truy vấn đếm + 1 truy vấn JOIN, không N+1).
     * @param {{
     *   branchIds?: string[] | null,
     *   isGlobal?: boolean,
     *   branchId?: number | null,
     *   productId?: number | null,
     *   q?: string | null,
     *   from: string,
     *   to: string,
     *   sortBy?: string,
     *   sortDir?: "ASC" | "DESC",
     *   page?: number,
     *   limit?: number,
     * }} params
     * @returns {Promise<{ data: object[], total: number }>}
     */
    async listBatches({
      branchIds = null,
      isGlobal = true,
      branchId = null,
      productId = null,
      q = null,
      from,
      to,
      sortBy = "cooked_date",
      sortDir = "DESC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const { emptyScope, conditions, params } = buildBatchWhereClause({
        branchIds,
        isGlobal,
        branchId,
        productId,
        q,
        from,
        to,
      });
      if (emptyScope) return { data: [], total: 0 };

      const whereSql = conditions.join(" AND ");
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM production_batches pb WHERE ${whereSql}`,
        params,
      );
      const total = countRes.rows[0]?.total ?? 0;
      if (total === 0) return { data: [], total: 0 };

      const orderCol = SORT_COLUMN_MAP[sortBy] ?? "pb.cooked_date";
      const orderDirection = sortDir === "ASC" ? "ASC" : "DESC";
      const offset = (page - 1) * limit;
      const listParams = [...params, limit, offset];

      const listRes = await pool.query(
        `SELECT pb.id,
                pb.branch_id,
                b.code AS branch_code,
                b.name AS branch_name,
                pb.product_id,
                p.name AS product_name,
                p.shelf_life_days,
                pb.created_by_user_id,
                u.full_name AS created_by_name,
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
         LEFT JOIN users u ON u.id = pb.created_by_user_id
         WHERE ${whereSql}
         ORDER BY ${orderCol} ${orderDirection}, pb.id DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );

      return { data: listRes.rows, total };
    },

    /**
     * Lấy chi nhánh chưa xóa mềm theo id.
     * @param {number | string} id
     * @param {import("pg").PoolClient | null} [client]
     */
    async findBranchById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      return rows[0] ?? null;
    },

    /**
     * Lấy sản phẩm chưa xóa mềm theo id (gồm `shelf_life_days`, `status`).
     * @param {number | string} id
     * @param {import("pg").PoolClient | null} [client]
     */
    async findProductById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, name, shelf_life_days, unit_ref_cost_vnd, status
         FROM products
         WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      return rows[0] ?? null;
    },

    /**
     * Sinh mã lô `<BRANCH_CODE>-<YYYYMMDD>-<NN>` an toàn đồng thời bằng advisory lock.
     * @param {string} branchCode
     * @param {string} cookedDateYmd `YYYY-MM-DD`
     * @param {number | string} branchId
     * @param {import("pg").PoolClient | null} [client]
     * @returns {Promise<string>}
     */
    async generateBatchCode(branchCode, cookedDateYmd, branchId, client = null) {
      const runner = client ?? requirePool();
      const lockKey = `batch_code:${branchId}:${cookedDateYmd}`;
      await runner.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lockKey]);

      const prefix = `${branchCode}-${cookedDateYmd.replace(/-/g, "")}-`;
      const { rows } = await runner.query(
        `SELECT COALESCE(MAX(CAST(substring(batch_code FROM '([0-9]+)$') AS int)), 0)::int AS max_seq
         FROM production_batches
         WHERE batch_code LIKE $1`,
        [`${prefix}%`],
      );
      const nextSeq = (rows[0]?.max_seq ?? 0) + 1;
      return `${prefix}${String(nextSeq).padStart(2, "0")}`;
    },

    /**
     * Chèn dòng `production_batches` và trả bản ghi vừa tạo.
     * @param {{
     *   branchId: number | string,
     *   productId: number | string,
     *   createdByUserId: number | string,
     *   batchCode: string,
     *   cookedDate: string,
     *   expiresAt: string,
     *   initialQuantity: number,
     *   remainingQuantity: number,
     *   ingredientCostVnd: number,
     *   unitActualCostVnd: number,
     *   fundingSource: string,
     *   purchaseNote: string | null,
     * }} payload
     * @param {import("pg").PoolClient | null} [client]
     */
    async insertBatch(payload, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO production_batches (
           branch_id, product_id, created_by_user_id, batch_code,
           cooked_date, expires_at, initial_quantity, remaining_quantity,
           ingredient_cost_vnd, unit_actual_cost_vnd, funding_source, purchase_note
         ) VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10,$11,$12)
         RETURNING id, branch_id, product_id, created_by_user_id, batch_code,
                   TO_CHAR(cooked_date, 'YYYY-MM-DD') AS cooked_date, expires_at,
                   initial_quantity, remaining_quantity, ingredient_cost_vnd,
                   unit_actual_cost_vnd, funding_source, purchase_note,
                   created_at, updated_at`,
        [
          payload.branchId,
          payload.productId,
          payload.createdByUserId,
          payload.batchCode,
          payload.cookedDate,
          payload.expiresAt,
          payload.initialQuantity,
          payload.remainingQuantity,
          payload.ingredientCostVnd,
          payload.unitActualCostVnd,
          payload.fundingSource,
          payload.purchaseNote,
        ],
      );
      return rows[0] ?? null;
    },
  };
}

export default createBatchRepository;
