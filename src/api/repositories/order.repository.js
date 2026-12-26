/**
 * repositories/order.repository.js — Truy vấn đơn hàng, tồn kho FEFO, thu tiền, tích điểm.
 *
 * Chỉ đọc/ghi CSDL. Mọi luật nghiệp vụ (quyền, trạng thái hợp lệ, thông báo lỗi) nằm ở service.
 *
 * Điểm quan trọng: `withTransaction(fn)` là CỬA DUY NHẤT để ghi nhiều bảng cùng lúc.
 * Service nhận `client` bên trong callback; hỏng bất kỳ bước nào → `ROLLBACK` toàn bộ.
 */

import { getPool } from "../db/pool.js";
import { addDaysToYmd, formatLocalDateYmd } from "../lib/date-vn.js";

const EFFECTIVE_ORDER_TIME_SQL =
  "CASE WHEN o.is_historical THEN COALESCE(op.paid_at, o.created_at) ELSE o.created_at END";

const SORT_COLUMN_MAP = Object.freeze({
  created_at: EFFECTIVE_ORDER_TIME_SQL,
  paid_at: "op.paid_at",
  order_code: "o.order_code",
  delivery_scheduled_at: "o.delivery_scheduled_at",
  total_payable_vnd: "o.total_payable_vnd",
  status: "o.status",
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

/**
 * Tạo repository đơn hàng.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createOrderRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    /**
     * Chạy `fn(client)` trong một transaction. Commit khi thành công, ROLLBACK khi ném lỗi.
     * @template T
     * @param {(client: import("pg").PoolClient) => Promise<T>} fn
     * @returns {Promise<T>}
     */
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
          // Không để lỗi rollback che lỗi gốc (lỗi gốc mới là thứ người dùng cần).
        }
        throw err;
      } finally {
        client.release();
      }
    },

    // ---------------------------------------------------------------- DANH SÁCH

    /**
     * Liệt kê đơn có phân trang + lọc theo chi nhánh/trạng thái/ngày/từ khoá.
     * @param {{
     *   allowedBranchIds?: string[] | null,
     *   isGlobal?: boolean,
     *   branchId?: number | null,
     *   statuses?: string[],
     *   deliveryMethod?: string | null,
     *   paymentStatus?: string | null,
     *   q?: string | null,
     *   from: string,
     *   to: string,
     *   sortBy?: string,
     *   sortDir?: "ASC" | "DESC",
     *   page?: number,
     *   limit?: number,
     *   shipperUserId?: number | null,
     * }} params
     * @returns {Promise<{ rows: object[], total: number }>}
     */
    async listOrders({
      allowedBranchIds = null,
      isGlobal = true,
      branchId = null,
      statuses = [],
      deliveryMethod = null,
      paymentStatus = null,
      q = null,
      from,
      to,
      sortBy = "created_at",
      sortDir = "DESC",
      page = 1,
      limit = 20,
      shipperUserId = null,
    }) {
      const pool = requirePool();
      const where = ["o.deleted_at IS NULL"];
      const values = [];

      if (branchId != null) {
        values.push(Number(branchId));
        where.push(`o.branch_id = $${values.length}`);
      } else if (!isGlobal) {
        const numericIds = (allowedBranchIds ?? []).map(Number).filter(Number.isInteger);
        if (numericIds.length === 0) return { rows: [], total: 0 };
        values.push(numericIds);
        where.push(`o.branch_id = ANY($${values.length}::bigint[])`);
      }

      if (shipperUserId != null) {
        values.push(Number(shipperUserId));
        where.push(`o.assigned_shipper_user_id = $${values.length}`);
      }

      if (statuses.length > 0) {
        values.push(statuses);
        where.push(`o.status = ANY($${values.length}::text[])`);
      }

      if (deliveryMethod) {
        values.push(deliveryMethod);
        where.push(`o.delivery_method = $${values.length}`);
      }

      if (paymentStatus) {
        values.push(paymentStatus);
        where.push(`o.payment_status = $${values.length}`);
      }

      if (q && String(q).trim() !== "") {
        values.push(`%${String(q).trim()}%`);
        where.push(
          `(o.order_code ILIKE $${values.length} OR o.customer_name_snapshot ILIKE $${values.length} OR COALESCE(o.customer_phone_snapshot, '') ILIKE $${values.length})`,
        );
      }

      // Cửa sổ ngày mặc định 7 ngày (docs/api.md dòng 210); đơn lịch sử lọc theo `paid_at` (UTC+7), đơn thường theo `created_at`.
      values.push(`${from}T00:00:00+07:00`);
      where.push(`${EFFECTIVE_ORDER_TIME_SQL} >= $${values.length}::timestamptz`);
      values.push(`${addDaysToYmd(to, 1)}T00:00:00+07:00`);
      where.push(`${EFFECTIVE_ORDER_TIME_SQL} < $${values.length}::timestamptz`);

      const whereSql = where.join(" AND ");
      const orderCol = SORT_COLUMN_MAP[sortBy] ?? EFFECTIVE_ORDER_TIME_SQL;
      const orderDirection = sortDir === "DESC" ? "DESC" : "ASC";
      const nullsOrder = sortBy === "paid_at" ? " NULLS LAST" : "";
      const offset = (page - 1) * limit;

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM orders o
         LEFT JOIN order_payments op ON op.order_id = o.id AND op.deleted_at IS NULL
         WHERE ${whereSql}`,
        values,
      );

      const listValues = [...values, limit, offset];
      const { rows } = await pool.query(
        `SELECT o.id, o.order_code, o.branch_id, b.code AS branch_code,
                o.customer_id, o.customer_name_snapshot, o.customer_phone_snapshot,
                o.delivery_address_snapshot, o.delivery_method, o.status, o.payment_status,
                o.delivery_scheduled_at, o.subtotal_vnd, o.shipping_fee_customer_vnd,
                o.total_payable_vnd, o.is_first_order_freeship, o.is_historical,
                o.historical_cogs_vnd, o.note,
                o.assigned_picker_user_id, o.assigned_shipper_user_id,
                picker.full_name AS picker_name,
                item_agg.items_summary,
                item_agg.total_quantity,
                op.paid_at,
                o.created_at, o.updated_at
         FROM orders o
         JOIN branches b ON b.id = o.branch_id
         LEFT JOIN order_payments op ON op.order_id = o.id AND op.deleted_at IS NULL
         LEFT JOIN users picker ON picker.id = o.assigned_picker_user_id AND picker.deleted_at IS NULL
         LEFT JOIN LATERAL (
           SELECT COALESCE(
                    STRING_AGG(oi.product_name_snapshot || ' × ' || oi.total_quantity, ', ' ORDER BY oi.id ASC),
                    ''
                  ) AS items_summary,
                  COALESCE(SUM(oi.total_quantity), 0)::int AS total_quantity
           FROM order_items oi
           WHERE oi.order_id = o.id AND oi.deleted_at IS NULL
         ) item_agg ON true
         WHERE ${whereSql}
         ORDER BY ${orderCol} ${orderDirection}${nullsOrder}, o.id DESC
         LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
        listValues,
      );

      return { rows, total: countRes.rows[0]?.total ?? 0 };
    },

    /** Đọc một đơn (không khóa) kèm mã chi nhánh. */
    async findOrderById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT o.*, b.code AS branch_code
         FROM orders o
         JOIN branches b ON b.id = o.branch_id
         WHERE o.deleted_at IS NULL AND o.id = $1`,
        [id],
      );
      return rows[0] ?? null;
    },

    /** Khóa dòng đơn để sửa/hủy tuần tự (chống 2 người bấm cùng lúc). */
    async findOrderByIdForUpdate(id, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT o.*, b.code AS branch_code
         FROM orders o
         JOIN branches b ON b.id = o.branch_id
         WHERE o.deleted_at IS NULL AND o.id = $1
         FOR UPDATE OF o`,
        [id],
      );
      return rows[0] ?? null;
    },

    /** Chi tiết đơn đầy đủ: dòng hàng, lịch sử trạng thái, phân bổ lô, chứng từ thu tiền. */
    async findOrderDetailById(id) {
      const pool = requirePool();
      const orderRes = await pool.query(
        `SELECT o.id, o.order_code, o.branch_id, o.customer_id, o.created_by_user_id,
                o.assigned_picker_user_id, o.assigned_shipper_user_id,
                o.customer_name_snapshot, o.customer_phone_snapshot, o.delivery_address_snapshot,
                o.delivery_scheduled_at, o.delivery_method, o.status, o.payment_status,
                o.is_first_order_freeship, o.is_freeship_overridden, o.freeship_override_reason,
                o.is_historical, o.historical_cogs_vnd,
                o.shipping_fee_customer_vnd, o.shipping_fee_shop_vnd, o.subtotal_vnd,
                o.total_payable_vnd, o.note, o.cancel_reason, o.created_at, o.updated_at,
                b.code AS branch_code, picker.full_name AS picker_name,
                shipper.full_name AS shipper_name
         FROM orders o
         JOIN branches b ON b.id = o.branch_id
         LEFT JOIN users picker ON picker.id = o.assigned_picker_user_id AND picker.deleted_at IS NULL
         LEFT JOIN users shipper ON shipper.id = o.assigned_shipper_user_id AND shipper.deleted_at IS NULL
         WHERE o.deleted_at IS NULL AND o.id = $1`,
        [id],
      );
      const order = orderRes.rows[0];
      if (!order) return null;

      const [itemsRes, historiesRes, allocationsRes, paymentRes, loyaltyRes] = await Promise.all([
        pool.query(
          `SELECT id, product_id, product_combo_id, product_name_snapshot,
                  paid_quantity, bonus_quantity, loyalty_bonus_quantity, total_quantity,
                  unit_sale_price_vnd, line_total_vnd
           FROM order_items
           WHERE deleted_at IS NULL AND order_id = $1
           ORDER BY id ASC`,
          [id],
        ),
        pool.query(
          `SELECT h.id, h.from_status, h.to_status, h.reason, h.changed_at,
                  h.changed_by_user_id, u.full_name AS changed_by_name
           FROM order_status_histories h
           LEFT JOIN users u ON u.id = h.changed_by_user_id
           WHERE h.order_id = $1
           ORDER BY h.changed_at ASC, h.id ASC`,
          [id],
        ),
        pool.query(
          `SELECT a.id, a.order_item_id, a.production_batch_id, pb.batch_code,
                  pb.expires_at, a.allocation_type, a.quantity, a.allocated_at
           FROM batch_allocations a
           JOIN production_batches pb ON pb.id = a.production_batch_id
           WHERE a.order_item_id IN (
             SELECT oi.id FROM order_items oi WHERE oi.order_id = $1
           )
           ORDER BY a.id ASC`,
          [id],
        ),
        pool.query(
          `SELECT id, payment_method, amount_paid_vnd, paid_at, collected_by_user_id, note
           FROM order_payments
           WHERE deleted_at IS NULL AND order_id = $1
           ORDER BY id ASC`,
          [id],
        ),
        pool.query(
          `SELECT id, event_type, delta_stamps, note, created_at
           FROM customer_loyalty_ledgers
           WHERE deleted_at IS NULL AND order_id = $1
           ORDER BY id ASC`,
          [id],
        ),
      ]);

      return {
        ...order,
        items: itemsRes.rows,
        status_histories: historiesRes.rows,
        allocations: allocationsRes.rows,
        payment: paymentRes.rows[0] ?? null,
        loyalty_ledgers: loyaltyRes.rows,
      };
    },

    // -------------------------------------------------------- KIỂM TRA NGHIỆP VỤ

    /** Chi nhánh có tồn tại và đã mở hoạt động (`ACTIVE`) hay chưa. */
    async findBranchById(branchId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status FROM branches WHERE deleted_at IS NULL AND id = $1`,
        [branchId],
      );
      return rows[0] ?? null;
    },

    /** Khách đã có đơn giao tận nơi nào hoàn tất chưa (để xét freeship đơn đầu). */
    async hasCompletedDeliveryOrder(customerId, client = null) {
      if (customerId == null) return false;
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT 1 FROM orders
         WHERE customer_id = $1 AND deleted_at IS NULL
           AND status = 'COMPLETED'
           AND delivery_method = 'INTERNAL_BIKE'
         LIMIT 1`,
        [customerId],
      );
      return rows.length > 0;
    },

    /** Hôm nay khách đã có đơn đang chờ soạn tại chi nhánh này chưa (chống tạo trùng). */
    async hasSameDayWaitingPrepOrder(customerId, branchId, client = null) {
      if (customerId == null) return false;
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT 1 FROM orders
         WHERE customer_id = $1 AND branch_id = $2 AND deleted_at IS NULL
           AND status = 'WAITING_PREP'
           AND created_at >= CURRENT_DATE
         LIMIT 1`,
        [customerId, branchId],
      );
      return rows.length > 0;
    },

    /** Khách còn đơn mở nào khác đang gắn ưu đãi tích điểm không (tránh tặng 2 lần). */
    async hasOpenLoyaltyOrder(customerId, excludeOrderId = null, client = null) {
      if (customerId == null) return false;
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT 1
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id AND oi.deleted_at IS NULL
         WHERE o.customer_id = $1 AND o.deleted_at IS NULL
           AND o.status IN ('WAITING_PREP','WAITING_NEXT_BATCH','PREPARING','READY_FOR_DELIVERY')
           AND oi.loyalty_bonus_quantity > 0
           AND ($2::bigint IS NULL OR o.id <> $2::bigint)
         LIMIT 1`,
        [customerId, excludeOrderId],
      );
      return rows.length > 0;
    },

    // --------------------------------------------------------------- TỒN KHO FEFO

    /**
     * Tồn khả dụng theo sản phẩm tại chi nhánh: chỉ lô CHƯA hết hạn và còn hàng.
     * Đây là con số dùng để báo BIZ-004 khi tạo đơn (chưa trừ kho thật).
     * @param {number | string} branchId
     * @param {Array<number|string>} productIds
     * @param {import("pg").PoolClient | null} [client]
     * @returns {Promise<Map<string, number>>}
     */
    async getAvailableStockByProducts(branchId, productIds, client = null) {
      const runner = client ?? requirePool();
      const numericIds = [...new Set(productIds.map(Number).filter(Number.isInteger))];
      if (numericIds.length === 0) return new Map();

      const { rows } = await runner.query(
        `SELECT product_id, SUM(remaining_quantity)::int AS available
         FROM production_batches
         WHERE deleted_at IS NULL
           AND branch_id = $1
           AND product_id = ANY($2::bigint[])
           AND remaining_quantity > 0
           AND expires_at > NOW()
         GROUP BY product_id`,
        [branchId, numericIds],
      );

      return new Map(rows.map((row) => [String(row.product_id), Number(row.available)]));
    },

    /**
     * Khóa các lô còn hàng của một sản phẩm theo đúng thứ tự FEFO (hết hạn trước xuất trước).
     * `FOR UPDATE` giữ dòng khóa tới hết transaction nên hai đơn đồng thời không trừ trùng.
     * @param {number | string} branchId
     * @param {number | string} productId
     * @param {import("pg").PoolClient} client
     */
    async lockFefoBatchesForUpdate(branchId, productId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, batch_code, remaining_quantity, expires_at, unit_actual_cost_vnd
         FROM production_batches
         WHERE deleted_at IS NULL
           AND branch_id = $1
           AND product_id = $2
           AND remaining_quantity > 0
           AND expires_at > NOW()
         ORDER BY expires_at ASC, id ASC
         FOR UPDATE`,
        [branchId, productId],
      );
      return rows;
    },

    /** Trừ số lượng đã xuất khỏi một lô; chặn âm bằng điều kiện trong WHERE. */
    async deductBatchQuantity(batchId, quantity, client) {
      const runner = client ?? requirePool();
      const { rowCount } = await runner.query(
        `UPDATE production_batches
         SET remaining_quantity = remaining_quantity - $1, updated_at = NOW()
         WHERE id = $2 AND remaining_quantity >= $1 AND deleted_at IS NULL`,
        [quantity, batchId],
      );
      return rowCount > 0;
    },

    /** Hoàn hàng về đúng lô đã xuất (hủy đơn). */
    async restockBatchQuantity(batchId, quantity, client) {
      const runner = client ?? requirePool();
      await runner.query(
        `UPDATE production_batches
         SET remaining_quantity = remaining_quantity + $1, updated_at = NOW()
         WHERE id = $2 AND deleted_at IS NULL`,
        [quantity, batchId],
      );
    },

    // ------------------------------------------------------------------- GHI ĐƠN

    /** Sinh mã đơn dạng `ORD-<mã chi nhánh>-<YYYYMMDD>-<số thứ tự trong ngày>`. */
    async generateOrderCode(branchCode, at = new Date(), client = null) {
      const runner = client ?? requirePool();
      const dateYmd = typeof at === "string" ? at.slice(0, 10) : formatLocalDateYmd(at);
      const datePart = dateYmd.replace(/-/g, "");
      const lockKey = `order_code:${branchCode}:${datePart}`;
      await runner.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lockKey]);

      const prefix = `ORD-${branchCode}-${datePart}-`;
      const { rows } = await runner.query(
        `SELECT COALESCE(MAX(CAST(substring(order_code FROM '-([0-9]+)$') AS int)), 0)::int AS max_seq
         FROM orders
         WHERE order_code LIKE $1`,
        [`${prefix}%`],
      );
      const next = (rows[0]?.max_seq ?? 0) + 1;
      return `${prefix}${String(next).padStart(3, "0")}`;
    },

    /** Chèn dòng `orders`, trả về bản ghi vừa tạo. */
    async insertOrder(payload, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO orders (
           order_code, branch_id, customer_id, created_by_user_id,
           assigned_picker_user_id, assigned_shipper_user_id,
           customer_name_snapshot, customer_phone_snapshot, delivery_address_snapshot,
           delivery_scheduled_at, delivery_method, status, payment_status,
           is_first_order_freeship, is_freeship_overridden, freeship_override_reason,
           shipping_fee_customer_vnd, shipping_fee_shop_vnd, subtotal_vnd, total_payable_vnd,
           note, cancel_reason, is_historical, historical_cogs_vnd
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24
         )
         RETURNING *`,
        [
          payload.orderCode,
          payload.branchId,
          payload.customerId ?? null,
          payload.createdByUserId,
          payload.assignedPickerUserId ?? null,
          payload.assignedShipperUserId ?? null,
          payload.customerNameSnapshot,
          payload.customerPhoneSnapshot ?? null,
          payload.deliveryAddressSnapshot ?? null,
          payload.deliveryScheduledAt,
          payload.deliveryMethod,
          payload.status,
          payload.paymentStatus,
          payload.isFirstOrderFreeship ?? false,
          payload.isFreeshipOverridden ?? false,
          payload.freeshipOverrideReason ?? null,
          payload.shippingFeeCustomerVnd,
          payload.shippingFeeShopVnd ?? 0,
          payload.subtotalVnd,
          payload.totalPayableVnd,
          payload.note ?? null,
          payload.cancelReason ?? null,
          payload.isHistorical ?? false,
          payload.historicalCogsVnd ?? null,
        ],
      );
      return rows[0];
    },

    /** Cập nhật một phần dòng `orders` (chỉ các cột được phép). */
    async updateOrderRow(orderId, patch, client) {
      const runner = client ?? requirePool();
      const columnMap = {
        customerNameSnapshot: "customer_name_snapshot",
        customerPhoneSnapshot: "customer_phone_snapshot",
        deliveryAddressSnapshot: "delivery_address_snapshot",
        deliveryScheduledAt: "delivery_scheduled_at",
        deliveryMethod: "delivery_method",
        status: "status",
        paymentStatus: "payment_status",
        isFirstOrderFreeship: "is_first_order_freeship",
        isFreeshipOverridden: "is_freeship_overridden",
        freeshipOverrideReason: "freeship_override_reason",
        shippingFeeCustomerVnd: "shipping_fee_customer_vnd",
        shippingFeeShopVnd: "shipping_fee_shop_vnd",
        subtotalVnd: "subtotal_vnd",
        totalPayableVnd: "total_payable_vnd",
        note: "note",
        cancelReason: "cancel_reason",
        assignedPickerUserId: "assigned_picker_user_id",
        assignedShipperUserId: "assigned_shipper_user_id",
      };

      const sets = [];
      const values = [];
      for (const [key, column] of Object.entries(columnMap)) {
        if (Object.prototype.hasOwnProperty.call(patch, key) && patch[key] !== undefined) {
          values.push(patch[key]);
          sets.push(`${column} = $${values.length}`);
        }
      }
      if (sets.length === 0) return null;

      values.push(orderId);
      const { rows } = await runner.query(
        `UPDATE orders SET ${sets.join(", ")}, updated_at = NOW()
         WHERE id = $${values.length} AND deleted_at IS NULL
         RETURNING *`,
        values,
      );
      return rows[0] ?? null;
    },

    /** Chèn nhiều dòng `order_items` trong một lần (giữ thứ tự để test dễ đọc). */
    async insertOrderItems(orderId, lines, client) {
      const runner = client ?? requirePool();
      const inserted = [];

      for (const line of lines) {
        const { rows } = await runner.query(
          `INSERT INTO order_items (
             order_id, product_id, product_combo_id, product_name_snapshot,
             paid_quantity, bonus_quantity, loyalty_bonus_quantity,
             unit_sale_price_vnd, unit_ref_cost_vnd, line_total_vnd
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           RETURNING *`,
          [
            orderId,
            line.product_id,
            line.product_combo_id ?? null,
            line.product_name_snapshot,
            line.paid_quantity,
            line.bonus_quantity ?? 0,
            line.loyalty_bonus_quantity ?? 0,
            line.unit_sale_price_vnd,
            line.unit_ref_cost_vnd,
            line.line_total_vnd,
          ],
        );
        inserted.push(rows[0]);
      }

      return inserted;
    },

    /** Xóa mềm toàn bộ dòng hàng cũ (khi sửa đơn phải thay lại từ đầu). */
    async softDeleteOrderItems(orderId, client) {
      const runner = client ?? requirePool();
      await runner.query(
        `UPDATE order_items SET deleted_at = NOW()
         WHERE order_id = $1 AND deleted_at IS NULL`,
        [orderId],
      );
    },

    /** Ghi một dòng lịch sử chuyển trạng thái (append-only). */
    async insertOrderStatusHistory(
      { orderId, changedByUserId, fromStatus = null, toStatus, reason = null },
      client,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO order_status_histories (order_id, changed_by_user_id, from_status, to_status, reason)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING *`,
        [orderId, changedByUserId, fromStatus, toStatus, reason],
      );
      return rows[0];
    },

    /** Ghi một dòng phân bổ lô (OUTBOUND khi xuất, RETURN_RESTOCK khi hoàn). */
    async insertBatchAllocation(
      { orderItemId, productionBatchId, allocatedByUserId, allocationType, quantity, unitActualCostVnd },
      client,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO batch_allocations (
           order_item_id, production_batch_id, allocated_by_user_id,
           allocation_type, quantity, unit_actual_cost_vnd
         ) VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING *`,
        [orderItemId, productionBatchId, allocatedByUserId, allocationType, quantity, unitActualCostVnd],
      );
      return rows[0];
    },

    /** Danh sách các dòng xuất kho đã ghi của đơn (để hoàn kho khi hủy). */
    async listOutboundAllocationsByOrderId(orderId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT a.id, a.order_item_id, a.production_batch_id, a.quantity, a.unit_actual_cost_vnd
         FROM batch_allocations a
         JOIN order_items oi ON oi.id = a.order_item_id
         WHERE oi.order_id = $1
           AND a.allocation_type = 'OUTBOUND'
         ORDER BY a.id ASC`,
        [orderId],
      );
      return rows;
    },

    /** Đọc chứng từ thu tiền đang hoạt động của đơn (để ghi bút toán hoàn quỹ khi hủy đơn đã thu tiền). */
    async findActivePaymentByOrderId(orderId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, order_id, collected_by_user_id, payment_method, amount_paid_vnd, paid_at, note
         FROM order_payments
         WHERE order_id = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [orderId],
      );
      return rows[0] ?? null;
    },

    /** Ghi chứng từ thu tiền (mỗi đơn tối đa 1 dòng theo `uq_order_payments_order_id_active`). */
    async insertOrderPayment(
      { orderId, collectedByUserId, paymentMethod, amountPaidVnd, paidAt = null, note = null },
      client,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO order_payments (order_id, collected_by_user_id, payment_method, amount_paid_vnd, paid_at, note)
         VALUES ($1,$2,$3,$4,COALESCE($5::timestamptz, NOW()),$6)
         RETURNING *`,
        [orderId, collectedByUserId, paymentMethod, amountPaidVnd, paidAt, note],
      );
      return rows[0];
    },

    /** Kiểm tra khách đã có bút toán số dư tích điểm đầu kỳ OPENING_BALANCE chưa. */
    async hasOpeningBalanceLedger(customerId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT 1
         FROM customer_loyalty_ledgers
         WHERE deleted_at IS NULL
           AND customer_id = $1
           AND event_type = 'OPENING_BALANCE'
         LIMIT 1`,
        [customerId],
      );
      return rows.length > 0;
    },

    /** Ghi sổ cái tích điểm (EARN / REDEEM / EARN_REVERT / REDEEM_REVERT). */
    async insertLoyaltyLedger(
      { customerId, orderId, branchId, createdByUserId, eventType, deltaStamps, note = null },
      client,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO customer_loyalty_ledgers (
           customer_id, order_id, branch_id, created_by_user_id, event_type, delta_stamps, note
         ) VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING *`,
        [customerId, orderId, branchId, createdByUserId, eventType, deltaStamps, note],
      );
      return rows[0];
    },

    /** Đọc sổ tích điểm của đơn (để hoàn tem khi hủy đơn đã thu tiền). */
    async listLoyaltyLedgersByOrderId(orderId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, customer_id, event_type, delta_stamps FROM customer_loyalty_ledgers
         WHERE deleted_at IS NULL AND order_id = $1
         ORDER BY id ASC`,
        [orderId],
      );
      return rows;
    },
  };
}

export default createOrderRepository;
