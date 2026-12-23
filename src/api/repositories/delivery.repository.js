/**
 * repositories/delivery.repository.js — Truy vấn soạn hàng, xuất FEFO, giao hàng, hoàn tủ UC-14.
 *
 * Chỉ đọc/ghi CSDL. Mọi luật nghiệp vụ (quyền, trạng thái hợp lệ, thông báo lỗi) nằm ở service.
 * Ghi nhiều bảng luôn bọc trong `withTransaction(client)`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";
import { AppError } from "../loi.js";

const SORT_COLUMN_MAP = Object.freeze({
  delivery_scheduled_at: "o.delivery_scheduled_at",
  created_at: "o.created_at",
});

/**
 * Dựng mệnh đề WHERE cho danh sách đơn giao (`GET /api/deliveries`).
 * Phạm vi 2 trục: ADMIN/ACCOUNTANT xem toàn bộ; BRANCH_OPS chỉ `SELF_PICKUP` tại chi nhánh mình;
 * SHIPPER chỉ đơn được phân công cho chính mình trong phạm vi chi nhánh của chức vụ SHIPPER.
 * @param {object} params
 * @returns {{ whereSql: string, values: unknown[] } | null}
 */
function buildDeliveriesWhere({
  isGlobal = false,
  branchId = null,
  accountantBranchIds = null,
  branchOpsBranchIds = null,
  shipperUserId = null,
  shipperBranchIds = null,
  statuses = [],
  paymentStatus = null,
  q = null,
  from,
  to,
}) {
  const where = ["o.deleted_at IS NULL"];
  const values = [];
  const push = (value) => {
    values.push(value);
    return `$${values.length}`;
  };

  if (branchId != null) {
    where.push(`o.branch_id = ${push(Number(branchId))}`);
  }

  if (!isGlobal) {
    const scopeParts = [];
    const accountantIds = (accountantBranchIds ?? []).map(Number).filter(Number.isInteger);
    if (accountantIds.length > 0) {
      scopeParts.push(`(o.branch_id = ANY(${push(accountantIds)}::bigint[]))`);
    }
    const branchOpsIds = (branchOpsBranchIds ?? []).map(Number).filter(Number.isInteger);
    if (branchOpsIds.length > 0) {
      scopeParts.push(
        `(o.delivery_method = 'SELF_PICKUP' AND o.branch_id = ANY(${push(branchOpsIds)}::bigint[]))`,
      );
    }

    if (shipperUserId != null) {
      const shipperBranchIdsNum = (shipperBranchIds ?? []).map(Number).filter(Number.isInteger);
      if (shipperBranchIds == null) {
        scopeParts.push(`(o.assigned_shipper_user_id = ${push(Number(shipperUserId))})`);
      } else if (shipperBranchIdsNum.length > 0) {
        const branchParam = push(shipperBranchIdsNum);
        scopeParts.push(
          `(o.assigned_shipper_user_id = ${push(Number(shipperUserId))} AND o.branch_id = ANY(${branchParam}::bigint[]))`,
        );
      }
    }

    if (scopeParts.length === 0) return null;
    where.push(`(${scopeParts.join(" OR ")})`);
  }

  if (Array.isArray(statuses) && statuses.length > 0) {
    where.push(`o.status = ANY(${push(statuses)}::text[])`);
  }
  if (paymentStatus) {
    where.push(`o.payment_status = ${push(paymentStatus)}`);
  }
  if (q && String(q).trim() !== "") {
    const like = `%${String(q).trim()}%`;
    where.push(
      `(o.order_code ILIKE ${push(like)} OR COALESCE(o.customer_phone_snapshot, '') ILIKE $${values.length})`,
    );
  }

  const dateCol =
    Array.isArray(statuses) && statuses.length === 1 && statuses[0] === "COMPLETED"
      ? "o.updated_at"
      : "o.created_at";
  push(from);
  where.push(`${dateCol} >= ($${values.length}::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`);
  push(to);
  where.push(
    `${dateCol} < (($${values.length}::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`,
  );

  return { whereSql: where.join(" AND "), values };
}

