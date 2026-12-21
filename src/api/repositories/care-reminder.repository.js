/**
 * repositories/care-reminder.repository.js — Truy vấn lịch nhắc gọi khách mua lại (UC-25, v1.2).
 *
 * Chỉ đọc/ghi PostgreSQL; không chứa luật nghiệp vụ, không ném `AppError`.
 * Mọi hàm ghi nhận `client` tùy chọn để chạy trong `withTransaction`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

const SORT_COLUMN_MAP = Object.freeze({
  due_date: "cr.due_date",
  created_at: "cr.created_at",
});

const SELECT_REMINDER_COLUMNS = `
  cr.id,
  cr.branch_id,
  b.code AS branch_code,
  b.name AS branch_name,
  cr.customer_id,
  c.full_name AS customer_name,
  c.phone AS customer_phone,
  cr.source_order_id,
  o.order_code,
  cr.assigned_sale_user_id,
  u.full_name AS assigned_sale_name,
  cr.paid_box_quantity,
  cr.reminder_days,
  TO_CHAR(cr.due_date, 'YYYY-MM-DD') AS due_date,
  cr.status,
  cr.superseded_by_reminder_id,
  cr.closed_at,
  cr.created_at,
  cr.updated_at
`;

function buildCareReminderWhere({
  isGlobal = true,
  branchIds = null,
  branchId = null,
  assignedSaleUserId = null,
  statuses = [],
  dueScope = null,
  todayYmd,
  fromYmd,
  toYmd,
  q = null,
}) {
  const conditions = ["cr.deleted_at IS NULL"];
  const params = [];

  if (branchId != null) {
    params.push(branchId);
    conditions.push(`cr.branch_id = $${params.length}`);
  } else if (!isGlobal) {
    const numericIds = (branchIds ?? []).map(Number).filter(Number.isInteger);
    if (numericIds.length === 0) {
      return { emptyScope: true, conditions, params };
    }
    params.push(numericIds);
    conditions.push(`cr.branch_id = ANY($${params.length}::bigint[])`);
  }

  if (assignedSaleUserId != null) {
    params.push(assignedSaleUserId);
    conditions.push(`cr.assigned_sale_user_id = $${params.length}`);
  }

  if (statuses.length > 0) {
    params.push(statuses);
    conditions.push(`cr.status = ANY($${params.length}::text[])`);
  }

  if (dueScope === "today") {
    params.push(todayYmd);
    conditions.push(`cr.status = 'PENDING' AND cr.due_date = $${params.length}::date`);
  } else if (dueScope === "overdue") {
    params.push(todayYmd);
    conditions.push(`cr.status = 'PENDING' AND cr.due_date < $${params.length}::date`);
  } else if (dueScope === "upcoming") {
    params.push(todayYmd);
    conditions.push(`cr.status = 'PENDING' AND cr.due_date > $${params.length}::date`);
  } else {
    params.push(fromYmd);
    conditions.push(`cr.due_date >= $${params.length}::date`);
    params.push(toYmd);
    conditions.push(`cr.due_date <= $${params.length}::date`);
  }

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(c.full_name ILIKE $${params.length} OR c.phone ILIKE $${params.length} OR o.order_code ILIKE $${params.length})`,
    );
  }

  return { emptyScope: false, conditions, params };
}

/**
 * Tạo repository lịch nhắc gọi khách mua lại.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createCareReminderRepository(deps = {}) {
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
          // bỏ qua lỗi rollback phụ
        }
        throw err;
      } finally {
        client.release();
      }
    },

    /** Khóa dòng khách hàng FOR UPDATE để đọc trạng thái chăm sóc & cờ gói tháng. */
    async lockCustomerCareState(customerId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, care_owner_user_id, care_status, has_active_monthly_plan
         FROM customers
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [customerId],
      );
      return rows[0] ?? null;
    },

    /** Tìm lịch nhắc đang hoạt động của một đơn hoàn tất (chống gửi đúp). */
    async findActiveReminderBySourceOrderId(orderId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, customer_id, source_order_id, status, due_date
         FROM care_reminders
         WHERE source_order_id = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [orderId],
      );
      return rows[0] ?? null;
    },

    /** Tổng số hộp khách trả tiền (`SUM(order_items.paid_quantity)`) của một đơn. */
    async sumOrderPaidQuantity(orderId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT COALESCE(SUM(paid_quantity), 0)::int AS paid_box_quantity
         FROM order_items
         WHERE order_id = $1 AND deleted_at IS NULL`,
        [orderId],
      );
      return Number(rows[0]?.paid_box_quantity ?? 0);
    },

    /** Đóng các lịch nhắc PENDING cũ của khách sang SUPERSEDED và trả danh sách ID cũ. */
    async closePendingRemindersForCustomer(customerId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE care_reminders
         SET status = 'SUPERSEDED', closed_at = NOW(), updated_at = NOW()
         WHERE customer_id = $1 AND status = 'PENDING' AND deleted_at IS NULL
         RETURNING id`,
        [customerId],
      );
      return rows.map((row) => row.id);
    },

    /** Nối `superseded_by_reminder_id` cho các lịch nhắc cũ vừa bị thay thế. */
    async linkSupersededReminders(oldIds, newReminderId, client) {
      if (!Array.isArray(oldIds) || oldIds.length === 0) return;
      const runner = client ?? requirePool();
      await runner.query(
        `UPDATE care_reminders
         SET superseded_by_reminder_id = $2, updated_at = NOW()
         WHERE id = ANY($1::bigint[])`,
        [oldIds, newReminderId],
      );
    },

    /** Chèn lịch nhắc mới; trả `null` nếu trùng `source_order_id` (`uq_care_reminders_source_order_active`). */
    async insertCareReminder(data, client) {
      const runner = client ?? requirePool();
      try {
        const { rows } = await runner.query(
          `INSERT INTO care_reminders (
             branch_id, customer_id, source_order_id, assigned_sale_user_id,
             paid_box_quantity, reminder_days, due_date, status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7::date,'PENDING')
           RETURNING id, branch_id, customer_id, source_order_id, assigned_sale_user_id,
                     paid_box_quantity, reminder_days,
                     TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                     status, closed_at, created_at`,
          [
            data.branchId,
            data.customerId,
            data.sourceOrderId,
            data.assignedSaleUserId,
            data.paidBoxQuantity,
            data.reminderDays,
            data.dueDate,
          ],
        );
        return rows[0] ?? null;
      } catch (err) {
        if (
          err?.code === "23505" &&
          err?.constraint === "uq_care_reminders_source_order_active"
        ) {
          return null;
        }
        throw err;
      }
    },

    /** Danh sách lịch nhắc có lọc & phân trang (2 truy vấn song song). */
    async listCareReminders({ filters, pagination, sort }) {
      const pool = requirePool();
      const where = buildCareReminderWhere(filters);
      if (where.emptyScope) return { items: [], total: 0 };

      const whereSql = `WHERE ${where.conditions.join(" AND ")}`;
      const sortCol = SORT_COLUMN_MAP[sort?.sortBy] ?? "cr.due_date";
      const dir = sort?.sortDir === "DESC" ? "DESC" : "ASC";
      const offset = (pagination.page - 1) * pagination.limit;
      const listParams = [...where.params, pagination.limit, offset];

      const [countRes, listRes] = await Promise.all([
        pool.query(
          `SELECT COUNT(*)::int AS total
           FROM care_reminders cr
           JOIN customers c ON c.id = cr.customer_id
           JOIN orders o ON o.id = cr.source_order_id
           ${whereSql}`,
          where.params,
        ),
        pool.query(
          `SELECT ${SELECT_REMINDER_COLUMNS}
           FROM care_reminders cr
           JOIN branches b ON b.id = cr.branch_id
           JOIN customers c ON c.id = cr.customer_id
           JOIN orders o ON o.id = cr.source_order_id
           JOIN users u ON u.id = cr.assigned_sale_user_id
           ${whereSql}
           ORDER BY ${sortCol} ${dir}, cr.id DESC
           LIMIT $${where.params.length + 1}
           OFFSET $${where.params.length + 2}`,
          listParams,
        ),
      ]);

      return {
        items: listRes.rows,
        total: countRes.rows[0]?.total ?? 0,
      };
    },

    /** Tìm 1 lịch nhắc theo ID kèm thông tin khách/đơn/người phụ trách. */
    async findCareReminderById(id) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT ${SELECT_REMINDER_COLUMNS}
         FROM care_reminders cr
         JOIN branches b ON b.id = cr.branch_id
         JOIN customers c ON c.id = cr.customer_id
         JOIN orders o ON o.id = cr.source_order_id
         JOIN users u ON u.id = cr.assigned_sale_user_id
         WHERE cr.id = $1 AND cr.deleted_at IS NULL`,
        [id],
      );
      return rows[0] ?? null;
    },

    /** 5 đơn hoàn tất gần nhất của khách kèm tổng số hộp trả tiền. */
    async findRecentCompletedOrdersByCustomer(customerId, limit = 5) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT
           o.id,
           o.order_code,
           o.status,
           op.paid_at,
           COALESCE(SUM(oi.paid_quantity), 0)::int AS paid_box_quantity,
           COALESCE(SUM(oi.total_quantity), 0)::int AS total_quantity
         FROM orders o
         LEFT JOIN order_payments op ON op.order_id = o.id AND op.deleted_at IS NULL
         LEFT JOIN order_items oi ON oi.order_id = o.id AND oi.deleted_at IS NULL
         WHERE o.customer_id = $1 AND o.status = 'COMPLETED' AND o.deleted_at IS NULL
         GROUP BY o.id, o.order_code, o.status, op.paid_at
         ORDER BY op.paid_at DESC NULLS LAST, o.id DESC
         LIMIT $2`,
        [customerId, limit],
      );
      return rows;
    },
  };
}

export default createCareReminderRepository;
