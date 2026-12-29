/**
 * repositories/cashbook.repository.js — Truy vấn sổ quỹ & nộp tiền thu hộ (UC-31, v1.1).
 *
 * Chỉ đọc/ghi PostgreSQL; không chứa luật nghiệp vụ, không ném `AppError`.
 * Mọi hàm nhận `client` tùy chọn để chạy trong `withTransaction`.
 * Mở sẵn 2 cổng dùng chung cho `UC-29` (chi phí vận hành) & `UC-30` (chi phí marketing):
 *  - `insertCashbookEntry(...)`
 *  - `getBranchBalancesForCheck(...)`
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";
import { AppError } from "../loi.js";

const CASHBOOK_SORT_COLUMN_MAP = Object.freeze({
  occurred_at: "ce.occurred_at",
  amount_vnd: "ce.amount_vnd",
});

const COD_SORT_COLUMN_MAP = Object.freeze({
  remitted_at: "cr.remitted_at",
  remitted_amount_vnd: "cr.remitted_amount_vnd",
});

const SELECT_CASHBOOK_COLUMNS = `
  ce.id,
  ce.branch_id,
  b.code AS branch_code,
  b.name AS branch_name,
  ce.created_by_user_id,
  u.full_name AS created_by_name,
  ce.direction,
  ce.payment_channel,
  ce.source_type,
  ce.source_id,
  ce.amount_vnd,
  ce.occurred_at,
  ce.note,
  ce.created_at
`;

const SELECT_COD_COLUMNS = `
  cr.id,
  cr.branch_id,
  b.code AS branch_code,
  b.name AS branch_name,
  cr.shipper_user_id,
  su.full_name AS shipper_name,
  cr.recorded_by_user_id,
  ru.full_name AS recorded_by_name,
  cr.payment_channel,
  cr.expected_amount_vnd,
  cr.remitted_amount_vnd,
  cr.variance_vnd,
  cr.note,
  cr.remitted_at,
  cr.created_at
`;

function sumByChannel(rows, valueKey) {
  let CASH = 0;
  let BANK_TRANSFER = 0;
  for (const row of rows) {
    if (row.payment_channel === "CASH") CASH = Number(row[valueKey]) || 0;
    else if (row.payment_channel === "BANK_TRANSFER") {
      BANK_TRANSFER = Number(row[valueKey]) || 0;
    }
  }
  return { CASH, BANK_TRANSFER };
}

function buildSummaryQueries({ branchIds, isGlobal, branchId, fromIso, toExclusiveIso }) {
  const balanceConditions = ["deleted_at IS NULL", "occurred_at < $1::timestamptz"];
  const balanceParams = [toExclusiveIso];
  const emptyBalance = appendBranchScopeCondition(balanceConditions, balanceParams, "branch_id", {
    branchIds,
    isGlobal,
    branchId,
  });
  if (emptyBalance) return { emptyBalance: true };

  const balanceSql = `
    SELECT payment_channel,
           COALESCE(SUM(CASE WHEN direction = 'IN' THEN amount_vnd ELSE -amount_vnd END), 0)::int AS balance_vnd
    FROM cashbook_entries
    WHERE ${balanceConditions.join(" AND ")}
    GROUP BY payment_channel
  `;

  const periodConditions = [
    "deleted_at IS NULL",
    "occurred_at >= $1::timestamptz",
    "occurred_at < $2::timestamptz",
  ];
  const periodParams = [fromIso, toExclusiveIso];
  appendBranchScopeCondition(periodConditions, periodParams, "branch_id", {
    branchIds,
    isGlobal,
    branchId,
  });
  const periodSql = `
    SELECT COALESCE(SUM(CASE WHEN direction = 'IN' THEN amount_vnd ELSE 0 END), 0)::int AS inflow_vnd,
           COALESCE(SUM(CASE WHEN direction = 'OUT' THEN amount_vnd ELSE 0 END), 0)::int AS outflow_vnd
    FROM cashbook_entries
    WHERE ${periodConditions.join(" AND ")}
  `;

  const remitConditions = ["deleted_at IS NULL", "remitted_at < $1::timestamptz"];
  const remitParams = [toExclusiveIso];
  appendBranchScopeCondition(remitConditions, remitParams, "branch_id", {
    branchIds,
    isGlobal,
    branchId,
  });
  const remitSql = `
    SELECT variance_vnd
    FROM cod_remittances
    WHERE ${remitConditions.join(" AND ")}
    ORDER BY remitted_at DESC, id DESC
    LIMIT 1
  `;

  return {
    emptyBalance: false,
    balanceSql,
    balanceParams,
    periodSql,
    periodParams,
    remitSql,
    remitParams,
  };
}

function buildCodListQueries({ base, sortBy, sortDir, limit, offset }) {
  const whereSql = `WHERE ${base.conditions.join(" AND ")}`;
  const sortCol = COD_SORT_COLUMN_MAP[sortBy] ?? "cr.remitted_at";
  const dir = sortDir === "ASC" ? "ASC" : "DESC";
  const countSql = `
    SELECT COUNT(*)::int AS total,
           COALESCE(SUM(cr.remitted_amount_vnd), 0)::int AS total_remitted_vnd,
           COALESCE(SUM(cr.variance_vnd), 0)::int AS total_variance_vnd
    FROM cod_remittances cr
    ${whereSql}
  `;
  const listParams = [...base.params, limit, offset];
  const listSql = `
    SELECT ${SELECT_COD_COLUMNS}
    FROM cod_remittances cr
    JOIN branches b ON b.id = cr.branch_id
    JOIN users su ON su.id = cr.shipper_user_id
    JOIN users ru ON ru.id = cr.recorded_by_user_id
    ${whereSql}
    ORDER BY ${sortCol} ${dir}, cr.id DESC
    LIMIT $${base.params.length + 1}
    OFFSET $${base.params.length + 2}
  `;
  return { countSql, listSql, listParams };
}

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

function buildEntriesWhere({
  branchIds = null,
  isGlobal = true,
  branchId = null,
  direction = null,
  paymentChannel = null,
  sourceType = null,
  fromIso,
  toExclusiveIso,
}) {
  const conditions = ["ce.deleted_at IS NULL"];
  const params = [];

  params.push(fromIso);
  conditions.push(`ce.occurred_at >= $${params.length}::timestamptz`);
  params.push(toExclusiveIso);
  conditions.push(`ce.occurred_at < $${params.length}::timestamptz`);

  const emptyScope = appendBranchScopeCondition(conditions, params, "ce.branch_id", {
    branchIds,
    isGlobal,
    branchId,
  });
  if (emptyScope) return { emptyScope: true, conditions, params };

  if (direction) {
    params.push(direction);
    conditions.push(`ce.direction = $${params.length}`);
  }
  if (paymentChannel) {
    params.push(paymentChannel);
    conditions.push(`ce.payment_channel = $${params.length}`);
  }
  if (sourceType) {
    params.push(sourceType);
    conditions.push(`ce.source_type = $${params.length}`);
  }
  return { emptyScope: false, conditions, params };
}

function buildCodWhere({
  branchIds = null,
  isGlobal = true,
  branchId = null,
  shipperUserId = null,
  paymentChannel = null,
  fromIso,
  toExclusiveIso,
}) {
  const conditions = ["cr.deleted_at IS NULL"];
  const params = [];

  params.push(fromIso);
  conditions.push(`cr.remitted_at >= $${params.length}::timestamptz`);
  params.push(toExclusiveIso);
  conditions.push(`cr.remitted_at < $${params.length}::timestamptz`);

  const emptyScope = appendBranchScopeCondition(conditions, params, "cr.branch_id", {
    branchIds,
    isGlobal,
    branchId,
  });
  if (emptyScope) return { emptyScope: true, conditions, params };

  if (shipperUserId != null) {
    params.push(Number(shipperUserId));
    conditions.push(`cr.shipper_user_id = $${params.length}`);
  }
  if (paymentChannel) {
    params.push(paymentChannel);
    conditions.push(`cr.payment_channel = $${params.length}`);
  }
  return { emptyScope: false, conditions, params };
}

/**
 * Tạo repository sổ quỹ & nộp tiền thu hộ.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createCashbookRepository(deps = {}) {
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

    /** Đọc chi nhánh theo id; truyền `forUpdate = true` để khóa dòng trong transaction. */
    async findBranchById(branchId, client = null, { forUpdate = false } = {}) {
      const runner = client ?? requirePool();
      const lockSql = forUpdate ? " FOR UPDATE" : "";
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE id = $1 AND deleted_at IS NULL${lockSql}`,
        [branchId],
      );
      return rows[0] ?? null;
    },

    /**
     * Cổng ghi chung dùng cho UC-04, UC-16, UC-09 và sẵn sàng nối UC-29 / UC-30:
     * chỉ chèn khi `amountVnd` là số nguyên dương (tránh vi phạm `ck_cashbook_entries_amount_positive`).
     */
    async insertCashbookEntry(
      {
        branchId,
        createdByUserId,
        direction,
        paymentChannel,
        sourceType,
        sourceId = null,
        amountVnd,
        occurredAt = null,
        note = null,
      },
      client = null,
    ) {
      if (!Number.isInteger(amountVnd) || amountVnd <= 0) return null;
      const runner = client ?? requirePool();
      try {
        const { rows } = await runner.query(
          `INSERT INTO cashbook_entries (
             branch_id, created_by_user_id, direction, payment_channel,
             source_type, source_id, amount_vnd, occurred_at, note
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::timestamptz, NOW()), $9)
           RETURNING id, branch_id, created_by_user_id, direction, payment_channel,
                     source_type, source_id, amount_vnd, occurred_at, note, created_at`,
          [
            branchId,
            createdByUserId,
            direction,
            paymentChannel,
            sourceType,
            sourceId,
            amountVnd,
            occurredAt,
            note,
          ],
        );
        return rows[0] ?? null;
      } catch (err) {
        if (err?.code === "23505") {
          throw new AppError("BIZ-015", [
            { field: "source_id", issue: "DUPLICATE_CASHBOOK_ENTRY" },
          ]);
        }
        throw err;
      }
    },

    /**
     * Cổng kiểm số dư quỹ cho `UC-29` / `UC-30` (chặn `BIZ-015` khi chi từ `BRANCH_FUND`).
     * Khóa dòng `branches` nếu `lockBranch = true` để tuần tự hóa giao dịch cùng chi nhánh.
     */
    async getBranchBalancesForCheck(branchId, { lockBranch = false } = {}, client = null) {
      const runner = client ?? requirePool();
      if (lockBranch) {
        await runner.query(
          "SELECT id FROM branches WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
          [branchId],
        );
      }
      const { rows } = await runner.query(
        `SELECT payment_channel,
                COALESCE(SUM(CASE WHEN direction = 'IN' THEN amount_vnd ELSE -amount_vnd END), 0)::int AS balance_vnd
         FROM cashbook_entries
         WHERE deleted_at IS NULL AND branch_id = $1
         GROUP BY payment_channel`,
        [branchId],
      );
      const { CASH, BANK_TRANSFER } = sumByChannel(rows, "balance_vnd");
      return { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER };
    },

    /**
     * Tổng hợp số dư hiện tại (lũy kế đến hết `toExclusiveIso`) + tổng thu/chi trong kỳ
     * + chênh lệch nộp thu hộ gần nhất.
     */
    async getCashbookSummary({ branchIds, isGlobal, branchId, fromIso, toExclusiveIso }) {
      const pool = requirePool();
      const queries = buildSummaryQueries({
        branchIds,
        isGlobal,
        branchId,
        fromIso,
        toExclusiveIso,
      });
      if (queries.emptyBalance) {
        return {
          branch_code: null,
          balances: { CASH: 0, BANK_TRANSFER: 0, total_vnd: 0 },
          period_totals: { inflow_vnd: 0, outflow_vnd: 0 },
          latest_remittance_variance_vnd: 0,
        };
      }

      let branch_code = "ALL";
      const singleBranchId =
        branchId != null
          ? Number(branchId)
          : !isGlobal && branchIds?.length === 1
            ? Number(branchIds[0])
            : null;
      const branchCodePromise =
        singleBranchId != null
          ? pool.query(
              "SELECT code FROM branches WHERE id = $1 AND deleted_at IS NULL",
              [singleBranchId],
            )
          : Promise.resolve({ rows: [] });

      const [balanceRes, periodRes, remitRes, branchRes] = await Promise.all([
        pool.query(queries.balanceSql, queries.balanceParams),
        pool.query(queries.periodSql, queries.periodParams),
        pool.query(queries.remitSql, queries.remitParams),
        branchCodePromise,
      ]);

      const { CASH, BANK_TRANSFER } = sumByChannel(balanceRes.rows, "balance_vnd");
      const periodRow = periodRes.rows[0] ?? { inflow_vnd: 0, outflow_vnd: 0 };
      const latestVariance =
        remitRes.rows.length > 0 && remitRes.rows[0].variance_vnd != null
          ? Number(remitRes.rows[0].variance_vnd)
          : 0;
      if (singleBranchId != null) branch_code = branchRes.rows[0]?.code ?? "ALL";

      return {
        branch_code,
        balances: { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER },
        period_totals: {
          inflow_vnd: Number(periodRow.inflow_vnd) || 0,
          outflow_vnd: Number(periodRow.outflow_vnd) || 0,
        },
        latest_remittance_variance_vnd: latestVariance,
      };
    },

    /** Danh sách dòng tiền sổ quỹ có lọc và phân trang (không N+1). */
    async listCashbookEntries({
      branchIds = null,
      isGlobal = true,
      branchId = null,
      direction = null,
      paymentChannel = null,
      sourceType = null,
      fromIso,
      toExclusiveIso,
      sortBy = "occurred_at",
      sortDir = "DESC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const base = buildEntriesWhere({
        branchIds,
        isGlobal,
        branchId,
        direction,
        paymentChannel,
        sourceType,
        fromIso,
        toExclusiveIso,
      });
      if (base.emptyScope) return { data: [], total: 0 };

      const whereSql = `WHERE ${base.conditions.join(" AND ")}`;
      const sortCol = CASHBOOK_SORT_COLUMN_MAP[sortBy] ?? "ce.occurred_at";
      const dir = sortDir === "ASC" ? "ASC" : "DESC";
      const offset = (page - 1) * limit;

      const countSql = `
        SELECT COUNT(*)::int AS total
        FROM cashbook_entries ce
        ${whereSql}
      `;
      const listParams = [...base.params, limit, offset];
      const listSql = `
        SELECT ${SELECT_CASHBOOK_COLUMNS}
        FROM cashbook_entries ce
        JOIN branches b ON b.id = ce.branch_id
        JOIN users u ON u.id = ce.created_by_user_id
        ${whereSql}
        ORDER BY ${sortCol} ${dir}, ce.id DESC
        LIMIT $${base.params.length + 1}
        OFFSET $${base.params.length + 2}
      `;

      const [countRes, listRes] = await Promise.all([
        pool.query(countSql, base.params),
        pool.query(listSql, listParams),
      ]);
      return {
        data: listRes.rows,
        total: countRes.rows[0]?.total ?? 0,
      };
    },

    /** Danh sách phiếu nộp tiền thu hộ có lọc và phân trang. */
    async listCodRemittances({
      branchIds = null,
      isGlobal = true,
      branchId = null,
      shipperUserId = null,
      paymentChannel = null,
      fromIso,
      toExclusiveIso,
      sortBy = "remitted_at",
      sortDir = "DESC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const base = buildCodWhere({
        branchIds,
        isGlobal,
        branchId,
        shipperUserId,
        paymentChannel,
        fromIso,
        toExclusiveIso,
      });
      if (base.emptyScope) {
        return {
          data: [],
          total: 0,
          summary: { total_remitted_vnd: 0, total_variance_vnd: 0 },
        };
      }

      const { countSql, listSql, listParams } = buildCodListQueries({
        base,
        sortBy,
        sortDir,
        limit,
        offset: (page - 1) * limit,
      });

      const [countRes, listRes] = await Promise.all([
        pool.query(countSql, base.params),
        pool.query(listSql, listParams),
      ]);
      const row = countRes.rows[0] ?? {
        total: 0,
        total_remitted_vnd: 0,
        total_variance_vnd: 0,
      };
      return {
        data: listRes.rows,
        total: row.total ?? 0,
        summary: {
          total_remitted_vnd: Number(row.total_remitted_vnd) || 0,
          total_variance_vnd: Number(row.total_variance_vnd) || 0,
        },
      };
    },

    /**
     * Tính tổng tiền thu hộ còn chờ nộp theo kênh (`CASH` / `BANK_TRANSFER`) của một shipper
     * trong 1 chi nhánh:
     *   - Tổng đã thu: `order_payments` có `collected_by_user_id = shipperUserId`
     *     trên đơn `COMPLETED` & `PAID` cùng chi nhánh;
     *   - Trừ tổng các phiếu đã nộp trong `cod_remittances` tương ứng cùng kênh.
     */
    async getShipperPendingCodByChannel({ branchId, shipperUserId }, client = null) {
      const runner = client ?? requirePool();

      const collectedRes = await runner.query(
        `SELECT op.payment_method AS payment_channel,
                COALESCE(SUM(op.amount_paid_vnd), 0)::int AS collected_vnd
         FROM order_payments op
         JOIN orders o ON o.id = op.order_id
         WHERE o.deleted_at IS NULL
           AND op.deleted_at IS NULL
           AND o.branch_id = $1
           AND o.status = 'COMPLETED'
           AND o.payment_status = 'PAID'
           AND op.collected_by_user_id = $2
         GROUP BY op.payment_method`,
        [branchId, shipperUserId],
      );

      const remittedRes = await runner.query(
        `SELECT payment_channel,
                COALESCE(SUM(remitted_amount_vnd), 0)::int AS remitted_vnd
         FROM cod_remittances
         WHERE deleted_at IS NULL
           AND branch_id = $1
           AND shipper_user_id = $2
         GROUP BY payment_channel`,
        [branchId, shipperUserId],
      );

      const collected = sumByChannel(collectedRes.rows, "collected_vnd");
      const remitted = sumByChannel(remittedRes.rows, "remitted_vnd");
      const CASH = Math.max(0, collected.CASH - remitted.CASH);
      const BANK_TRANSFER = Math.max(0, collected.BANK_TRANSFER - remitted.BANK_TRANSFER);
      return { CASH, BANK_TRANSFER, total_vnd: CASH + BANK_TRANSFER };
    },

    /** Ghi phiếu nộp tiền thu hộ (append-only) trong transaction. */
    async insertCodRemittance(
      {
        branchId,
        shipperUserId,
        recordedByUserId,
        paymentChannel,
        expectedAmountVnd,
        remittedAmountVnd,
        note = null,
      },
      client,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO cod_remittances (
           branch_id, shipper_user_id, recorded_by_user_id, payment_channel,
           expected_amount_vnd, remitted_amount_vnd, note
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, branch_id, shipper_user_id, recorded_by_user_id, payment_channel,
                   expected_amount_vnd, remitted_amount_vnd, variance_vnd, note,
                   remitted_at, created_at`,
        [
          branchId,
          shipperUserId,
          recordedByUserId,
          paymentChannel,
          expectedAmountVnd,
          remittedAmountVnd,
          note,
        ],
      );
      return rows[0] ?? null;
    },

    /** Kiểm tra phiếu nộp tiền thu hộ trùng lặp trong cửa sổ thời gian ngắn (chống gửi đúp). */
    async findRecentDuplicateCodRemittance(
      { branchId, shipperUserId, paymentChannel, remittedAmountVnd, windowSeconds = 10 },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, remitted_at
         FROM cod_remittances
         WHERE deleted_at IS NULL
           AND branch_id = $1
           AND shipper_user_id = $2
           AND payment_channel = $3
           AND remitted_amount_vnd = $4
           AND remitted_at >= NOW() - ($5 * INTERVAL '1 second')
         ORDER BY remitted_at DESC, id DESC
         LIMIT 1`,
        [branchId, shipperUserId, paymentChannel, remittedAmountVnd, windowSeconds],
      );
      return rows[0] ?? null;
    },

    /** Kiểm tra bút toán OPENING_BALANCE trùng lặp trong cửa sổ ngắn (chống bấm đúp). */
    async findRecentDuplicateOpeningBalance(
      { branchId, createdByUserId, direction, paymentChannel, amountVnd, note, windowSeconds = 10 },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, created_at
         FROM cashbook_entries
         WHERE deleted_at IS NULL
           AND source_type = 'OPENING_BALANCE'
           AND branch_id = $1
           AND created_by_user_id = $2
           AND direction = $3
           AND payment_channel = $4
           AND amount_vnd = $5
           AND COALESCE(note, '') = $6
           AND created_at >= NOW() - ($7 * INTERVAL '1 second')
         ORDER BY created_at DESC, id DESC
         LIMIT 1`,
        [branchId, createdByUserId, direction, paymentChannel, amountVnd, note, windowSeconds],
      );
      return rows[0] ?? null;
    },
  };
}

export default createCashbookRepository;
