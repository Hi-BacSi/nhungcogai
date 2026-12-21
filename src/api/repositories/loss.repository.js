/**
 * repositories/loss.repository.js — Truy vấn hao hụt & xuất không thu tiền (UC-07, v1.1).
 *
 * Chỉ đọc/ghi PostgreSQL; không chứa luật nghiệp vụ, không ném `AppError`.
 * Mọi hàm nhận `client` tùy chọn để chạy trong `withTransaction`.
 */

import { getPool } from "../db/pool.js";

const SORT_COLUMN_MAP = Object.freeze({
  recorded_at: "il.recorded_at",
  quantity: "il.quantity",
  total_loss_value_vnd: "il.total_loss_value_vnd",
});

const EMPTY_SUMMARY = Object.freeze({
  total_quantity: 0,
  total_loss_value_vnd: 0,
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

function buildListWhere({
  branchIds = null,
  isGlobal = true,
  branchId = null,
  reasonCode = null,
  q = null,
  fromIso,
  toExclusiveIso,
}) {
  const conditions = ["il.deleted_at IS NULL"];
  const params = [];

  params.push(fromIso);
  conditions.push(`il.recorded_at >= $${params.length}::timestamptz`);
  params.push(toExclusiveIso);
  conditions.push(`il.recorded_at < $${params.length}::timestamptz`);

  if (branchId != null) {
    params.push(branchId);
    conditions.push(`il.branch_id = $${params.length}`);
  } else if (!isGlobal) {
    const numericIds = (branchIds ?? []).map(Number).filter(Number.isInteger);
    if (numericIds.length === 0) {
      return { emptyScope: true, conditions, params };
    }
    params.push(numericIds);
    conditions.push(`il.branch_id = ANY($${params.length}::bigint[])`);
  }

  if (reasonCode) {
    params.push(reasonCode);
    conditions.push(`il.reason_code = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`pb.batch_code ILIKE $${params.length}`);
  }

  return { emptyScope: false, conditions, params };
}

const SELECT_LOSS_COLUMNS = `
  il.id,
  il.branch_id,
  b.code AS branch_code,
  b.name AS branch_name,
  il.production_batch_id,
  pb.batch_code,
  il.product_id,
  p.name AS product_name,
  il.recorded_by_user_id,
  u.full_name AS recorded_by_name,
  il.adjustment_of_loss_id,
  il.quantity,
  il.reason_code,
  il.unit_actual_cost_vnd,
  il.total_loss_value_vnd,
  il.note,
  il.recorded_at,
  il.created_at
`;

/**
 * Tạo repository hao hụt.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createLossRepository(deps = {}) {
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
     * Danh sách hao hụt kèm tổng hợp `summary` (không N+1).
     */
    async listLosses({
      branchIds = null,
      isGlobal = true,
      branchId = null,
      reasonCode = null,
      q = null,
      fromIso,
      toExclusiveIso,
      sortBy = "recorded_at",
      sortDir = "DESC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const base = buildListWhere({
        branchIds,
        isGlobal,
        branchId,
        reasonCode,
        q,
        fromIso,
        toExclusiveIso,
      });

      if (base.emptyScope) {
        return { data: [], total: 0, summary: { ...EMPTY_SUMMARY } };
      }

      const whereSql = `WHERE ${base.conditions.join(" AND ")}`;
      const sortCol = SORT_COLUMN_MAP[sortBy] ?? "il.recorded_at";
      const dir = sortDir === "ASC" ? "ASC" : "DESC";
      const offset = (page - 1) * limit;

      const countSql = `
        SELECT COUNT(*)::int AS total,
               COALESCE(SUM(il.quantity), 0)::int AS total_quantity,
               COALESCE(SUM(il.total_loss_value_vnd), 0)::int AS total_loss_value_vnd
        FROM inventory_losses il
        JOIN production_batches pb ON pb.id = il.production_batch_id
        ${whereSql}
      `;
      const listParams = [...base.params, limit, offset];
      const listSql = `
        SELECT ${SELECT_LOSS_COLUMNS}
        FROM inventory_losses il
        JOIN production_batches pb ON pb.id = il.production_batch_id
        JOIN branches b ON b.id = il.branch_id
        JOIN products p ON p.id = il.product_id
        JOIN users u ON u.id = il.recorded_by_user_id
        ${whereSql}
        ORDER BY ${sortCol} ${dir}, il.id DESC
        LIMIT $${base.params.length + 1}
        OFFSET $${base.params.length + 2}
      `;

      const [countRes, listRes] = await Promise.all([
        pool.query(countSql, base.params),
        pool.query(listSql, listParams),
      ]);
      const countRow = countRes.rows[0] ?? { total: 0, ...EMPTY_SUMMARY };
      return {
        data: listRes.rows,
        total: countRow.total,
        summary: {
          total_quantity: countRow.total_quantity,
          total_loss_value_vnd: countRow.total_loss_value_vnd,
        },
      };
    },

    /**
     * Tìm bản ghi hao hụt theo id (chưa xóa mềm).
     */
    async findLossById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT il.id, il.branch_id, il.production_batch_id, il.product_id,
                il.recorded_by_user_id, il.adjustment_of_loss_id, il.quantity,
                il.reason_code, il.unit_actual_cost_vnd, il.total_loss_value_vnd,
                il.note, il.recorded_at, pb.batch_code
         FROM inventory_losses il
         JOIN production_batches pb ON pb.id = il.production_batch_id
         WHERE il.id = $1 AND il.deleted_at IS NULL`,
        [id],
      );
      return rows[0] ?? null;
    },

    /**
     * Tổng số hộp hiện tại của nhóm bản ghi gốc + các bút toán điều chỉnh của nó.
     */
    async sumLossGroupQuantity(originalLossId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT COALESCE(SUM(quantity), 0)::int AS net_quantity
         FROM inventory_losses
         WHERE deleted_at IS NULL AND (id = $1 OR adjustment_of_loss_id = $1)`,
        [originalLossId],
      );
      return rows[0]?.net_quantity ?? 0;
    },

    /**
     * Khóa dòng lô và đọc trạng thái tồn hiện tại (`SELECT ... FOR UPDATE`).
     */
    async findBatchForUpdate(batchId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, branch_id, product_id, batch_code, initial_quantity,
                remaining_quantity, unit_actual_cost_vnd, expires_at
         FROM production_batches
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [batchId],
      );
      return rows[0] ?? null;
    },

    /**
     * Cập nhật số hộp còn lại của lô trong cùng transaction.
     */
    async updateBatchRemaining(batchId, newRemaining, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE production_batches
         SET remaining_quantity = $2, updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, remaining_quantity`,
        [batchId, newRemaining],
      );
      return rows[0] ?? null;
    },

    /**
     * Chèn bản ghi hao hụt gốc hoặc bút toán điều chỉnh mới.
     */
    async insertLoss(row, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO inventory_losses (
           branch_id, production_batch_id, product_id, recorded_by_user_id,
           adjustment_of_loss_id, quantity, reason_code, unit_actual_cost_vnd, note
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, branch_id, production_batch_id, product_id,
                   recorded_by_user_id, adjustment_of_loss_id, quantity,
                   reason_code, unit_actual_cost_vnd, total_loss_value_vnd,
                   note, recorded_at, created_at`,
        [
          row.branchId,
          row.productionBatchId,
          row.productId,
          row.recordedByUserId,
          row.adjustmentOfLossId ?? null,
          row.quantity,
          row.reasonCode,
          row.unitActualCostVnd,
          row.note ?? null,
        ],
      );
      return rows[0] ?? null;
    },
  };
}

export default createLossRepository;