/** Chuyển danh sách cặp `[id, qty]` sang 2 mảng song song cho `UNNEST`. */
function splitUpdates(updates) {
  return [
    updates.map((item) => Number(item.batchId)),
    updates.map((item) => Number(item.quantity)),
  ];
}

/**
 * Tạo repository giao hàng UC-14.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createDeliveryRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    /** Chạy `fn(client)` trong 1 transaction; lỗi bất kỳ → ROLLBACK toàn bộ. */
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

    /** Danh sách thẻ đơn gọn cho `SCR-08` (`GET /api/deliveries`) kèm phân trang. */
    async listDeliveries({
      isGlobal = false,
      branchId = null,
      accountantBranchIds = null,
      branchOpsBranchIds = null,
      shipperUserId = null,
      shipperBranchIds = null,
      statuses = [],
      paymentStatus = null,
      q = null,
      from,
      to,
      sortBy = "delivery_scheduled_at",
      sortDir = "ASC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const built = buildDeliveriesWhere({
        isGlobal,
        branchId,
        accountantBranchIds,
        branchOpsBranchIds,
        shipperUserId,
        shipperBranchIds,
        statuses,
        paymentStatus,
        q,
        from,
        to,
      });
      if (!built) return { rows: [], total: 0 };

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM orders o WHERE ${built.whereSql}`,
        built.values,
      );
      const total = countRes.rows[0]?.total ?? 0;
      if (total === 0) return { rows: [], total: 0 };

      const orderCol = SORT_COLUMN_MAP[sortBy] ?? "o.delivery_scheduled_at";
      const orderDirection = sortDir === "DESC" ? "DESC" : "ASC";
      const offset = (page - 1) * limit;
      const listValues = [...built.values, limit, offset];
      const { rows } = await pool.query(
        `SELECT o.id, o.order_code, o.branch_id, b.code AS branch_code,
                o.customer_name_snapshot, o.customer_phone_snapshot, o.delivery_address_snapshot,
                o.delivery_method, o.delivery_scheduled_at, o.status, o.payment_status,
                o.total_payable_vnd, o.is_first_order_freeship, o.note,
                o.assigned_picker_user_id, picker.full_name AS picker_name,
                o.assigned_shipper_user_id, shipper.full_name AS shipper_name,
                item_agg.items_summary, item_agg.total_quantity,
                item_agg.paid_quantity, item_agg.bonus_quantity, item_agg.loyalty_bonus_quantity,
                o.created_at, o.updated_at
         FROM orders o
         JOIN branches b ON b.id = o.branch_id
         LEFT JOIN users picker ON picker.id = o.assigned_picker_user_id AND picker.deleted_at IS NULL
         LEFT JOIN users shipper ON shipper.id = o.assigned_shipper_user_id AND shipper.deleted_at IS NULL
         LEFT JOIN LATERAL (
           SELECT COALESCE(
                    STRING_AGG(oi.product_name_snapshot || ' × ' || oi.total_quantity, ', ' ORDER BY oi.id ASC),
                    ''
                  ) AS items_summary,
                  COALESCE(SUM(oi.total_quantity), 0)::int AS total_quantity,
                  COALESCE(SUM(oi.paid_quantity), 0)::int AS paid_quantity,
                  COALESCE(SUM(oi.bonus_quantity), 0)::int AS bonus_quantity,
                  COALESCE(SUM(oi.loyalty_bonus_quantity), 0)::int AS loyalty_bonus_quantity
           FROM order_items oi
           WHERE oi.order_id = o.id AND oi.deleted_at IS NULL
         ) item_agg ON true
         WHERE ${built.whereSql}
         ORDER BY ${orderCol} ${orderDirection}, o.id DESC
         LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
        listValues,
      );
      return { rows, total };
    },

    /** Khóa dòng đơn kèm tên chi nhánh, người soạn, shipper (`FOR UPDATE OF o`). */
    async findOrderByIdForUpdate(orderId, client) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT o.*, b.code AS branch_code,
                picker.full_name AS picker_name, shipper.full_name AS shipper_name
         FROM orders o
         JOIN branches b ON b.id = o.branch_id
         LEFT JOIN users picker ON picker.id = o.assigned_picker_user_id AND picker.deleted_at IS NULL
         LEFT JOIN users shipper ON shipper.id = o.assigned_shipper_user_id AND shipper.deleted_at IS NULL
         WHERE o.deleted_at IS NULL AND o.id = $1
         FOR UPDATE OF o`,
        [orderId],
      );
      return rows[0] ?? null;
    },

    /** Đọc các dòng hàng của đơn (bỏ qua dòng đã xóa mềm). */
    async findOrderItemsByOrderId(orderId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, product_id, product_name_snapshot, paid_quantity, bonus_quantity,
                loyalty_bonus_quantity, total_quantity
         FROM order_items
         WHERE deleted_at IS NULL AND order_id = $1
         ORDER BY id ASC`,
        [orderId],
      );
      return rows;
    },

    /** Tài khoản SHIPPER còn hoạt động tại chi nhánh (gồm cả phân quyền GLOBAL). */
    async listActiveShippersByBranch(branchId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT DISTINCT u.id, u.full_name, u.phone
         FROM users u
         JOIN user_branch_roles ubr ON ubr.user_id = u.id
         JOIN roles r ON r.id = ubr.role_id
         WHERE r.code = 'SHIPPER'
           AND r.deleted_at IS NULL
           AND u.is_active = true AND u.deleted_at IS NULL
           AND ubr.is_active = true AND ubr.deleted_at IS NULL
           AND (ubr.scope_type = 'GLOBAL' OR ubr.branch_id = $1)
         ORDER BY u.full_name ASC, u.id ASC`,
        [branchId],
      );
      return rows;
    },

    /** Đọc lô còn hạn của các sản phẩm (chỉ đọc, phục vụ đề xuất FEFO cho SCR-07). */
    async listAvailableFefoBatchesByProducts(branchId, productIds, client = null) {
      const runner = client ?? requirePool();
      const numericIds = [...new Set((productIds ?? []).map(Number).filter(Number.isInteger))];
      if (numericIds.length === 0) return [];
      const { rows } = await runner.query(
        `SELECT id, product_id, batch_code, remaining_quantity, expires_at, unit_actual_cost_vnd
         FROM production_batches
         WHERE deleted_at IS NULL
           AND branch_id = $1
           AND product_id = ANY($2::bigint[])
           AND remaining_quantity > 0
           AND expires_at > NOW()
         ORDER BY product_id ASC, expires_at ASC, id ASC`,
        [branchId, numericIds],
      );
      return rows;
    },

    /**
     * Khóa nhiều lô còn hạn của các sản phẩm theo thứ tự `product_id ASC, expires_at ASC, id ASC`
     * bằng 1 câu SQL để tránh deadlock và chống xuất âm kho khi nhiều đơn đồng thời.
     */
    async lockFefoBatchesByProductsForUpdate(branchId, productIds, client) {
      const runner = client ?? requirePool();
      const numericIds = [...new Set((productIds ?? []).map(Number).filter(Number.isInteger))];
      if (numericIds.length === 0) return [];
      const { rows } = await runner.query(
        `SELECT id, product_id, batch_code, remaining_quantity, expires_at, unit_actual_cost_vnd
         FROM production_batches
         WHERE deleted_at IS NULL
           AND branch_id = $1
           AND product_id = ANY($2::bigint[])
           AND remaining_quantity > 0
           AND expires_at > NOW()
         ORDER BY product_id ASC, expires_at ASC, id ASC
         FOR UPDATE`,
        [branchId, numericIds],
      );
      return rows;
    },

    /** Trừ số lượng nhiều lô bằng 1 câu UPDATE; trả về số dòng cập nhật thành công. */
    async deductBatchQuantities(updates, client) {
      if (!Array.isArray(updates) || updates.length === 0) return 0;
      const runner = client ?? requirePool();
      const [batchIds, quantities] = splitUpdates(updates);
      const { rowCount } = await runner.query(
        `UPDATE production_batches pb
         SET remaining_quantity = pb.remaining_quantity - u.qty, updated_at = NOW()
         FROM UNNEST($1::bigint[], $2::int[]) AS u(batch_id, qty)
         WHERE pb.id = u.batch_id
           AND pb.deleted_at IS NULL
           AND pb.remaining_quantity >= u.qty`,
        [batchIds, quantities],
      );
      return rowCount;
    },

    /** Cộng lại số lượng nhiều lô bằng 1 câu UPDATE; chỉ cộng khi không vượt `initial_quantity`. */
    async incrementBatchQuantities(updates, client) {
      if (!Array.isArray(updates) || updates.length === 0) return 0;
      const runner = client ?? requirePool();
      const [batchIds, quantities] = splitUpdates(updates);
      const { rowCount } = await runner.query(
        `UPDATE production_batches pb
         SET remaining_quantity = pb.remaining_quantity + u.qty, updated_at = NOW()
         FROM UNNEST($1::bigint[], $2::int[]) AS u(batch_id, qty)
         WHERE pb.id = u.batch_id
           AND pb.deleted_at IS NULL
           AND pb.remaining_quantity + u.qty <= pb.initial_quantity`,
        [batchIds, quantities],
      );
      return rowCount;
    },

    /** Chèn nhiều dòng `batch_allocations` bằng 1 câu UNNEST (tránh N+1). */
    async insertBatchAllocationsMulti(rows, client) {
      if (!Array.isArray(rows) || rows.length === 0) return [];
      const runner = client ?? requirePool();
      const orderItemIds = rows.map((r) => Number(r.orderItemId));
      const batchIds = rows.map((r) => Number(r.productionBatchId));
      const userIds = rows.map((r) => Number(r.allocatedByUserId));
      const types = rows.map((r) => r.allocationType);
      const quantities = rows.map((r) => Number(r.quantity));
      const costs = rows.map((r) => Number(r.unitActualCostVnd));
      const { rows: inserted } = await runner.query(
        `INSERT INTO batch_allocations (
           order_item_id, production_batch_id, allocated_by_user_id,
           allocation_type, quantity, unit_actual_cost_vnd
         )
         SELECT * FROM UNNEST(
           $1::bigint[], $2::bigint[], $3::bigint[], $4::text[], $5::int[], $6::int[]
         )
         RETURNING id, order_item_id, production_batch_id, allocated_by_user_id,
                   allocation_type, quantity, unit_actual_cost_vnd, allocated_at`,
        [orderItemIds, batchIds, userIds, types, quantities, costs],
      );
      return inserted;
    },

    /** Toàn bộ phân bổ lô (`OUTBOUND` + `RETURN_RESTOCK`) của đơn kèm mã lô và hạn dùng. */
    async listAllocationsByOrderId(orderId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT a.id, a.order_item_id, a.production_batch_id, pb.batch_code, pb.expires_at,
                a.allocation_type, a.quantity, a.unit_actual_cost_vnd, a.allocated_at
         FROM batch_allocations a
         JOIN order_items oi ON oi.id = a.order_item_id
         JOIN production_batches pb ON pb.id = a.production_batch_id
         WHERE oi.order_id = $1
         ORDER BY a.id ASC`,
        [orderId],
      );
      return rows;
    },

    /** Cập nhật một phần dòng `orders` (chỉ các cột được phép). */
    async updateOrderRow(orderId, patch, client) {
      const runner = client ?? requirePool();
      const columnMap = {
        deliveryMethod: "delivery_method",
        status: "status",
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
      if (sets.length === 0) {
        throw new AppError("APP-000", [{ field: "patch", issue: "EMPTY_UPDATE" }]);
      }
      values.push(orderId);
      const { rows } = await runner.query(
        `UPDATE orders SET ${sets.join(", ")}, updated_at = NOW()
         WHERE id = $${values.length} AND deleted_at IS NULL
         RETURNING *`,
        values,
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

    /** Khóa các lô theo danh sách id (`id ASC FOR UPDATE`) để cộng hoàn tuần tự. */
    async lockBatchesByIdsForUpdate(batchIds, client) {
      const numericIds = [...new Set((batchIds ?? []).map(Number).filter(Number.isInteger))];
      if (numericIds.length === 0) return [];
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, batch_code, remaining_quantity, initial_quantity, expires_at, unit_actual_cost_vnd
         FROM production_batches
         WHERE id = ANY($1::bigint[]) AND deleted_at IS NULL
         ORDER BY id ASC
         FOR UPDATE`,
        [numericIds],
      );
      return rows;
    },
  };
}

export default createDeliveryRepository;
