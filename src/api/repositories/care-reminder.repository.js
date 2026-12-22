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
  c.care_owner_user_id,
  c.care_status AS customer_care_status,
  c.care_pause_reason AS customer_care_pause_reason,
  c.care_paused_at AS customer_care_paused_at,
  cr.source_order_id,
  o.order_code,
  cr.assigned_sale_user_id,
  u.full_name AS assigned_sale_name,
  cr.paid_box_quantity,
  cr.reminder_days,
  TO_CHAR(cr.due_date, 'YYYY-MM-DD') AS due_date,
  cr.status,
  cr.superseded_by_reminder_id,
  cr.parent_reminder_id,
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
         WHERE source_order_id = $1
           AND parent_reminder_id IS NULL
           AND deleted_at IS NULL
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
           LEFT JOIN orders o ON o.id = cr.source_order_id
           ${whereSql}`,
          where.params,
        ),
        pool.query(
          `SELECT ${SELECT_REMINDER_COLUMNS}
           FROM care_reminders cr
           JOIN branches b ON b.id = cr.branch_id
           JOIN customers c ON c.id = cr.customer_id
           LEFT JOIN orders o ON o.id = cr.source_order_id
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
    async findCareReminderById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT ${SELECT_REMINDER_COLUMNS}
         FROM care_reminders cr
         JOIN branches b ON b.id = cr.branch_id
         JOIN customers c ON c.id = cr.customer_id
         LEFT JOIN orders o ON o.id = cr.source_order_id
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

    /** Khóa dòng nhắc việc FOR UPDATE kèm trạng thái khách để xử lý kết quả UC-26. */
    async lockCareReminderById(id, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT cr.id, cr.branch_id, cr.customer_id, cr.source_order_id,
                cr.assigned_sale_user_id, cr.paid_box_quantity, cr.reminder_days,
                TO_CHAR(cr.due_date, 'YYYY-MM-DD') AS due_date,
                cr.status, cr.superseded_by_reminder_id, cr.parent_reminder_id,
                cr.closed_at, cr.created_at, cr.updated_at,
                c.full_name AS customer_name, c.phone AS customer_phone,
                c.default_address, c.care_owner_user_id,
                c.care_status AS customer_care_status,
                c.care_pause_reason, c.care_paused_at
         FROM care_reminders cr
         JOIN customers c ON c.id = cr.customer_id AND c.deleted_at IS NULL
         WHERE cr.id = $1 AND cr.deleted_at IS NULL
         FOR UPDATE OF cr, c`,
        [id],
      );
      return rows[0] ?? null;
    },

    /** Đóng nhắc việc PENDING sang COMPLETED (trả null nếu đã đóng trước đó). */
    async completeCareReminder(id, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE care_reminders
         SET status = 'COMPLETED', closed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND status = 'PENDING' AND deleted_at IS NULL
         RETURNING id, status, closed_at, updated_at`,
        [id],
      );
      return rows[0] ?? null;
    },

    /** Chèn lịch nhắc nối tiếp (UC-26: STILL_HAS_STOCK / UNREACHABLE). */
    async insertFollowUpReminder(data, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO care_reminders (
           branch_id, customer_id, source_order_id, assigned_sale_user_id,
           paid_box_quantity, reminder_days, due_date, status, parent_reminder_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7::date,'PENDING',$8)
         RETURNING id, branch_id, customer_id, source_order_id, assigned_sale_user_id,
                   paid_box_quantity, reminder_days,
                   TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                   status, parent_reminder_id, closed_at, created_at`,
        [
          data.branchId,
          data.customerId,
          data.sourceOrderId,
          data.assignedSaleUserId,
          data.paidBoxQuantity,
          data.reminderDays,
          data.dueDate,
          data.parentReminderId,
        ],
      );
      return rows[0] ?? null;
    },

    /** Chuyển trạng thái chăm sóc khách sang PAUSED kèm lý do. */
    async pauseCustomerCare(customerId, reason, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE customers
         SET care_status = 'PAUSED', care_pause_reason = $2, care_paused_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, care_status, care_pause_reason, care_paused_at`,
        [customerId, reason],
      );
      return rows[0] ?? null;
    },

    /** Bật lại chăm sóc khách từ PAUSED sang ACTIVE. */
    async resumeCustomerCare(customerId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE customers
         SET care_status = 'ACTIVE', care_pause_reason = NULL, care_paused_at = NULL, updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, care_status, care_pause_reason, care_paused_at`,
        [customerId],
      );
      return rows[0] ?? null;
    },

    /** Chèn lịch sử chăm sóc; trả null nếu đã ghi kết quả cho nhắc việc này. */
    async insertCustomerCareLog(data, client) {
      const runner = client ?? requirePool();
      try {
        const { rows } = await runner.query(
          `INSERT INTO customer_care_logs (
             branch_id, customer_id, care_reminder_id, actor_user_id,
             outcome_code, taste_reason, next_follow_up_date,
             follow_up_reminder_id, note
           ) VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8,$9)
           RETURNING id, branch_id, customer_id, care_reminder_id, actor_user_id,
                     outcome_code, taste_reason,
                     TO_CHAR(next_follow_up_date, 'YYYY-MM-DD') AS next_follow_up_date,
                     follow_up_reminder_id, note, contacted_at, created_at`,
          [
            data.branchId ?? null,
            data.customerId,
            data.careReminderId ?? null,
            data.actorUserId,
            data.outcomeCode,
            data.tasteReason ?? null,
            data.nextFollowUpDate ?? null,
            data.followUpReminderId ?? null,
            data.note ?? null,
          ],
        );
        return rows[0] ?? null;
      } catch (err) {
        if (
          err?.code === "23505" &&
          err?.constraint === "uq_customer_care_logs_reminder_outcome"
        ) {
          return null;
        }
        throw err;
      }
    },

    /** Danh sách lịch sử chăm sóc phân trang (2 truy vấn song song). */
    async listCustomerCareLogs({ customerId, page, limit }) {
      const pool = requirePool();
      const offset = (page - 1) * limit;
      const [countRes, listRes] = await Promise.all([
        pool.query(
          `SELECT COUNT(*)::int AS total
           FROM customer_care_logs l
           WHERE l.customer_id = $1 AND l.deleted_at IS NULL`,
          [customerId],
        ),
        pool.query(
          `SELECT l.id, l.branch_id, b.name AS branch_name,
                  l.customer_id, l.care_reminder_id, l.actor_user_id,
                  u.full_name AS actor_name, l.outcome_code, l.taste_reason,
                  TO_CHAR(l.next_follow_up_date, 'YYYY-MM-DD') AS next_follow_up_date,
                  l.follow_up_reminder_id, l.note, l.contacted_at, l.created_at
           FROM customer_care_logs l
           LEFT JOIN branches b ON b.id = l.branch_id
           JOIN users u ON u.id = l.actor_user_id
           WHERE l.customer_id = $1 AND l.deleted_at IS NULL
           ORDER BY l.contacted_at DESC, l.id DESC
           LIMIT $2 OFFSET $3`,
          [customerId, limit, offset],
        ),
      ]);
      return {
        items: listRes.rows,
        total: countRes.rows[0]?.total ?? 0,
      };
    },

    /** Hồ sơ chăm sóc khách kèm các chi nhánh liên quan để kiểm phạm vi CN. */
    async findCustomerCareProfile(customerId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT c.id, c.full_name, c.phone, c.default_address, c.loyalty_stamp_count,
                c.care_owner_user_id, u.full_name AS care_owner_name,
                c.care_status, c.care_pause_reason, c.care_paused_at,
                c.has_active_monthly_plan,
                COALESCE(
                  (SELECT ARRAY_AGG(DISTINCT bid)::bigint[] FROM (
                     SELECT cr_in.branch_id AS bid FROM care_reminders cr_in
                     WHERE cr_in.customer_id = c.id AND cr_in.deleted_at IS NULL
                     UNION
                     SELECT o_in.branch_id AS bid FROM orders o_in
                     WHERE o_in.customer_id = c.id AND o_in.deleted_at IS NULL
                   ) sub),
                  ARRAY[]::bigint[]
                ) AS branch_ids,
                (SELECT cr_latest.branch_id FROM care_reminders cr_latest
                 WHERE cr_latest.customer_id = c.id AND cr_latest.deleted_at IS NULL
                 ORDER BY cr_latest.created_at DESC, cr_latest.id DESC LIMIT 1) AS latest_branch_id
         FROM customers c
         LEFT JOIN users u ON u.id = c.care_owner_user_id
         WHERE c.id = $1 AND c.deleted_at IS NULL`,
        [customerId],
      );
      return rows[0] ?? null;
    },

    /** Lấy nhắc việc PENDING hiện tại của khách (nếu có). */
    async findPendingReminderByCustomerId(customerId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT ${SELECT_REMINDER_COLUMNS}
         FROM care_reminders cr
         JOIN branches b ON b.id = cr.branch_id
         JOIN customers c ON c.id = cr.customer_id
         LEFT JOIN orders o ON o.id = cr.source_order_id
         JOIN users u ON u.id = cr.assigned_sale_user_id
         WHERE cr.customer_id = $1 AND cr.status = 'PENDING' AND cr.deleted_at IS NULL
         LIMIT 1`,
        [customerId],
      );
      return rows[0] ?? null;
    },
  };
}

export default createCareReminderRepository;
