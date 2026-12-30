/**
 * repositories/operating-expense.repository.js — Truy vấn chi phí vận hành chi nhánh (UC-29, v1.1).
 *
 * Chỉ đọc/ghi PostgreSQL; không chứa luật nghiệp vụ, không ném `AppError`.
 * Mọi hàm nhận `client` tùy chọn để chạy trong `withTransaction`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

const EXPENSE_SORT_COLUMN_MAP = Object.freeze({
  expense_date: "oe.expense_date",
  amount_vnd: "oe.amount_vnd",
});

const SELECT_EXPENSE_COLUMNS = `
  oe.id,
  oe.branch_id,
  b.code AS branch_code,
  b.name AS branch_name,
  oe.created_by_user_id,
  cu.full_name AS created_by_name,
  oe.reviewed_by_user_id,
  ru.full_name AS reviewed_by_name,
  oe.category,
  oe.expense_date::text AS expense_date,
  oe.amount_vnd,
  oe.funding_source,
  oe.payment_channel,
  oe.status,
  oe.note,
  oe.rejection_reason,
  oe.reviewed_at,
  oe.created_at,
  oe.updated_at
`;

function appendBranchScopeCondition(conditions, params, columnName, { branchIds, isGlobal, branchId }) {
  if (branchId != null) {
    params.push(Number(branchId));
    conditions.push(`${columnName} = $${params.length}`);
    return false;
  }
  if (!isGlobal) {
    const numericIds = (branchIds ?? []).map(Number).filter(Number.isInteger);
    if (numericIds.length === 0) return true;
    params.push(numericIds);
    conditions.push(`${columnName} = ANY($${params.length}::bigint[])`);
  }
  return false;
}

function buildListWhere({
  branchIds = null,
  isGlobal = true,
  branchId = null,
  status = null,
  category = null,
  from,
  to,
}) {
  const conditions = ["oe.deleted_at IS NULL"];
  const params = [];

  params.push(from);
  conditions.push(`oe.expense_date >= $${params.length}::date`);
  params.push(to);
  conditions.push(`oe.expense_date <= $${params.length}::date`);

  const emptyScope = appendBranchScopeCondition(conditions, params, "oe.branch_id", {
    branchIds,
    isGlobal,
    branchId,
  });
  if (emptyScope) return { emptyScope: true, conditions, params };

  if (status) {
    params.push(status);
    conditions.push(`oe.status = $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`oe.category = $${params.length}`);
  }
  return { emptyScope: false, conditions, params };
}

function buildE7Where({ branchIds = null, isGlobal = true, branchId = null }, params) {
  const conditions = ["b.deleted_at IS NULL", "b.status = 'ACTIVE'"];
  const emptyScope = appendBranchScopeCondition(conditions, params, "b.id", {
    branchIds,
    isGlobal,
    branchId,
  });
  return { emptyScope, conditions };
}

function buildE7Query({ branchIds, isGlobal, branchId, currentMonthStart, currentMonthEnd }) {
  const e7Params = [currentMonthStart, currentMonthEnd];
  const e7Where = buildE7Where({ branchIds, isGlobal, branchId }, e7Params);
  const sql = e7Where.emptyScope
    ? null
    : `SELECT b.id AS branch_id,
              COALESCE(bool_or(oe.category = 'FRIDGE_ELECTRICITY'), false) AS has_electricity,
              COALESCE(bool_or(oe.category = 'DELIVERY_FUEL'), false) AS has_fuel
       FROM branches b
       LEFT JOIN operating_expenses oe
         ON oe.branch_id = b.id
        AND oe.deleted_at IS NULL
        AND oe.status IN ('PENDING_APPROVAL', 'APPROVED')
        AND oe.category IN ('FRIDGE_ELECTRICITY', 'DELIVERY_FUEL')
        AND oe.expense_date >= $1::date
        AND oe.expense_date <= $2::date
       WHERE ${e7Where.conditions.join(" AND ")}
       GROUP BY b.id`;
  return { emptyScope: e7Where.emptyScope, sql, params: e7Params };
}

function buildExpenseListQueries({ base, sortBy, sortDir, limit, offset }) {
  const whereSql = `WHERE ${base.conditions.join(" AND ")}`;
  const sortCol = EXPENSE_SORT_COLUMN_MAP[sortBy] ?? "oe.expense_date";
  const dir = sortDir === "ASC" ? "ASC" : "DESC";
  const countSql = `
    SELECT COUNT(*)::int AS total,
           COALESCE(SUM(CASE WHEN oe.status = 'PENDING_APPROVAL' THEN oe.amount_vnd ELSE 0 END), 0)::int AS pending_amount_vnd,
           COALESCE(SUM(CASE WHEN oe.status = 'APPROVED' THEN oe.amount_vnd ELSE 0 END), 0)::int AS approved_amount_vnd
    FROM operating_expenses oe
    ${whereSql}
  `;
  const listParams = [...base.params, limit, offset];
  const listSql = `
    SELECT ${SELECT_EXPENSE_COLUMNS}
    FROM operating_expenses oe
    JOIN branches b ON b.id = oe.branch_id
    JOIN users cu ON cu.id = oe.created_by_user_id
    LEFT JOIN users ru ON ru.id = oe.reviewed_by_user_id
    ${whereSql}
    ORDER BY ${sortCol} ${dir}, oe.id DESC
    LIMIT $${base.params.length + 1}
    OFFSET $${base.params.length + 2}
  `;
  return { countSql, listSql, listParams };
}

/**
 * Tạo repository chi phí vận hành chi nhánh.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createOperatingExpenseRepository(deps = {}) {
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

    /** Đọc chi nhánh theo id (chưa xóa mềm). */
    async findBranchById(branchId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE id = $1 AND deleted_at IS NULL`,
        [branchId],
      );
      return rows[0] ?? null;
    },

    /**
     * Danh sách phiếu chi vận hành + tổng hợp theo bộ lọc + cờ cảnh báo E7
     * (cờ E7 độc lập hoàn toàn với bộ lọc status/category/from/to của danh sách).
     */
    async listOperatingExpenses({
      branchIds = null,
      isGlobal = true,
      branchId = null,
      status = null,
      category = null,
      from,
      to,
      sortBy = "expense_date",
      sortDir = "DESC",
      page = 1,
      limit = 20,
      currentMonthStart,
      currentMonthEnd,
    }) {
      const pool = requirePool();
      const base = buildListWhere({
        branchIds,
        isGlobal,
        branchId,
        status,
        category,
        from,
        to,
      });

      const e7Query = buildE7Query({
        branchIds,
        isGlobal,
        branchId,
        currentMonthStart,
        currentMonthEnd,
      });
      const e7Promise = e7Query.emptyScope
        ? Promise.resolve({ rows: [] })
        : pool.query(e7Query.sql, e7Query.params);

      if (base.emptyScope) {
        const e7Res = await e7Promise;
        const missingElectricityOrFuel = e7Res.rows.some(
          (row) => !row.has_electricity || !row.has_fuel,
        );
        return {
          data: [],
          total: 0,
          summary: {
            pending_amount_vnd: 0,
            approved_amount_vnd: 0,
            missing_electricity_or_fuel_in_month: missingElectricityOrFuel,
          },
        };
      }

      const { countSql, listSql, listParams } = buildExpenseListQueries({
        base,
        sortBy,
        sortDir,
        limit,
        offset: (page - 1) * limit,
      });

      const [countRes, listRes, e7Res] = await Promise.all([
        pool.query(countSql, base.params),
        pool.query(listSql, listParams),
        e7Promise,
      ]);

      const row = countRes.rows[0] ?? {
        total: 0,
        pending_amount_vnd: 0,
        approved_amount_vnd: 0,
      };
      const missingElectricityOrFuel = e7Res.rows.some(
        (item) => !item.has_electricity || !item.has_fuel,
      );

      return {
        data: listRes.rows,
        total: row.total ?? 0,
        summary: {
          pending_amount_vnd: Number(row.pending_amount_vnd) || 0,
          approved_amount_vnd: Number(row.approved_amount_vnd) || 0,
          missing_electricity_or_fuel_in_month: missingElectricityOrFuel,
        },
      };
    },

    /** Chèn phiếu chi vận hành mới ở trạng thái `PENDING_APPROVAL` và trả bản ghi đầy đủ. */
    async insertOperatingExpense(
      {
        branchId,
        createdByUserId,
        category,
        expenseDate,
        amountVnd,
        fundingSource,
        paymentChannel,
        note = null,
      },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `WITH inserted AS (
           INSERT INTO operating_expenses (
             branch_id, created_by_user_id, category, expense_date,
             amount_vnd, funding_source, payment_channel, status, note
           ) VALUES ($1, $2, $3, $4::date, $5, $6, $7, 'PENDING_APPROVAL', $8)
           RETURNING id, branch_id, created_by_user_id, reviewed_by_user_id,
                     category, expense_date, amount_vnd, funding_source,
                     payment_channel, status, note, rejection_reason,
                     reviewed_at, created_at, updated_at
         )
         SELECT i.id,
                i.branch_id,
                b.code AS branch_code,
                b.name AS branch_name,
                i.created_by_user_id,
                cu.full_name AS created_by_name,
                i.reviewed_by_user_id,
                NULL::text AS reviewed_by_name,
                i.category,
                i.expense_date::text AS expense_date,
                i.amount_vnd,
                i.funding_source,
                i.payment_channel,
                i.status,
                i.note,
                i.rejection_reason,
                i.reviewed_at,
                i.created_at,
                i.updated_at
         FROM inserted i
         JOIN branches b ON b.id = i.branch_id
         JOIN users cu ON cu.id = i.created_by_user_id`,
        [
          branchId,
          createdByUserId,
          category,
          expenseDate,
          amountVnd,
          fundingSource,
          paymentChannel,
          note,
        ],
      );
      return rows[0] ?? null;
    },

    /** Đọc 1 phiếu chi theo id; `forUpdate = true` khóa dòng `operating_expenses` trong transaction. */
    async findOperatingExpenseById(id, client = null, { forUpdate = false } = {}) {
      const runner = client ?? requirePool();
      const lockSql = forUpdate ? " FOR UPDATE OF oe" : "";
      const { rows } = await runner.query(
        `SELECT ${SELECT_EXPENSE_COLUMNS}
         FROM operating_expenses oe
         JOIN branches b ON b.id = oe.branch_id
         JOIN users cu ON cu.id = oe.created_by_user_id
         LEFT JOIN users ru ON ru.id = oe.reviewed_by_user_id
         WHERE oe.id = $1 AND oe.deleted_at IS NULL${lockSql}`,
        [id],
      );
      return rows[0] ?? null;
    },

    /** Cập nhật kết quả duyệt / từ chối phiếu chi vận hành và trả bản ghi đầy đủ. */
    async updateOperatingExpenseReview(
      { id, status, reviewedByUserId, rejectionReason = null },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `WITH updated AS (
           UPDATE operating_expenses
           SET status = $2,
               reviewed_by_user_id = $3,
               reviewed_at = NOW(),
               rejection_reason = $4,
               updated_at = NOW()
           WHERE id = $1 AND deleted_at IS NULL
           RETURNING *
         )
         SELECT ${SELECT_EXPENSE_COLUMNS}
         FROM updated oe
         JOIN branches b ON b.id = oe.branch_id
         JOIN users cu ON cu.id = oe.created_by_user_id
         LEFT JOIN users ru ON ru.id = oe.reviewed_by_user_id`,
        [id, status, reviewedByUserId, rejectionReason],
      );
      return rows[0] ?? null;
    },

    /** Cập nhật các trường nghiệp vụ của phiếu chi (không chạm status/reviewed_*). */
    async updateOperatingExpenseDetails(
      { id, category, expenseDate, amountVnd, fundingSource, paymentChannel, note = null },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `WITH updated AS (
           UPDATE operating_expenses
           SET category = $2,
               expense_date = $3::date,
               amount_vnd = $4,
               funding_source = $5,
               payment_channel = $6,
               note = $7,
               updated_at = NOW()
           WHERE id = $1 AND deleted_at IS NULL
           RETURNING *
         )
         SELECT ${SELECT_EXPENSE_COLUMNS}
         FROM updated oe
         JOIN branches b ON b.id = oe.branch_id
         JOIN users cu ON cu.id = oe.created_by_user_id
         LEFT JOIN users ru ON ru.id = oe.reviewed_by_user_id`,
        [id, category, expenseDate, amountVnd, fundingSource, paymentChannel, note],
      );
      return rows[0] ?? null;
    },

    /** Xóa mềm phiếu chi vận hành (không chạm status/reviewed_*). */
    async softDeleteOperatingExpense(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE operating_expenses
         SET deleted_at = NOW(),
             updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id`,
        [id],
      );
      return rows[0] ?? null;
    },

    /** Kiểm tra phiếu chi vận hành trùng lặp trong cửa sổ thời gian ngắn (chống gửi đúp). */
    async findRecentDuplicateOperatingExpense(
      {
        branchId,
        category,
        expenseDate,
        amountVnd,
        fundingSource,
        paymentChannel,
        windowSeconds = 10,
      },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, created_at
         FROM operating_expenses
         WHERE deleted_at IS NULL
           AND branch_id = $1
           AND category = $2
           AND expense_date = $3::date
           AND amount_vnd = $4
           AND funding_source = $5
           AND payment_channel = $6
           AND status = 'PENDING_APPROVAL'
           AND created_at >= NOW() - ($7 * INTERVAL '1 second')
         ORDER BY created_at DESC, id DESC
         LIMIT 1`,
        [
          branchId,
          category,
          expenseDate,
          amountVnd,
          fundingSource,
          paymentChannel,
          windowSeconds,
        ],
      );
      return rows[0] ?? null;
    },
  };
}

export default createOperatingExpenseRepository;
