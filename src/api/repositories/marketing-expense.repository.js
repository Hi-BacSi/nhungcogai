/**
 * repositories/marketing-expense.repository.js — Truy vấn chi phí marketing theo chi nhánh (UC-30, v1.1).
 *
 * Chỉ đọc/ghi PostgreSQL; không chứa luật nghiệp vụ, không ném `AppError`.
 * Mọi hàm nhận `client` tùy chọn để chạy trong `withTransaction`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

const MARKETING_SORT_COLUMN_MAP = Object.freeze({
  expense_date: "me.expense_date",
  total_amount_vnd: "me.total_amount_vnd",
});

const BRANCH_ORDER_SQL = "CASE b.code WHEN 'SG' THEN 1 WHEN 'BL' THEN 2 ELSE 3 END";

function buildMarketingListQueries({
  base,
  branchId,
  sortBy,
  sortDir,
  limit,
  offset,
  restrictToBranch = false,
}) {
  const whereSql = `WHERE ${base.conditions.join(" AND ")}`;
  const isRestricted = restrictToBranch && branchId != null;
  const branchParam = isRestricted ? `$${base.params.length}` : null;
  const allocBranchFilter = isRestricted ? `AND mea.branch_id = ${branchParam}` : "";
  const totalExpr = isRestricted
    ? `COALESCE(
         (
           SELECT SUM(mea2.allocated_amount_vnd)
           FROM marketing_expense_allocations mea2
           WHERE mea2.marketing_expense_id = me.id
             AND mea2.deleted_at IS NULL
             AND mea2.branch_id = ${branchParam}
         ),
         0
       )::bigint`
    : "me.total_amount_vnd";
  const sortCol =
    isRestricted && sortBy === "total_amount_vnd"
      ? totalExpr
      : (MARKETING_SORT_COLUMN_MAP[sortBy] ?? "me.expense_date");
  const dir = sortDir === "ASC" ? "ASC" : "DESC";
  const countSql = `
    SELECT COUNT(*)::int AS total,
           COALESCE(SUM(me.total_amount_vnd), 0)::bigint AS total_amount_vnd
    FROM marketing_expenses me
    ${whereSql}
  `;
  const listParams = [...base.params, limit, offset];
  const listSql = `
    SELECT me.id,
           me.created_by_user_id,
           cu.full_name AS created_by_name,
           me.category,
           me.expense_date::text AS expense_date,
           ${totalExpr} AS total_amount_vnd,
           me.funding_source,
           me.payment_channel,
           me.note,
           me.created_at,
           me.updated_at,
           COALESCE(
             (
               SELECT json_agg(
                 json_build_object(
                   'id', mea.id,
                   'marketing_expense_id', mea.marketing_expense_id,
                   'branch_id', mea.branch_id,
                   'branch_code', b.code,
                   'branch_name', b.name,
                   'allocated_amount_vnd', mea.allocated_amount_vnd
                 )
                 ORDER BY ${BRANCH_ORDER_SQL}, mea.branch_id ASC
               )
               FROM marketing_expense_allocations mea
               JOIN branches b ON b.id = mea.branch_id
               WHERE mea.marketing_expense_id = me.id
                 AND mea.deleted_at IS NULL
                 ${allocBranchFilter}
             ),
             '[]'::json
           ) AS allocations
    FROM marketing_expenses me
    JOIN users cu ON cu.id = me.created_by_user_id
    ${whereSql}
    ORDER BY ${sortCol} ${dir}, me.id DESC
    LIMIT $${base.params.length + 1}
    OFFSET $${base.params.length + 2}
  `;
  const byBranchParams = [...base.params];
  const byBranchConditions = ["mea.deleted_at IS NULL", ...base.conditions];
  if (branchId != null) {
    byBranchParams.push(Number(branchId));
    byBranchConditions.push(`mea.branch_id = $${byBranchParams.length}`);
  }
  const byBranchSql = `
    SELECT b.id AS branch_id,
           b.code AS branch_code,
           COALESCE(SUM(mea.allocated_amount_vnd), 0)::bigint AS allocated_vnd
    FROM marketing_expense_allocations mea
    JOIN marketing_expenses me ON me.id = mea.marketing_expense_id
    JOIN branches b ON b.id = mea.branch_id
    WHERE ${byBranchConditions.join(" AND ")}
    GROUP BY b.id, b.code
    ORDER BY ${BRANCH_ORDER_SQL}, b.id ASC
  `;
  return { countSql, listSql, listParams, byBranchSql, byBranchParams };
}

function mapMarketingExpenseRow(row) {
  return {
    ...row,
    id: Number(row.id),
    created_by_user_id: Number(row.created_by_user_id),
    total_amount_vnd: Number(row.total_amount_vnd),
    allocations: (Array.isArray(row.allocations) ? row.allocations : []).map((item) => ({
      id: Number(item.id),
      marketing_expense_id: Number(item.marketing_expense_id),
      branch_id: Number(item.branch_id),
      branch_code: item.branch_code,
      branch_name: item.branch_name,
      allocated_amount_vnd: Number(item.allocated_amount_vnd),
    })),
  };
}

function buildListWhere({ branchId = null, category = null, fromYmd, toYmd }) {
  const conditions = ["me.deleted_at IS NULL"];
  const params = [];

  params.push(fromYmd);
  conditions.push(`me.expense_date >= $${params.length}::date`);
  params.push(toYmd);
  conditions.push(`me.expense_date <= $${params.length}::date`);

  if (category) {
    params.push(category);
    conditions.push(`me.category = $${params.length}`);
  }
  if (branchId != null) {
    params.push(Number(branchId));
    conditions.push(
      `EXISTS (
        SELECT 1
        FROM marketing_expense_allocations f
        WHERE f.marketing_expense_id = me.id
          AND f.deleted_at IS NULL
          AND f.branch_id = $${params.length}
      )`,
    );
  }
  return { conditions, params };
}

/**
 * Tạo repository chi phí marketing theo chi nhánh.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createMarketingExpenseRepository(deps = {}) {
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

    /** Đọc danh sách chi nhánh theo mảng id (chưa xóa mềm). */
    async findBranchesByIds(branchIds, client = null) {
      if (!branchIds || branchIds.length === 0) return [];
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE deleted_at IS NULL
           AND id = ANY($1::bigint[])`,
        [branchIds],
      );
      return rows;
    },

    /** Chèn khoản chi marketing mới và trả đầy đủ bản ghi kèm tên người tạo. */
    async insertMarketingExpense(
      {
        createdByUserId,
        category,
        expenseDate,
        totalAmountVnd,
        fundingSource,
        paymentChannel,
        note = null,
      },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `WITH inserted AS (
           INSERT INTO marketing_expenses (
             created_by_user_id, category, expense_date,
             total_amount_vnd, funding_source, payment_channel, note
           ) VALUES ($1, $2, $3::date, $4, $5, $6, $7)
           RETURNING id, created_by_user_id, category, expense_date,
                     total_amount_vnd, funding_source, payment_channel, note,
                     created_at, updated_at
         )
         SELECT i.id,
                i.created_by_user_id,
                cu.full_name AS created_by_name,
                i.category,
                i.expense_date::text AS expense_date,
                i.total_amount_vnd,
                i.funding_source,
                i.payment_channel,
                i.note,
                i.created_at,
                i.updated_at
         FROM inserted i
         JOIN users cu ON cu.id = i.created_by_user_id`,
        [
          createdByUserId,
          category,
          expenseDate,
          totalAmountVnd,
          fundingSource,
          paymentChannel,
          note,
        ],
      );
      return rows[0] ?? null;
    },

    /** Chèn hàng loạt dòng phân bổ theo chi nhánh bằng 1 lệnh UNNEST (không N+1). */
    async insertAllocations({ marketingExpenseId, allocations }, client = null) {
      if (!allocations || allocations.length === 0) return [];
      const runner = client ?? requirePool();
      const branchIds = allocations.map((item) => Number(item.branch_id));
      const amounts = allocations.map((item) => Number(item.allocated_amount_vnd));
      const { rows } = await runner.query(
        `INSERT INTO marketing_expense_allocations (
           marketing_expense_id, branch_id, allocated_amount_vnd
         )
         SELECT $1::bigint, u.branch_id, u.allocated_amount_vnd
         FROM UNNEST($2::bigint[], $3::int[]) AS u(branch_id, allocated_amount_vnd)
         RETURNING id, marketing_expense_id, branch_id, allocated_amount_vnd, created_at`,
        [marketingExpenseId, branchIds, amounts],
      );
      return rows;
    },

    /**
     * Danh sách chi phí marketing kèm phân bổ theo chi nhánh, tổng hợp theo kỳ/bộ lọc.
     * Chạy 3 truy vấn song song trong `Promise.all` (không N+1).
     */
    async listMarketingExpenses({
      branchId = null,
      category = null,
      fromYmd,
      toYmd,
      sortBy = "expense_date",
      sortDir = "DESC",
      page = 1,
      limit = 20,
      restrictToBranch = false,
    }) {
      const pool = requirePool();
      const base = buildListWhere({ branchId, category, fromYmd, toYmd });
      const { countSql, listSql, listParams, byBranchSql, byBranchParams } =
        buildMarketingListQueries({
          base,
          branchId,
          sortBy,
          sortDir,
          limit,
          offset: (page - 1) * limit,
          restrictToBranch,
        });

      const [countRes, listRes, byBranchRes] = await Promise.all([
        pool.query(countSql, base.params),
        pool.query(listSql, listParams),
        pool.query(byBranchSql, byBranchParams),
      ]);

      const summaryRow = countRes.rows[0] ?? { total: 0, total_amount_vnd: 0 };
      const byBranch = byBranchRes.rows.map((row) => ({
        branch_id: Number(row.branch_id),
        branch_code: row.branch_code,
        allocated_vnd: Number(row.allocated_vnd ?? 0),
      }));
      const totalAmountVnd =
        branchId != null
          ? byBranch.reduce((acc, row) => acc + row.allocated_vnd, 0)
          : Number(summaryRow.total_amount_vnd ?? 0);

      return {
        data: listRes.rows.map(mapMarketingExpenseRow),
        total: Number(summaryRow.total ?? 0),
        summary: {
          total_amount_vnd: totalAmountVnd,
          by_branch: byBranch,
        },
      };
    },
  };
}

export default createMarketingExpenseRepository;
