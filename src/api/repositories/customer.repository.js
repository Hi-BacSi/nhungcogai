/**
 * repositories/customer.repository.js — Truy vấn khách hàng, danh bạ & thẻ tích điểm
 * (UC-09, UC-16, UC-25, UC-26, UC-35).
 *
 * Chỉ đọc/ghi CSDL. Việc che PII (SĐT/địa chỉ) và kiểm tra quyền 2 trục do service quyết định.
 * Mọi hàm ghi nhận `client` tùy chọn để chạy trong `withTransaction`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

const SORT_COLUMN_MAP = Object.freeze({
  created_at: "c.created_at",
  full_name: "c.full_name",
  loyalty_stamp_count: "c.loyalty_stamp_count",
  last_order_at: "last_order_at",
  total_spent_vnd: "total_spent_vnd",
});

const CUSTOMER_BASE_COLUMNS = `
  c.id,
  c.phone,
  c.full_name,
  c.default_address,
  c.primary_branch_id,
  c.source_channel,
  c.tags,
  c.note,
  c.has_prior_delivery_history,
  c.is_anonymized,
  c.anonymized_at,
  c.anonymized_reason,
  c.care_owner_user_id,
  c.care_status,
  c.care_pause_reason,
  c.care_paused_at,
  c.has_active_monthly_plan,
  c.loyalty_stamp_count,
  c.created_at,
  c.updated_at
`;

const CUSTOMER_STATS_JOIN = `
  LEFT JOIN LATERAL (
    SELECT
      COUNT(DISTINCT o.id)::int AS total_completed_orders,
      COALESCE(SUM(oi_paid.paid_box_quantity), 0)::int AS total_boxes_purchased,
      COALESCE(SUM(COALESCE(op.amount_paid_vnd, o.total_payable_vnd)), 0)::int AS total_spent_vnd,
      MAX(COALESCE(op.paid_at, o.created_at)) AS last_order_at
    FROM orders o
    LEFT JOIN order_payments op ON op.order_id = o.id AND op.deleted_at IS NULL
    LEFT JOIN LATERAL (
      SELECT COALESCE(SUM(oi.paid_quantity), 0)::int AS paid_box_quantity
      FROM order_items oi
      WHERE oi.order_id = o.id AND oi.deleted_at IS NULL
    ) oi_paid ON true
    WHERE o.customer_id = c.id
      AND o.status = 'COMPLETED'
      AND o.deleted_at IS NULL
  ) stats ON true
`;

function buildDirectoryWhere({
  isGlobal = true,
  branchIds = null,
  branchId = null,
  careOwnerUserId = null,
  sourceChannel = null,
  tag = null,
  careStatus = null,
  inactiveDays = null,
  q = null,
}) {
  const conditions = ["c.deleted_at IS NULL"];
  const params = [];

  if (branchId != null) {
    params.push(Number(branchId));
    conditions.push(`c.primary_branch_id = $${params.length}`);
  } else if (!isGlobal) {
    const numericIds = (branchIds ?? []).map(Number).filter(Number.isInteger);
    if (numericIds.length === 0) return { emptyScope: true, conditions, params };
    params.push(numericIds);
    conditions.push(`c.primary_branch_id = ANY($${params.length}::bigint[])`);
  }

  if (careOwnerUserId != null) {
    params.push(Number(careOwnerUserId));
    conditions.push(`c.care_owner_user_id = $${params.length}`);
  }

  if (sourceChannel) {
    params.push(sourceChannel);
    conditions.push(`c.source_channel = $${params.length}`);
  }

  if (tag) {
    params.push(tag);
    conditions.push(`$${params.length} = ANY(c.tags)`);
  }

  if (careStatus) {
    params.push(careStatus);
    conditions.push(`c.care_status = $${params.length}`);
  }

  if (inactiveDays != null) {
    params.push(Number(inactiveDays));
    conditions.push(
      `(stats.last_order_at IS NULL OR stats.last_order_at < NOW() - ($${params.length} * INTERVAL '1 day'))`,
    );
  }

  if (q) {
    const phoneLike = `%${String(q).replace(/\D/g, "")}%`;
    const nameLike = `%${String(q).trim()}%`;
    params.push(phoneLike, nameLike);
    conditions.push(
      `(($${params.length - 1} <> '%%' AND c.phone ILIKE $${params.length - 1}) OR c.full_name ILIKE $${params.length})`,
    );
  }

  return { emptyScope: false, conditions, params };
}

/**
 * Tạo repository khách hàng.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createCustomerRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  async function withTransaction(fn) {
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
  }

  return {
    withTransaction,

    /**
     * Tra cứu khách cho ô gợi ý ở SCR-06 theo SĐT (đầu số / 4 số cuối) hoặc tên.
     * Ngoại lệ NĐ 13/2023 (docs/api.md Mục 1.8): tối đa 5 dòng, không trả `meta.total`.
     */
    async searchCustomers({ q, limit = 5 }) {
      const pool = requirePool();
      const keyword = String(q ?? "").trim();
      if (keyword.length < 3) return [];

      const phoneLike = `%${keyword.replace(/\D/g, "")}%`;
      const nameLike = `%${keyword}%`;

      const { rows } = await pool.query(
        `SELECT c.id,
                c.phone,
                c.full_name,
                c.default_address,
                c.note,
                c.loyalty_stamp_count,
                c.care_owner_user_id,
                o.last_order_at,
                o.last_order_code
         FROM customers c
         LEFT JOIN LATERAL (
           SELECT ord.created_at AS last_order_at, ord.order_code AS last_order_code
           FROM orders ord
           WHERE ord.customer_id = c.id AND ord.deleted_at IS NULL
           ORDER BY ord.created_at DESC
           LIMIT 1
         ) o ON true
         WHERE c.deleted_at IS NULL
           AND c.is_anonymized = false
           AND (
             ($2 <> '%%' AND c.phone ILIKE $2)
             OR c.full_name ILIKE $3
           )
         ORDER BY (c.phone ILIKE $1) DESC, c.created_at DESC, c.id DESC
         LIMIT $4`,
        [phoneLike, phoneLike, nameLike, Math.min(Math.max(Number(limit) || 5, 1), 5)],
      );

      return rows;
    },

    /** Tìm khách chính xác theo SĐT đã chuẩn hoá (dùng khi lưu đơn / chặn trùng). */
    async findByPhone(phone, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT ${CUSTOMER_BASE_COLUMNS}
         FROM customers c
         WHERE c.deleted_at IS NULL AND c.phone = $1
         LIMIT 1`,
        [phone],
      );
      return rows[0] ?? null;
    },

    /** Khóa dòng khách FOR UPDATE (dùng cho cộng/trừ tem và cập nhật hồ sơ). */
    async findByIdForUpdate(customerId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT ${CUSTOMER_BASE_COLUMNS}
         FROM customers c
         WHERE c.deleted_at IS NULL AND c.id = $1
         FOR UPDATE`,
        [customerId],
      );
      return rows[0] ?? null;
    },

    /** Đọc 1 khách theo ID (kèm tên chi nhánh và tên người phụ trách). */
    async findCustomerById(customerId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT ${CUSTOMER_BASE_COLUMNS},
                b.name AS primary_branch_name,
                u.full_name AS care_owner_name
         FROM customers c
         LEFT JOIN branches b ON b.id = c.primary_branch_id
         LEFT JOIN users u ON u.id = c.care_owner_user_id
         WHERE c.deleted_at IS NULL AND c.id = $1
         LIMIT 1`,
        [customerId],
      );
      return rows[0] ?? null;
    },

    /** Tạo khách mới tối giản (dùng nội bộ UC-09/UC-16/UC-37 khi lên đơn). */
    async createCustomer(
      {
        phone,
        fullName,
        defaultAddress = null,
        careOwnerUserId,
        primaryBranchId = null,
        hasPriorDeliveryHistory = false,
      },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO customers AS c (
           phone, full_name, default_address, care_owner_user_id, primary_branch_id,
           has_prior_delivery_history
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${CUSTOMER_BASE_COLUMNS}`,
        [
          phone,
          fullName,
          defaultAddress,
          careOwnerUserId,
          primaryBranchId,
          Boolean(hasPriorDeliveryHistory),
        ],
      );
      return rows[0];
    },

    /** Tạo hồ sơ khách đầy đủ từ UC-35. */
    async createCustomerFull(data, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO customers AS c (
           phone, full_name, default_address, primary_branch_id, care_owner_user_id,
           source_channel, tags, note, has_prior_delivery_history, loyalty_stamp_count
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::text[], $8, $9, $10)
         RETURNING ${CUSTOMER_BASE_COLUMNS}`,
        [
          data.phone,
          data.fullName,
          data.defaultAddress ?? null,
          data.primaryBranchId ?? null,
          data.careOwnerUserId,
          data.sourceChannel ?? null,
          data.tags ?? [],
          data.note ?? null,
          Boolean(data.hasPriorDeliveryHistory),
          data.loyaltyStampCount ?? 0,
        ],
      );
      return rows[0];
    },

    /** Cập nhật hồ sơ khách khi khách nhập tên/địa chỉ khác lần trước (UC-09). */
    async updateCustomerProfile(customerId, { fullName, defaultAddress }, client = null) {
      const runner = client ?? requirePool();
      const sets = [];
      const values = [];

      if (typeof fullName === "string" && fullName.trim() !== "") {
        values.push(fullName.trim());
        sets.push(`full_name = $${values.length}`);
      }
      if (defaultAddress !== undefined && defaultAddress !== null) {
        values.push(defaultAddress);
        sets.push(`default_address = $${values.length}`);
      }
      if (sets.length === 0) return null;

      values.push(customerId);
      const { rows } = await runner.query(
        `UPDATE customers c
         SET ${sets.join(", ")}, updated_at = NOW()
         WHERE c.id = $${values.length} AND c.deleted_at IS NULL
         RETURNING ${CUSTOMER_BASE_COLUMNS}`,
        values,
      );
      return rows[0] ?? null;
    },

    /** Cập nhật hồ sơ khách đầy đủ (UC-35) — chỉ ghi các trường có trong `patch`. */
    async updateCustomerFull(customerId, patch, client = null) {
      const runner = client ?? requirePool();
      const columnMap = {
        fullName: "full_name",
        defaultAddress: "default_address",
        primaryBranchId: "primary_branch_id",
        careOwnerUserId: "care_owner_user_id",
        sourceChannel: "source_channel",
        tags: "tags",
        note: "note",
        hasPriorDeliveryHistory: "has_prior_delivery_history",
      };
      const sets = [];
      const values = [];
      for (const [key, col] of Object.entries(columnMap)) {
        if (patch[key] === undefined) continue;
        values.push(patch[key]);
        const cast = key === "tags" ? "::text[]" : "";
        sets.push(`${col} = $${values.length}${cast}`);
      }
      if (sets.length === 0) return null;
      values.push(customerId);
      const { rows } = await runner.query(
        `UPDATE customers c
         SET ${sets.join(", ")}, updated_at = NOW()
         WHERE c.id = $${values.length} AND c.deleted_at IS NULL
         RETURNING ${CUSTOMER_BASE_COLUMNS}`,
        values,
      );
      return rows[0] ?? null;
    },

    /** Danh sách khách hàng phân trang kèm 4 chỉ số động từ đơn COMPLETED (UC-35, SCR-16). */
    async listCustomerDirectory({ filters, pagination, sort }) {
      const pool = requirePool();
      const where = buildDirectoryWhere(filters);
      if (where.emptyScope) return { items: [], total: 0 };

      const whereSql = `WHERE ${where.conditions.join(" AND ")}`;
      const sortCol = SORT_COLUMN_MAP[sort?.sortBy] ?? "c.created_at";
      const dir = sort?.sortDir === "DESC" ? "DESC" : "ASC";
      const offset = (pagination.page - 1) * pagination.limit;
      const listParams = [...where.params, pagination.limit, offset];

      const [countRes, listRes] = await Promise.all([
        pool.query(
          `SELECT COUNT(*)::int AS total
           FROM customers c
           ${CUSTOMER_STATS_JOIN}
           ${whereSql}`,
          where.params,
        ),
        pool.query(
          `SELECT ${CUSTOMER_BASE_COLUMNS},
                  b.name AS primary_branch_name,
                  u.full_name AS care_owner_name,
                  stats.total_completed_orders,
                  stats.total_boxes_purchased,
                  stats.total_spent_vnd,
                  stats.last_order_at
           FROM customers c
           LEFT JOIN branches b ON b.id = c.primary_branch_id
           LEFT JOIN users u ON u.id = c.care_owner_user_id
           ${CUSTOMER_STATS_JOIN}
           ${whereSql}
           ORDER BY ${sortCol} ${dir} NULLS LAST, c.id DESC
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

    /** Thống kê đơn hàng hoàn tất & món/kênh mua quen cho Hồ sơ 360° (UC-35). */
    async getCustomerStatsDetail(customerId) {
      const pool = requirePool();
      const [statsRes, favProductRes, prefMethodRes, deliveryCheckRes] = await Promise.all([
        pool.query(
          `SELECT
             COUNT(DISTINCT o.id)::int AS total_completed_orders,
             COALESCE(SUM(oi_paid.paid_box_quantity), 0)::int AS total_boxes_purchased,
             COALESCE(SUM(COALESCE(op.amount_paid_vnd, o.total_payable_vnd)), 0)::int AS total_spent_vnd,
             MAX(COALESCE(op.paid_at, o.created_at)) AS last_order_at
           FROM orders o
           LEFT JOIN order_payments op ON op.order_id = o.id AND op.deleted_at IS NULL
           LEFT JOIN LATERAL (
             SELECT COALESCE(SUM(oi.paid_quantity), 0)::int AS paid_box_quantity
             FROM order_items oi
             WHERE oi.order_id = o.id AND oi.deleted_at IS NULL
           ) oi_paid ON true
           WHERE o.customer_id = $1 AND o.status = 'COMPLETED' AND o.deleted_at IS NULL`,
          [customerId],
        ),
        pool.query(
          `SELECT p.name AS product_name, SUM(oi.paid_quantity)::int AS total_boxes
           FROM orders o
           JOIN order_items oi ON oi.order_id = o.id AND oi.deleted_at IS NULL
           JOIN products p ON p.id = oi.product_id
           WHERE o.customer_id = $1 AND o.status = 'COMPLETED' AND o.deleted_at IS NULL
           GROUP BY p.name
           ORDER BY total_boxes DESC, p.name ASC
           LIMIT 1`,
          [customerId],
        ),
        pool.query(
          `SELECT o.delivery_method, COUNT(*)::int AS order_count
           FROM orders o
           WHERE o.customer_id = $1 AND o.status = 'COMPLETED' AND o.deleted_at IS NULL
           GROUP BY o.delivery_method
           ORDER BY order_count DESC, o.delivery_method ASC
           LIMIT 1`,
          [customerId],
        ),
        pool.query(
          `SELECT 1
           FROM orders o
           WHERE o.customer_id = $1
             AND o.status = 'COMPLETED'
             AND o.delivery_method = 'INTERNAL_BIKE'
             AND o.deleted_at IS NULL
           LIMIT 1`,
          [customerId],
        ),
      ]);

      return {
        ...(statsRes.rows[0] ?? {
          total_completed_orders: 0,
          total_boxes_purchased: 0,
          total_spent_vnd: 0,
          last_order_at: null,
        }),
        favorite_product: favProductRes.rows[0]?.product_name ?? null,
        preferred_delivery_method: prefMethodRes.rows[0]?.delivery_method ?? null,
        has_completed_bike_delivery: deliveryCheckRes.rows.length > 0,
      };
    },

    /** Đơn hàng gần nhất của khách cho Hồ sơ 360° (UC-35). */
    async listCustomerOrders(customerId, limit = 20) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT o.id, o.order_code, o.created_at, o.status, o.payment_status,
                o.delivery_method, o.total_payable_vnd, o.is_historical, b.name AS branch_name,
                COALESCE((SELECT SUM(oi.total_quantity) FROM order_items oi WHERE oi.order_id = o.id AND oi.deleted_at IS NULL), 0)::int AS total_quantity
         FROM orders o
         LEFT JOIN branches b ON b.id = o.branch_id
         WHERE o.customer_id = $1 AND o.deleted_at IS NULL
         ORDER BY o.created_at DESC, o.id DESC
         LIMIT $2`,
        [customerId, limit],
      );
      return rows;
    },

    /** Sổ cái thẻ tích điểm gần nhất của khách (UC-35). */
    async listCustomerLoyaltyLedgers(customerId, limit = 50) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT l.id, l.order_id, l.event_type, l.delta_stamps, l.note, l.created_at,
                u.full_name AS actor_name, o.order_code
         FROM customer_loyalty_ledgers l
         LEFT JOIN users u ON u.id = l.created_by_user_id
         LEFT JOIN orders o ON o.id = l.order_id
         WHERE l.customer_id = $1 AND l.deleted_at IS NULL
         ORDER BY l.created_at DESC, l.id DESC
         LIMIT $2`,
        [customerId, limit],
      );
      return rows;
    },

    /** Lịch sử chăm sóc gần nhất của khách (UC-35). */
    async listCustomerCareLogs(customerId, limit = 30) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT cl.id, cl.branch_id, cl.care_reminder_id, cl.actor_user_id,
                u.full_name AS actor_name, cl.outcome_code, cl.taste_reason,
                TO_CHAR(cl.next_follow_up_date, 'YYYY-MM-DD') AS next_follow_up_date,
                cl.follow_up_reminder_id, cl.note, cl.contacted_at, cl.created_at
         FROM customer_care_logs cl
         LEFT JOIN users u ON u.id = cl.actor_user_id
         WHERE cl.customer_id = $1 AND cl.deleted_at IS NULL
         ORDER BY cl.contacted_at DESC, cl.id DESC
         LIMIT $2`,
        [customerId, limit],
      );
      return rows;
    },

    /** Lịch nhắc PENDING hiện tại của khách (UC-35/UC-25). */
    async findPendingReminderByCustomerId(customerId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT cr.id, cr.branch_id, b.name AS branch_name, cr.customer_id,
                cr.source_order_id, o.order_code, cr.assigned_sale_user_id,
                u.full_name AS assigned_sale_name, cr.paid_box_quantity,
                cr.reminder_days, TO_CHAR(cr.due_date, 'YYYY-MM-DD') AS due_date,
                cr.status, cr.closed_at, cr.created_at
         FROM care_reminders cr
         LEFT JOIN branches b ON b.id = cr.branch_id
         LEFT JOIN orders o ON o.id = cr.source_order_id
         LEFT JOIN users u ON u.id = cr.assigned_sale_user_id
         WHERE cr.customer_id = $1 AND cr.status = 'PENDING' AND cr.deleted_at IS NULL
         LIMIT 1`,
        [customerId],
      );
      return rows[0] ?? null;
    },

    /** Chèn bút toán khởi tạo số lần tích OPENING_BALANCE (UC-35). */
    async insertOpeningLoyaltyLedger(
      { customerId, branchId, createdByUserId, deltaStamps, note },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO customer_loyalty_ledgers (
           customer_id, order_id, branch_id, created_by_user_id, event_type, delta_stamps, note
         )
         VALUES ($1, NULL, $2, $3, 'OPENING_BALANCE', $4, $5)
         RETURNING id, customer_id, order_id, branch_id, created_by_user_id, event_type, delta_stamps, note, created_at`,
        [customerId, branchId, createdByUserId, deltaStamps, note],
      );
      return rows[0] ?? null;
    },

    /** Chèn nhắc gọi đầu tiên thủ công (source_order_id = NULL, UC-35). */
    async insertInitialCareReminder(
      { branchId, customerId, assignedSaleUserId, dueDate, reminderDays },
      client = null,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO care_reminders (
           branch_id, customer_id, source_order_id, assigned_sale_user_id,
           paid_box_quantity, reminder_days, due_date, status
         )
         VALUES ($1, $2, NULL, $3, NULL, $4, $5::date, 'PENDING')
         RETURNING id, branch_id, customer_id, source_order_id, assigned_sale_user_id,
                   paid_box_quantity, reminder_days, TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                   status, closed_at, created_at`,
        [branchId, customerId, assignedSaleUserId, reminderDays, dueDate],
      );
      return rows[0] ?? null;
    },

    /** Đọc 1 người dùng đang hoạt động để gán người phụ trách / kiểm quyền. */
    async findActiveUserById(userId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, username, full_name, is_active
         FROM users
         WHERE id = $1 AND is_active = true AND deleted_at IS NULL
         LIMIT 1`,
        [userId],
      );
      return rows[0] ?? null;
    },

    /** Danh sách nhân sự có thể phụ trách khách (ADMIN / SALE_CSKH đang hoạt động). */
    async listAssignableCareOwners(client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT DISTINCT u.id, u.full_name, u.username
         FROM users u
         JOIN user_branch_roles ubr ON ubr.user_id = u.id
         JOIN roles r ON r.id = ubr.role_id
         WHERE r.code IN ('ADMIN', 'SALE_CSKH')
           AND r.deleted_at IS NULL
           AND u.is_active = true AND u.deleted_at IS NULL
           AND ubr.is_active = true AND ubr.deleted_at IS NULL
         ORDER BY u.full_name ASC, u.id ASC`,
      );
      return rows;
    },

    /** Đọc 1 nhân sự đang hoạt động có vai trò ADMIN hoặc SALE_CSKH để gán phụ trách khách. */
    async findAssignableCareOwnerById(userId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT DISTINCT u.id, u.full_name, u.username
         FROM users u
         JOIN user_branch_roles ubr ON ubr.user_id = u.id
         JOIN roles r ON r.id = ubr.role_id
         WHERE u.id = $1
           AND r.code IN ('ADMIN', 'SALE_CSKH')
           AND r.deleted_at IS NULL
           AND u.is_active = true AND u.deleted_at IS NULL
           AND ubr.is_active = true AND ubr.deleted_at IS NULL
         LIMIT 1`,
        [userId],
      );
      return rows[0] ?? null;
    },

    /** Đọc 1 chi nhánh đang hoạt động. */
    async findBranchById(branchId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE id = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [branchId],
      );
      return rows[0] ?? null;
    },

    /** Chi nhánh ACTIVE đầu tiên (mặc định SG khi ADMIN không truyền `primary_branch_id`). */
    async findFirstActiveBranch(client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE status = 'ACTIVE' AND deleted_at IS NULL
         ORDER BY id ASC
         LIMIT 1`,
      );
      return rows[0] ?? null;
    },

    /** Ghi đè số tem tích điểm (đã tính sẵn ở tầng service). */
    async updateLoyaltyStampCount(customerId, stampCount, client = null) {
      const runner = client ?? requirePool();
      await runner.query(
        `UPDATE customers SET loyalty_stamp_count = $1, updated_at = NOW()
         WHERE id = $2 AND deleted_at IS NULL`,
        [stampCount, customerId],
      );
    },

    /** Đọc tập khách theo mảng SĐT chuẩn hóa (1 truy vấn batch cho UC-36). */
    async findCustomersByPhones(phones, client = null) {
      const runner = client ?? requirePool();
      if (!Array.isArray(phones) || phones.length === 0) return [];
      const { rows } = await runner.query(
        `SELECT ${CUSTOMER_BASE_COLUMNS}
         FROM customers c
         WHERE c.deleted_at IS NULL
           AND c.phone = ANY($1::text[])`,
        [phones],
      );
      return rows;
    },

    /** Danh sách chi nhánh đang hoạt động (1 truy vấn batch cho UC-36). */
    async listActiveBranches(client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE deleted_at IS NULL AND status = 'ACTIVE'
         ORDER BY id ASC`,
      );
      return rows;
    },

    /** Đọc tập người dùng đang hoạt động theo danh sách username (1 truy vấn batch). */
    async findActiveUsersByUsernames(usernames, client = null) {
      const runner = client ?? requirePool();
      if (!Array.isArray(usernames) || usernames.length === 0) return [];
      const lowered = usernames.map((u) => String(u).trim().toLowerCase());
      const { rows } = await runner.query(
        `SELECT id, username, full_name
         FROM users
         WHERE is_active = true
           AND deleted_at IS NULL
           AND LOWER(username) = ANY($1::text[])`,
        [lowered],
      );
      return rows;
    },

    /** Chèn nhiều khách cùng lúc bằng 1 câu jsonb_to_recordset (không query trong vòng lặp). */
    async bulkInsertCustomers(rows, client = null) {
      const runner = client ?? requirePool();
      if (!Array.isArray(rows) || rows.length === 0) return [];
      const payload = JSON.stringify(
        rows.map((r) => ({
          phone: r.phone,
          full_name: r.fullName,
          default_address: r.defaultAddress ?? null,
          primary_branch_id: r.primaryBranchId ?? null,
          care_owner_user_id: r.careOwnerUserId,
          source_channel: r.sourceChannel ?? null,
          tags: Array.isArray(r.tags) ? r.tags : [],
          note: r.note ?? null,
          has_prior_delivery_history: Boolean(r.hasPriorDeliveryHistory),
          loyalty_stamp_count: Number(r.loyaltyStampCount ?? r.openingStamps ?? 0),
        })),
      );
      const { rows: inserted } = await runner.query(
        `INSERT INTO customers AS c (
           phone, full_name, default_address, primary_branch_id, care_owner_user_id,
           source_channel, tags, note, has_prior_delivery_history, loyalty_stamp_count
         )
         SELECT
           r.phone,
           r.full_name,
           r.default_address,
           r.primary_branch_id,
           r.care_owner_user_id,
           r.source_channel,
           COALESCE(ARRAY(SELECT jsonb_array_elements_text(r.tags)), '{}'::text[]),
           r.note,
           r.has_prior_delivery_history,
           r.loyalty_stamp_count
         FROM jsonb_to_recordset($1::jsonb) AS r(
           phone text,
           full_name text,
           default_address text,
           primary_branch_id bigint,
           care_owner_user_id bigint,
           source_channel text,
           tags jsonb,
           note text,
           has_prior_delivery_history boolean,
           loyalty_stamp_count int
         )
         RETURNING ${CUSTOMER_BASE_COLUMNS}`,
        [payload],
      );
      return inserted;
    },

    /** Điền bổ sung các trường đang trống cho khách trùng SĐT (1 câu UPDATE batch). */
    async bulkFillEmptyCustomers(rows, client = null) {
      const runner = client ?? requirePool();
      if (!Array.isArray(rows) || rows.length === 0) return [];
      const payload = JSON.stringify(
        rows.map((r) => ({
          id: Number(r.id),
          default_address: r.defaultAddress ?? null,
          primary_branch_id: r.primaryBranchId ?? null,
          source_channel: r.sourceChannel ?? null,
          tags: Array.isArray(r.tags) ? r.tags : [],
          note: r.note ?? null,
        })),
      );
      const { rows: updated } = await runner.query(
        `UPDATE customers AS c
         SET
           default_address = COALESCE(NULLIF(btrim(c.default_address), ''), v.default_address),
           primary_branch_id = COALESCE(c.primary_branch_id, v.primary_branch_id),
           source_channel = COALESCE(c.source_channel, v.source_channel),
           tags = CASE
             WHEN cardinality(c.tags) = 0
               AND v.tags IS NOT NULL
               AND jsonb_array_length(v.tags) > 0
             THEN ARRAY(SELECT jsonb_array_elements_text(v.tags))
             ELSE c.tags
           END,
           note = COALESCE(NULLIF(btrim(c.note), ''), v.note),
           updated_at = NOW()
         FROM jsonb_to_recordset($1::jsonb) AS v(
           id bigint,
           default_address text,
           primary_branch_id bigint,
           source_channel text,
           tags jsonb,
           note text
         )
         WHERE c.id = v.id
           AND c.deleted_at IS NULL
           AND c.is_anonymized = false
         RETURNING ${CUSTOMER_BASE_COLUMNS}`,
        [payload],
      );
      return updated;
    },

    /** Chèn nhiều bút toán khởi tạo tích điểm OPENING_BALANCE (1 câu batch). */
    async bulkInsertOpeningLoyaltyLedgers(rows, client = null) {
      const runner = client ?? requirePool();
      if (!Array.isArray(rows) || rows.length === 0) return [];
      const payload = JSON.stringify(
        rows.map((r) => ({
          customer_id: Number(r.customerId),
          branch_id: Number(r.branchId),
          created_by_user_id: Number(r.createdByUserId),
          delta_stamps: Number(r.deltaStamps),
          note: r.note,
        })),
      );
      const { rows: inserted } = await runner.query(
        `INSERT INTO customer_loyalty_ledgers (
           customer_id, order_id, branch_id, created_by_user_id, event_type, delta_stamps, note
         )
         SELECT
           r.customer_id,
           NULL,
           r.branch_id,
           r.created_by_user_id,
           'OPENING_BALANCE',
           r.delta_stamps,
           r.note
         FROM jsonb_to_recordset($1::jsonb) AS r(
           customer_id bigint,
           branch_id bigint,
           created_by_user_id bigint,
           delta_stamps int,
           note text
         )
         RETURNING id, customer_id, delta_stamps, note`,
        [payload],
      );
      return inserted;
    },

    /** Ẩn danh khách Cách A (NĐ 13/2023): xóa PII, giữ nguyên đơn hàng/thanh toán. */
    async anonymizeCustomerById(customerId, { reason }, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE customers AS c
         SET
           full_name = 'Khách đã ẩn danh',
           phone = NULL,
           default_address = NULL,
           note = NULL,
           tags = '{}'::text[],
           is_anonymized = true,
           anonymized_at = NOW(),
           anonymized_reason = $2,
           updated_at = NOW()
         WHERE c.id = $1
           AND c.deleted_at IS NULL
           AND c.is_anonymized = false
         RETURNING ${CUSTOMER_BASE_COLUMNS}`,
        [customerId, reason],
      );
      return rows[0] ?? null;
    },

    /** Đóng toàn bộ lịch nhắc PENDING của khách khi ẩn danh, trả về số dòng đã đóng. */
    async cancelPendingRemindersByCustomerId(customerId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE care_reminders
         SET status = 'CANCELLED', closed_at = NOW(), updated_at = NOW()
         WHERE customer_id = $1
           AND status = 'PENDING'
           AND deleted_at IS NULL
         RETURNING id`,
        [customerId],
      );
      return rows.length;
    },

    /** Chuyển lịch nhắc PENDING hiện có của khách sang người phụ trách mới (UC-35 / UC-25). */
    async reassignPendingRemindersByCustomerId(customerId, nextOwnerUserId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE care_reminders
         SET assigned_sale_user_id = $2, updated_at = NOW()
         WHERE customer_id = $1
           AND status = 'PENDING'
           AND deleted_at IS NULL
         RETURNING id`,
        [customerId, nextOwnerUserId],
      );
      return rows.length;
    },
  };
}

export default createCustomerRepository;
