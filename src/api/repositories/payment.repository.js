/**
 * repositories/payment.repository.js — Truy vấn thu tiền đơn hàng & sổ cái tích điểm (UC-16).
 *
 * Chỉ đọc/ghi CSDL. Mọi luật nghiệp vụ (phân quyền, trạng thái, công thức tích điểm, mã lỗi)
 * nằm ở `payment.service.js`.
 */

import { getPool } from "../db/pool.js";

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
 * Tạo repository thu tiền đơn hàng.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createPaymentRepository(deps = {}) {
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
          // Không để lỗi rollback che lỗi gốc.
        }
        throw err;
      } finally {
        client.release();
      }
    },

    /** Khóa dòng đơn theo `id` để xử lý thu tiền tuần tự (chống thu trùng đồng thời). */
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

    /** Đọc chứng từ thu tiền đang hoạt động của đơn (nếu đã có). */
    async findActivePaymentByOrderId(orderId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, payment_method, amount_paid_vnd, paid_at, note
         FROM order_payments
         WHERE deleted_at IS NULL AND order_id = $1
         ORDER BY id ASC
         LIMIT 1`,
        [orderId],
      );
      return rows[0] ?? null;
    },

    /** Lấy danh sách dòng hàng của đơn kèm cờ `is_loyalty_eligible` của sản phẩm. */
    async findOrderItemsWithLoyaltyFlag(orderId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT oi.id, oi.product_id, oi.paid_quantity, oi.bonus_quantity,
                oi.loyalty_bonus_quantity, p.is_loyalty_eligible
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.deleted_at IS NULL AND oi.order_id = $1
         ORDER BY oi.id ASC`,
        [orderId],
      );
      return rows;
    },

    /** Ghi chứng từ thu tiền đơn hàng (tối đa 1 dòng/đơn theo `uq_order_payments_order_id_active`). */
    async insertOrderPayment(
      { orderId, collectedByUserId, paymentMethod, amountPaidVnd, note = null },
      client,
    ) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO order_payments (
           order_id, collected_by_user_id, payment_method, amount_paid_vnd, note
         ) VALUES ($1,$2,$3,$4,$5)
         RETURNING id, order_id, payment_method, amount_paid_vnd, paid_at, note`,
        [orderId, collectedByUserId, paymentMethod, amountPaidVnd, note],
      );
      return rows[0];
    },

    /** Chốt đơn sang `PAID` & `COMPLETED` trong cùng transaction thu tiền. */
    async updateOrderPaidCompleted(orderId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE orders
         SET payment_status = 'PAID', status = 'COMPLETED', updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, status, payment_status`,
        [orderId],
      );
      return rows[0] ?? null;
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

    /**
     * Chèn nhiều bút toán sổ cái tích điểm trong 1 câu SQL (`UNNEST`, tránh N+1).
     * @param {Array<{ customerId: number|string, orderId?: number|string, branchId?: number|string, createdByUserId?: number|string, eventType: string, deltaStamps: number, note?: string|null }>} entries
     * @param {import("pg").PoolClient} client
     */
    async insertLoyaltyLedgersMulti(entries, client) {
      if (!Array.isArray(entries) || entries.length === 0) return [];
      const runner = client ?? requirePool();
      const customerIds = entries.map((e) => e.customerId);
      const orderIds = entries.map((e) => e.orderId);
      const branchIds = entries.map((e) => e.branchId);
      const createdByUserIds = entries.map((e) => e.createdByUserId);
      const eventTypes = entries.map((e) => e.eventType);
      const deltaStamps = entries.map((e) => e.deltaStamps);
      const notes = entries.map((e) => e.note ?? null);

      const { rows } = await runner.query(
        `INSERT INTO customer_loyalty_ledgers (
           customer_id, order_id, branch_id, created_by_user_id,
           event_type, delta_stamps, note
         )
         SELECT * FROM UNNEST(
           $1::bigint[], $2::bigint[], $3::bigint[], $4::bigint[],
           $5::text[], $6::int[], $7::text[]
         )
         RETURNING id, event_type, delta_stamps, note, created_at`,
        [
          customerIds,
          orderIds,
          branchIds,
          createdByUserIds,
          eventTypes,
          deltaStamps,
          notes,
        ],
      );
      return rows;
    },
  };
}

export default createPaymentRepository;
