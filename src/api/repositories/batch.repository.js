/**
 * repositories/batch.repository.js — Truy vấn mẻ nấu & lô tồn tủ lạnh (UC-04, UC-06, v1.7 RECIPE).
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
     * Kèm snapshot nguyên liệu/lô xuất FIFO (`production_batch_ingredients`).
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
                pb.recipe_id,
                pb.ingredient_cost_source,
                COALESCE((
                  SELECT json_agg(json_build_object(
                    'ingredient_id', i.id,
                    'ingredient_name', i.name,
                    'unit', i.unit,
                    'ingredient_receipt_id', pbi.ingredient_receipt_id,
                    'receipt_code', r.receipt_code,
                    'received_date', TO_CHAR(r.received_date, 'YYYY-MM-DD'),
                    'quantity_used', pbi.quantity_used::float8,
                    'unit_cost_vnd', pbi.unit_cost_vnd,
                    'total_cost_vnd', pbi.total_cost_vnd
                  ) ORDER BY pbi.id ASC)
                  FROM production_batch_ingredients pbi
                  JOIN ingredients i ON i.id = pbi.ingredient_id
                  JOIN ingredient_receipts r ON r.id = pbi.ingredient_receipt_id
                  WHERE pbi.production_batch_id = pb.id AND pbi.deleted_at IS NULL
                ), '[]'::json) AS ingredients,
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
     */
    async insertBatch(payload, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO production_batches (
           branch_id, product_id, created_by_user_id, batch_code,
           cooked_date, expires_at, initial_quantity, remaining_quantity,
           ingredient_cost_vnd, unit_actual_cost_vnd, funding_source, purchase_note,
           recipe_id, ingredient_cost_source
         ) VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING id, branch_id, product_id, created_by_user_id, batch_code,
                   TO_CHAR(cooked_date, 'YYYY-MM-DD') AS cooked_date, expires_at,
                   initial_quantity, remaining_quantity, ingredient_cost_vnd,
                   unit_actual_cost_vnd, funding_source, purchase_note,
                   recipe_id, ingredient_cost_source, created_at, updated_at`,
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
          payload.recipeId ?? null,
          payload.ingredientCostSource ?? "MANUAL",
        ],
      );
      return rows[0] ?? null;
    },

    /**
     * Tìm định mức active theo `(branch_id, product_id)` hoặc theo id (nếu truyền `recipeId`).
     */
    async findActiveRecipe(branchId, productId, { recipeId = null } = {}, client = null) {
      const runner = client ?? requirePool();
      const params = [branchId, productId];
      let where = "r.branch_id = $1 AND r.product_id = $2 AND r.is_active = true AND r.deleted_at IS NULL";
      if (recipeId != null) {
        params.push(recipeId);
        where += ` AND r.id = $${params.length}`;
      }
      const { rows } = await runner.query(
        `SELECT r.id, r.name, r.standard_output_quantity,
                COALESCE(
                  json_agg(json_build_object(
                    'ingredient_id', i.id,
                    'ingredient_code', i.code,
                    'ingredient_name', i.name,
                    'unit', i.unit,
                    'quantity_per_batch', ri.quantity_per_batch::float8
                  ) ORDER BY i.name ASC, ri.id ASC) FILTER (WHERE ri.id IS NOT NULL),
                  '[]'::json
                ) AS items
         FROM product_recipes r
         LEFT JOIN recipe_items ri ON ri.recipe_id = r.id AND ri.deleted_at IS NULL
         LEFT JOIN ingredients i ON i.id = ri.ingredient_id AND i.deleted_at IS NULL
         WHERE ${where}
         GROUP BY r.id
         LIMIT 1`,
        params,
      );
      return rows[0] ?? null;
    },

    /**
     * Khóa các lô còn tồn của danh sách nguyên liệu theo FIFO `FOR UPDATE` trong 1 truy vấn duy nhất.
     */
    async findReceiptsForUpdateByIngredients({ branchId, ingredientIds }, client) {
      if (!ingredientIds.length) return [];
      const { rows } = await client.query(
        `SELECT id, ingredient_id, receipt_code, TO_CHAR(received_date, 'YYYY-MM-DD') AS received_date,
                remaining_quantity::float8 AS remaining_quantity, unit_cost_vnd
         FROM ingredient_receipts
         WHERE branch_id = $1
           AND ingredient_id = ANY($2::bigint[])
           AND deleted_at IS NULL
           AND remaining_quantity > 0
         ORDER BY ingredient_id ASC, received_date ASC, created_at ASC, id ASC
         FOR UPDATE`,
        [branchId, ingredientIds],
      );
      return rows.map((r) => ({
        ...r,
        id: Number(r.id),
        ingredient_id: Number(r.ingredient_id),
        remaining_quantity: Number(r.remaining_quantity),
        unit_cost_vnd: Number(r.unit_cost_vnd),
      }));
    },

    /** Tổng tồn khả dụng theo từng nguyên liệu (dùng cho preview, không khóa). */
    async getOnHandByIngredients(branchId, ingredientIds, client = null) {
      if (!ingredientIds.length) return new Map();
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT ingredient_id, COALESCE(SUM(remaining_quantity), 0)::float8 AS on_hand
         FROM ingredient_receipts
         WHERE branch_id = $1 AND deleted_at IS NULL AND remaining_quantity > 0
           AND ingredient_id = ANY($2::bigint[])
         GROUP BY ingredient_id`,
        [branchId, ingredientIds],
      );
      return new Map(rows.map((r) => [Number(r.ingredient_id), Number(r.on_hand)]));
    },

    /** Cập nhật `remaining_quantity` hàng loạt bằng `UNNEST`. */
    async updateReceiptRemainingBatch(updates, client) {
      if (!updates.length) return;
      await client.query(
        `UPDATE ingredient_receipts r
            SET remaining_quantity = x.remaining_quantity, updated_at = NOW()
           FROM UNNEST($1::bigint[], $2::numeric[]) AS x(id, remaining_quantity)
          WHERE r.id = x.id`,
        [updates.map((u) => u.id), updates.map((u) => u.remainingQuantity)],
      );
    },

    /** Chèn hàng loạt snapshot `production_batch_ingredients` bằng `UNNEST`. */
    async insertBatchIngredients(rows, client) {
      if (!rows.length) return [];
      const { rows: inserted } = await client.query(
        `INSERT INTO production_batch_ingredients (
           production_batch_id, ingredient_id, ingredient_receipt_id, recipe_id,
           quantity_used, unit_cost_vnd, total_cost_vnd
         )
         SELECT x.production_batch_id, x.ingredient_id, x.ingredient_receipt_id, x.recipe_id,
                x.quantity_used, x.unit_cost_vnd, x.total_cost_vnd
         FROM UNNEST(
           $1::bigint[], $2::bigint[], $3::bigint[], $4::bigint[],
           $5::numeric[], $6::integer[], $7::integer[]
         ) AS x(
           production_batch_id, ingredient_id, ingredient_receipt_id, recipe_id,
           quantity_used, unit_cost_vnd, total_cost_vnd
         )
         RETURNING id, production_batch_id, ingredient_id, ingredient_receipt_id, recipe_id,
                   quantity_used::float8 AS quantity_used, unit_cost_vnd, total_cost_vnd`,
        [
          rows.map((r) => r.productionBatchId),
          rows.map((r) => r.ingredientId),
          rows.map((r) => r.ingredientReceiptId),
          rows.map((r) => r.recipeId ?? null),
          rows.map((r) => r.quantityUsed),
          rows.map((r) => r.unitCostVnd),
          rows.map((r) => r.totalCostVnd),
        ],
      );
      return inserted;
    },

    /** Chèn hàng loạt `ingredient_stock_movements` loại `ISSUE_BATCH` bằng `UNNEST`. */
    async insertStockMovements(rows, client) {
      if (!rows.length) return [];
      const { rows: inserted } = await client.query(
        `INSERT INTO ingredient_stock_movements (
           branch_id, ingredient_id, ingredient_receipt_id, production_batch_id,
           created_by_user_id, movement_type, quantity_delta, unit_cost_vnd,
           total_value_vnd, reason_code, note
         )
         SELECT x.branch_id, x.ingredient_id, x.ingredient_receipt_id, x.production_batch_id,
                x.created_by_user_id, x.movement_type, x.quantity_delta, x.unit_cost_vnd,
                x.total_value_vnd, x.reason_code, x.note
         FROM UNNEST(
           $1::bigint[], $2::bigint[], $3::bigint[], $4::bigint[], $5::bigint[],
           $6::text[], $7::numeric[], $8::integer[], $9::integer[], $10::text[], $11::text[]
         ) AS x(
           branch_id, ingredient_id, ingredient_receipt_id, production_batch_id,
           created_by_user_id, movement_type, quantity_delta, unit_cost_vnd,
           total_value_vnd, reason_code, note
         )
         RETURNING id, branch_id, ingredient_id, ingredient_receipt_id, production_batch_id,
                   created_by_user_id, movement_type,
                   quantity_delta::float8 AS quantity_delta, unit_cost_vnd,
                   total_value_vnd, reason_code, note, occurred_at, created_at`,
        [
          rows.map((r) => r.branchId),
          rows.map((r) => r.ingredientId),
          rows.map((r) => r.ingredientReceiptId),
          rows.map((r) => r.productionBatchId),
          rows.map((r) => r.createdByUserId),
          rows.map((r) => r.movementType),
          rows.map((r) => r.quantityDelta),
          rows.map((r) => r.unitCostVnd),
          rows.map((r) => r.totalValueVnd),
          rows.map((r) => r.reasonCode ?? null),
          rows.map((r) => r.note ?? null),
        ],
      );
      return inserted;
    },
  };
}

export default createBatchRepository;
