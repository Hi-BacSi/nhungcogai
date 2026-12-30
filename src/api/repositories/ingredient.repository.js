/**
 * repositories/ingredient.repository.js — Truy vấn kho nguyên liệu (UC-38, SCR-19).
 *
 * Chỉ đọc/ghi CSDL; luôn nhận `client` tùy chọn để chạy chung transaction với service.
 * Các thao tác nhiều dòng dùng `UNNEST` thay vì chèn/cập nhật trong vòng lặp.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

function mapIngredient(row) {
  if (!row) return null;
  return {
    ...row,
    id: Number(row.id),
    is_active: Boolean(row.is_active),
  };
}

function mapReceipt(row) {
  if (!row) return null;
  return {
    ...row,
    id: Number(row.id),
    branch_id: Number(row.branch_id),
    ingredient_id: Number(row.ingredient_id),
    created_by_user_id: Number(row.created_by_user_id),
    quantity_received: Number(row.quantity_received),
    remaining_quantity: Number(row.remaining_quantity),
    unit_cost_vnd: Number(row.unit_cost_vnd),
    total_cost_vnd: Number(row.total_cost_vnd),
    is_within_edit_window:
      row.is_within_edit_window === undefined ? undefined : Boolean(row.is_within_edit_window),
  };
}

function mapMovement(row) {
  if (!row) return null;
  return {
    ...row,
    id: Number(row.id),
    branch_id: Number(row.branch_id),
    ingredient_id: Number(row.ingredient_id),
    ingredient_receipt_id:
      row.ingredient_receipt_id == null ? null : Number(row.ingredient_receipt_id),
    created_by_user_id: Number(row.created_by_user_id),
    quantity_delta: Number(row.quantity_delta),
    unit_cost_vnd: Number(row.unit_cost_vnd),
    total_value_vnd: Number(row.total_value_vnd),
  };
}

function appendScope(conditions, params, column, { branchId, isGlobal, branchIds }) {
  if (branchId != null) {
    params.push(Number(branchId));
    conditions.push(`${column} = $${params.length}`);
  } else if (!isGlobal) {
    const ids = (branchIds ?? []).map(Number).filter((n) => Number.isInteger(n));
    if (ids.length === 0) return false;
    params.push(ids);
    conditions.push(`${column} = ANY($${params.length}::bigint[])`);
  }
  return true;
}

function buildUpdateSet(patch) {
  const fields = [];
  const params = [];
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    params.push(value);
    fields.push(`${key} = $${params.length}`);
  }
  return { fields, params };
}

const RECEIPT_SELECT = `
  SELECT r.id, r.branch_id, b.code AS branch_code, b.name AS branch_name,
         r.ingredient_id, i.code AS ingredient_code, i.name AS ingredient_name,
         i.unit, r.created_by_user_id, u.full_name AS created_by_name,
         r.receipt_code, r.received_date,
         r.quantity_received::float8 AS quantity_received,
         r.remaining_quantity::float8 AS remaining_quantity,
         r.unit_cost_vnd, r.total_cost_vnd, r.funding_source,
         r.payment_channel, r.note, r.created_at,
         (NOW() - r.created_at <= INTERVAL '60 minutes') AS is_within_edit_window
  FROM ingredient_receipts r
  JOIN branches b ON b.id = r.branch_id
  JOIN ingredients i ON i.id = r.ingredient_id
  JOIN users u ON u.id = r.created_by_user_id`;

export function createIngredientRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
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
          // Giữ lỗi gốc nếu rollback thất bại.
        }
        throw err;
      } finally {
        client.release();
      }
    },

    async findBranchById(branchId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        "SELECT id, code, name, status FROM branches WHERE id = $1 AND deleted_at IS NULL",
        [branchId],
      );
      return rows[0] ?? null;
    },

    async listIngredients({ q = null, isActive = null, page = 1, limit = 20 }) {
      const pool = requirePool();
      const conditions = ["deleted_at IS NULL"];
      const params = [];
      if (isActive != null) {
        params.push(isActive);
        conditions.push(`is_active = $${params.length}`);
      }
      if (q) {
        params.push(`%${q}%`);
        conditions.push(`(name ILIKE $${params.length} OR code ILIKE $${params.length})`);
      }
      const whereSql = conditions.join(" AND ");
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM ingredients WHERE ${whereSql}`,
        params,
      );
      const offset = (page - 1) * limit;
      const listParams = [...params, limit, offset];
      const { rows } = await pool.query(
        `SELECT id, code, name, unit, is_active, created_at, updated_at
         FROM ingredients WHERE ${whereSql}
         ORDER BY name ASC, id ASC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );
      return { data: rows.map(mapIngredient), total: countRes.rows[0]?.total ?? 0 };
    },

    async findIngredientById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, unit, is_active, created_at, updated_at
         FROM ingredients WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      return mapIngredient(rows[0]);
    },

    async insertIngredient({ code, name, unit }, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO ingredients (code, name, unit, is_active)
         VALUES ($1, $2, $3, true)
         RETURNING id, code, name, unit, is_active, created_at, updated_at`,
        [code, name, unit],
      );
      return mapIngredient(rows[0]);
    },

    async updateIngredient(id, patch, client = null) {
      const runner = client ?? requirePool();
      const { fields, params } = buildUpdateSet(patch);
      fields.push("updated_at = NOW()");
      params.push(id);
      const { rows } = await runner.query(
        `UPDATE ingredients SET ${fields.join(", ")}
         WHERE id = $${params.length} AND deleted_at IS NULL
         RETURNING id, code, name, unit, is_active, created_at, updated_at`,
        params,
      );
      return mapIngredient(rows[0]);
    },

    async listReceipts({
      branchId = null,
      isGlobal = true,
      branchIds = [],
      ingredientId = null,
      fromDate = null,
      toDate = null,
      sortBy = "received_date",
      sortDir = "DESC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const conditions = ["r.deleted_at IS NULL"];
      const params = [];
      if (!appendScope(conditions, params, "r.branch_id", { branchId, isGlobal, branchIds })) {
        return { data: [], total: 0 };
      }
      if (ingredientId != null) {
        params.push(Number(ingredientId));
        conditions.push(`r.ingredient_id = $${params.length}`);
      }
      if (fromDate) {
        params.push(fromDate);
        conditions.push(`r.received_date >= $${params.length}::date`);
      }
      if (toDate) {
        params.push(toDate);
        conditions.push(`r.received_date <= $${params.length}::date`);
      }
      const whereSql = conditions.join(" AND ");
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM ingredient_receipts r WHERE ${whereSql}`,
        params,
      );
      const sortCol = sortBy === "unit_cost_vnd" ? "r.unit_cost_vnd" : "r.received_date";
      const dir = sortDir === "ASC" ? "ASC" : "DESC";
      const offset = (page - 1) * limit;
      const listParams = [...params, limit, offset];
      const { rows } = await pool.query(
        `${RECEIPT_SELECT}
         WHERE ${whereSql}
         ORDER BY ${sortCol} ${dir}, r.created_at DESC, r.id DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );
      return { data: rows.map(mapReceipt), total: countRes.rows[0]?.total ?? 0 };
    },

    async countReceiptPrefix(prefix, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT COUNT(*)::int AS cnt FROM ingredient_receipts
         WHERE receipt_code LIKE $1 || '%' AND deleted_at IS NULL`,
        [prefix],
      );
      return rows[0]?.cnt ?? 0;
    },

    async insertReceipt(row, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO ingredient_receipts (
           branch_id, ingredient_id, created_by_user_id, receipt_code, received_date,
           quantity_received, remaining_quantity, unit_cost_vnd, total_cost_vnd,
           funding_source, payment_channel, note
         ) VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,$10,$11)
         RETURNING id`,
        [
          row.branchId,
          row.ingredientId,
          row.createdByUserId,
          row.receiptCode,
          row.receivedDate,
          row.quantityReceived,
          row.unitCostVnd,
          row.totalCostVnd,
          row.fundingSource,
          row.paymentChannel,
          row.note ?? null,
        ],
      );
      return rows[0].id;
    },

    async findReceiptById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(`${RECEIPT_SELECT} WHERE r.id = $1`, [id]);
      return mapReceipt(rows[0]);
    },

    async findReceiptByIdForUpdate(id, client) {
      const { rows } = await client.query(
        `SELECT id, branch_id, ingredient_id, created_by_user_id, receipt_code, received_date,
                quantity_received::float8 AS quantity_received,
                remaining_quantity::float8 AS remaining_quantity,
                unit_cost_vnd, total_cost_vnd, funding_source, payment_channel, note, created_at,
                (NOW() - created_at <= INTERVAL '60 minutes') AS is_within_edit_window
         FROM ingredient_receipts
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [id],
      );
      return mapReceipt(rows[0]);
    },

    async hasReceiptUsage(receiptId, client) {
      const { rows } = await client.query(
        `SELECT (
           EXISTS (SELECT 1 FROM production_batch_ingredients
                   WHERE ingredient_receipt_id = $1 AND deleted_at IS NULL)
           OR EXISTS (SELECT 1 FROM ingredient_stock_movements
                      WHERE ingredient_receipt_id = $1
                        AND deleted_at IS NULL
                        AND (movement_type = 'ISSUE_BATCH'
                             OR (movement_type = 'ADJUSTMENT'
                                 AND COALESCE(reason_code, '') NOT IN ('RECEIPT_UPDATED', 'RECEIPT_DELETED'))))
         ) AS used`,
        [receiptId],
      );
      return Boolean(rows[0]?.used);
    },

    async updateReceipt(id, patch, client) {
      const { fields, params } = buildUpdateSet(patch);
      fields.push("updated_at = NOW()");
      params.push(id);
      const { rows } = await client.query(
        `UPDATE ingredient_receipts SET ${fields.join(", ")}
         WHERE id = $${params.length} AND deleted_at IS NULL
         RETURNING id`,
        params,
      );
      return rows[0]?.id ? Number(rows[0].id) : null;
    },

    async softDeleteReceipt(id, client) {
      const { rows } = await client.query(
        `UPDATE ingredient_receipts
         SET deleted_at = NOW(), remaining_quantity = 0, updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id`,
        [id],
      );
      return rows[0]?.id ? Number(rows[0].id) : null;
    },

    async findReceiptsForUpdate({ branchId, ingredientId, receiptId = null }, client) {
      const conditions = [
        "branch_id = $1",
        "ingredient_id = $2",
        "deleted_at IS NULL",
        "remaining_quantity > 0",
      ];
      const params = [branchId, ingredientId];
      if (receiptId != null) {
        params.push(receiptId);
        conditions.push(`id = $${params.length}`);
      }
      const { rows } = await client.query(
        `SELECT id, branch_id, ingredient_id, receipt_code, received_date,
                quantity_received::float8 AS quantity_received,
                remaining_quantity::float8 AS remaining_quantity, unit_cost_vnd
         FROM ingredient_receipts
         WHERE ${conditions.join(" AND ")}
         ORDER BY received_date ASC, created_at ASC, id ASC
         FOR UPDATE`,
        params,
      );
      return rows.map((r) => ({
        ...r,
        id: Number(r.id),
        branch_id: Number(r.branch_id),
        ingredient_id: Number(r.ingredient_id),
        quantity_received: Number(r.quantity_received),
        remaining_quantity: Number(r.remaining_quantity),
        unit_cost_vnd: Number(r.unit_cost_vnd),
      }));
    },

    async findLatestUnitCost(branchId, ingredientId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT unit_cost_vnd FROM ingredient_receipts
         WHERE branch_id = $1 AND ingredient_id = $2 AND deleted_at IS NULL
         ORDER BY received_date DESC, created_at DESC, id DESC LIMIT 1`,
        [branchId, ingredientId],
      );
      return rows[0]?.unit_cost_vnd ?? null;
    },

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

    async insertMovements(rows, client) {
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
          rows.map((r) => r.ingredientReceiptId ?? null),
          rows.map((r) => r.productionBatchId ?? null),
          rows.map((r) => r.createdByUserId),
          rows.map((r) => r.movementType),
          rows.map((r) => r.quantityDelta),
          rows.map((r) => r.unitCostVnd),
          rows.map((r) => r.totalValueVnd),
          rows.map((r) => r.reasonCode ?? null),
          rows.map((r) => r.note ?? null),
        ],
      );
      return inserted.map(mapMovement);
    },

    async listStockRows({ branchId = null, isGlobal = true, branchIds = [], ingredientId = null }) {
      const pool = requirePool();
      const conditions = ["b.deleted_at IS NULL", "i.deleted_at IS NULL", "i.is_active = true"];
      const params = [];
      if (!appendScope(conditions, params, "b.id", { branchId, isGlobal, branchIds })) {
        return [];
      }
      if (ingredientId != null) {
        params.push(Number(ingredientId));
        conditions.push(`i.id = $${params.length}`);
      }
      const { rows } = await pool.query(
        `SELECT b.id AS branch_id, b.code AS branch_code, b.name AS branch_name,
                i.id AS ingredient_id, i.code AS ingredient_code, i.name AS ingredient_name,
                i.unit,
                COALESCE(SUM(r.remaining_quantity), 0)::float8 AS on_hand
         FROM branches b
         CROSS JOIN ingredients i
         LEFT JOIN ingredient_receipts r
           ON r.branch_id = b.id AND r.ingredient_id = i.id
          AND r.deleted_at IS NULL AND r.remaining_quantity > 0
         WHERE ${conditions.join(" AND ")}
         GROUP BY b.id, i.id
         ORDER BY b.code ASC, i.name ASC`,
        params,
      );
      return rows.map((r) => ({
        ...r,
        branch_id: Number(r.branch_id),
        ingredient_id: Number(r.ingredient_id),
        on_hand: Number(r.on_hand),
        lots: [],
      }));
    },

    async listActiveLots({ branchId = null, isGlobal = true, branchIds = [], ingredientId = null }) {
      const pool = requirePool();
      const conditions = ["r.deleted_at IS NULL", "r.remaining_quantity > 0"];
      const params = [];
      if (!appendScope(conditions, params, "r.branch_id", { branchId, isGlobal, branchIds })) {
        return [];
      }
      if (ingredientId != null) {
        params.push(Number(ingredientId));
        conditions.push(`r.ingredient_id = $${params.length}`);
      }
      const { rows } = await pool.query(
        `SELECT r.id AS ingredient_receipt_id, r.branch_id, r.ingredient_id,
                r.receipt_code, r.received_date,
                r.remaining_quantity::float8 AS remaining_quantity, r.unit_cost_vnd
         FROM ingredient_receipts r
         WHERE ${conditions.join(" AND ")}
         ORDER BY r.received_date ASC, r.created_at ASC, r.id ASC`,
        params,
      );
      return rows.map((r) => ({
        ...r,
        ingredient_receipt_id: Number(r.ingredient_receipt_id),
        branch_id: Number(r.branch_id),
        ingredient_id: Number(r.ingredient_id),
        remaining_quantity: Number(r.remaining_quantity),
        unit_cost_vnd: Number(r.unit_cost_vnd),
      }));
    },
  };
}

export default createIngredientRepository;
