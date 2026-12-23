/**
 * services/delivery.service.js — Nghiệp vụ UC-14 (Soạn hàng, xuất FEFO, giao hàng, hoàn tủ).
 *
 * Ranh giới:
 *  - Chỉ ném `AppError(code, details)` để `loi.js` dịch sang HTTP.
 *  - Mọi thao tác ghi nhiều bảng nằm trong `deliveryRepository.withTransaction(client)`.
 *  - Mọi kiểm tra quyền 2 trục (Vai trò × Chi nhánh) đều thực thi tại đây kết hợp route guard.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { DELIVERY_METHODS } from "../lib/order-pricing.js";
import {
  assertBranchAccess,
  hasAnyRole,
  hasRoleOnBranch,
  resolveAllowedBranchIds,
} from "../lib/scope.js";
import { maskAddress, maskPhone } from "../lib/phone.js";
import { parseSort as parseSortWith } from "../lib/query-helpers.js";

const PREP_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
const PII_VIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.SALE_CSKH, ROLES.SHIPPER];
const MAX_LIST_SPAN_DAYS = 366;
const DELIVERY_SORT_FIELDS = new Set(["delivery_scheduled_at", "created_at"]);

/**
 * Kiểm tra xem người gọi có bị che SĐT + địa chỉ giao trên dòng giao thuộc `branchId` hay không.
 * Nếu truyền `branchId`, xét theo quyền của từng vai trò × chi nhánh của dòng (TD-018).
 * Nếu bỏ trống `branchId`, giữ hành vi cũ để tương thích ngược.
 * @param {object} authUser
 * @param {string | number | null} [branchId]
 */
export function shouldMaskCustomerPii(authUser, branchId = null) {
  if (branchId != null) {
    return !hasRoleOnBranch(authUser, PII_VIEW_ROLES, branchId);
  }
  const roles = new Set((authUser?.assignments ?? []).map((item) => item.role_code));
  return roles.size === 1 && roles.has(ROLES.BRANCH_OPS);
}

/** Che SĐT & địa chỉ giao trên một dòng đơn khi `shouldMask === true`. */
export function maskDeliveryRow(row, shouldMask) {
  if (!row || !shouldMask) return row;
  return {
    ...row,
    customer_phone_snapshot: row.customer_phone_snapshot
      ? maskPhone(row.customer_phone_snapshot)
      : null,
    delivery_address_snapshot: row.delivery_address_snapshot
      ? maskAddress(row.delivery_address_snapshot)
      : null,
  };
}

/** Định dạng ngày YYYY-MM-DD theo giờ Việt Nam (UTC+7). */
function formatLocalDateYmd(date = new Date()) {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10);
}

/** Phân tích cặp ngày `from`/`to`, mặc định 7 ngày gần nhất, chặn vượt quá 366 ngày. */
function normalizeDateRange(rawFrom, rawTo, now = new Date()) {
  const to = rawTo || formatLocalDateYmd(now);
  const from =
    rawFrom || formatLocalDateYmd(new Date(new Date(`${to}T00:00:00Z`).getTime() - 7 * 86400000));
  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    throw new AppError("VAL-005", [{ field: "from", issue: "INVALID_RANGE" }]);
  }
  if (Math.round((toMs - fromMs) / 86400000) > MAX_LIST_SPAN_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "RANGE_TOO_LONG" }]);
  }
  return { from, to };
}

/** Gom tổng nhu cầu xuất theo từng đơn hàng dòng (`paid + bonus + loyalty_bonus`). */
function buildRequiredItems(items) {
  return items
    .map((item) => ({
      orderItemId: item.id,
      productId: Number(item.product_id),
      productName: item.product_name_snapshot,
      requiredQuantity:
        Number(item.paid_quantity) +
        Number(item.bonus_quantity || 0) +
        Number(item.loyalty_bonus_quantity || 0),
    }))
    .filter((line) => line.requiredQuantity > 0);
}

/** Tiêu thụ các lô FEFO còn hạn cho 1 dòng hàng; cập nhật `remainingByBatch`, `takenByItemBatch`, `previewByProduct`. */
function consumeBatchesForItem(
  item,
  productBatches,
  remainingByBatch,
  takenByItemBatch,
  previewByProduct,
) {
  const productKey = String(item.productId);
  let need = item.requiredQuantity;

  if (!previewByProduct.has(productKey)) {
    previewByProduct.set(productKey, {
      product_id: item.productId,
      product_name: item.productName,
      required_quantity: 0,
      batches: productBatches.map((batch) => ({
        batch_id: batch.id,
        batch_code: batch.batch_code,
        expires_at: batch.expires_at,
        remaining_quantity: batch.remaining_quantity,
        take_quantity: 0,
      })),
    });
  }
  previewByProduct.get(productKey).required_quantity += item.requiredQuantity;

  for (const batch of productBatches) {
    if (need <= 0) break;
    const key = String(batch.id);
    const available = remainingByBatch.has(key)
      ? remainingByBatch.get(key)
      : Number(batch.remaining_quantity);
    const take = Math.min(need, available);
    if (take <= 0) continue;

    remainingByBatch.set(key, available - take);
    need -= take;
    takenByItemBatch.push({
      order_item_id: item.orderItemId,
      product_id: item.productId,
      batch_id: batch.id,
      batch_code: batch.batch_code,
      expires_at: batch.expires_at,
      quantity: take,
      unit_actual_cost_vnd: Number(batch.unit_actual_cost_vnd),
    });

    const preview = previewByProduct.get(productKey).batches.find((b) => b.batch_id === batch.id);
    if (preview) preview.take_quantity += take;
  }

  return need <= 0;
}

/**
 * Phân bổ FEFO thuần (không I/O) cho danh sách dòng hàng và các lô còn hạn.
 * Mỗi sản phẩm xuất hết lô hết hạn sớm trước; nếu thiếu ở bất kỳ sản phẩm nào trả `sufficient: false`.
 */
export function planFefoAllocations(items, batches) {
  const requiredItems = buildRequiredItems(items);
  const batchesByProduct = new Map();
  for (const batch of batches) {
    const key = String(batch.product_id);
    if (!batchesByProduct.has(key)) batchesByProduct.set(key, []);
    batchesByProduct.get(key).push({
      ...batch,
      remaining_quantity: Number(batch.remaining_quantity),
    });
  }

  const remainingByBatch = new Map();
  const takenByItemBatch = [];
  const previewByProduct = new Map();
  let sufficient = true;

  for (const item of requiredItems) {
    const productKey = String(item.productId);
    const productBatches = batchesByProduct.get(productKey) ?? [];
    const covered = consumeBatchesForItem(
      item,
      productBatches,
      remainingByBatch,
      takenByItemBatch,
      previewByProduct,
    );
    if (!covered) sufficient = false;
  }

  const batchById = new Map(batches.map((batch) => [String(batch.id), batch]));
  const deductions = [...remainingByBatch.entries()]
    .map(([batchId, remain]) => {
      const original = batchById.get(batchId);
      const quantity = Number(original.remaining_quantity) - remain;
      return quantity > 0 ? { batchId: Number(batchId), quantity } : null;
    })
    .filter(Boolean);

  const previewItems = [...previewByProduct.values()].map((group) => ({
    product_id: group.product_id,
    product_name: group.product_name,
    required_quantity: group.required_quantity,
    batches: group.batches,
  }));

  return {
    sufficient,
    allocations: takenByItemBatch,
    batchDeductions: deductions,
    previewItems,
  };
}

/** Lấy phạm vi chi nhánh theo từng chức vụ (BRANCH_OPS, ACCOUNTANT và SHIPPER tách riêng). */
function resolveDeliveryScope(authUser) {
  const generalScope = resolveAllowedBranchIds(authUser, [ROLES.ADMIN, ROLES.ACCOUNTANT]);
  const branchOpsScope = resolveAllowedBranchIds(authUser, [ROLES.BRANCH_OPS]);
  const shipperScope = resolveAllowedBranchIds(authUser, [ROLES.SHIPPER]);
  const hasShipper = hasAnyRole(authUser, [ROLES.SHIPPER]);
  const isGlobal = generalScope.isGlobal;
  const accountantBranchIds =
    generalScope.hasAccess && !generalScope.isGlobal ? generalScope.branchIds : [];
  const scope = {
    isGlobal,
    accountantBranchIds,
    branchOpsBranchIds: branchOpsScope.hasAccess ? branchOpsScope.branchIds : [],
    shipperBranchIds: hasShipper
      ? shipperScope.isGlobal
        ? null
        : shipperScope.branchIds
      : null,
    shipperUserId: hasShipper ? authUser.id : null,
    hasShipper,
  };
  if (!isGlobal && accountantBranchIds.length === 0 && !branchOpsScope.hasAccess && !hasShipper) {
    throw new AppError("AUTH-002");
  }
  return scope;
}

/** Chuẩn hóa tham số sắp xếp `sort` của `GET /api/deliveries`. */
function parseSort(sort) {
  return parseSortWith(sort, DELIVERY_SORT_FIELDS, {
    sortBy: "delivery_scheduled_at",
    sortDir: "ASC",
  });
}

/** Chuẩn hóa dòng danh sách giao hàng (giữ trường snapshot và thêm tên gọn cho SCR-08). */
function serializeDeliveryRow(row) {
  return {
    ...row,
    customer_name: row.customer_name_snapshot,
    delivery_address: row.delivery_address_snapshot,
    total_amount_vnd: row.total_payable_vnd,
  };
}

/** Kiểm tra quyền lọc theo `query.branchId` trên danh sách giao hàng. */
async function assertBranchFilterAllowed({ authUser, scope, branchId, logAuthDenied }) {
  if (branchId == null) return;
  const allowed =
    scope.isGlobal ||
    scope.accountantBranchIds.includes(String(branchId)) ||
    scope.branchOpsBranchIds.includes(String(branchId)) ||
    (scope.hasShipper &&
      (scope.shipperBranchIds == null || scope.shipperBranchIds.includes(String(branchId))));
  if (!allowed) {
    await logAuthDenied({
      authUser,
      branchId,
      reason: "Xem danh sách giao hàng ngoài phạm vi chi nhánh",
    });
    throw new AppError("AUTH-002");
  }
}

/** Kiểm tra điều kiện tiên quyết trước khi xuất kho FEFO. */
function assertFefoPreconditions(order, payload) {
  if (order.status !== "PREPARING") {
    throw new AppError("BIZ-007", [{ field: "status", issue: "INVALID_STATUS" }]);
  }
  if (
    payload.delivery_method === DELIVERY_METHODS.INTERNAL_BIKE &&
    !String(order.delivery_address_snapshot ?? "").trim()
  ) {
    throw new AppError("VAL-001", [{ field: "delivery_address", issue: "REQUIRED" }]);
  }
}

/** Ghi các dòng phân bổ OUTBOUND và trả danh sách đã chèn. */
async function persistAllocations({ deliveryRepository, authUser, plan, client }) {
  return deliveryRepository.insertBatchAllocationsMulti(
    plan.allocations.map((alloc) => ({
      orderItemId: alloc.order_item_id,
      productionBatchId: alloc.batch_id,
      allocatedByUserId: authUser.id,
      allocationType: "OUTBOUND",
      quantity: alloc.quantity,
      unitActualCostVnd: alloc.unit_actual_cost_vnd,
    })),
    client,
  );
}

/** Ghi nhật ký `INVENTORY_ALLOCATED` sau khi xuất FEFO. */
async function recordAllocateAudit({
  auditLogRepository,
  authUser,
  order,
  payload,
  insertedAllocations,
  client,
}) {
  if (!auditLogRepository?.recordAuditLog) return;
  await auditLogRepository.recordAuditLog(
    {
      actorUserId: authUser.id,
      branchId: order.branch_id,
      actionType: AUDIT_ACTIONS.INVENTORY_ALLOCATED,
      entityType: "orders",
      entityId: order.id,
      afterValue: {
        order_code: order.order_code,
        delivery_method: payload.delivery_method,
        allocations: insertedAllocations.map((a) => ({
          batch_id: a.production_batch_id,
          quantity: a.quantity,
        })),
      },
      reason: "Xuất kho FEFO cho đơn giao hàng",
    },
    client,
  );
}

/** Kiểm tra đơn `DELIVERY_FAILED` chưa hoàn tủ và trả danh sách `OUTBOUND`. */
function assertRestockable(allocations) {
  const outbounds = allocations.filter((a) => a.allocation_type === "OUTBOUND");
  const restocks = allocations.filter((a) => a.allocation_type === "RETURN_RESTOCK");
  if (outbounds.length === 0 || restocks.length > 0) {
    throw new AppError("BIZ-007", [{ field: "allocations", issue: "ALREADY_RESTOCKED" }]);
  }
  return outbounds;
}

/** Đảm bảo mọi lô hoàn tủ chưa quá hạn (quá hạn phải xử lý ở UC-07). */
function assertBatchesNotExpired(lockedBatches) {
  const now = Date.now();
  const expired = lockedBatches.find((batch) => new Date(batch.expires_at).getTime() <= now);
  if (expired) {
    throw new AppError("BIZ-007", [
      {
        field: "production_batch_id",
        issue: "BATCH_EXPIRED_USE_UC07",
        batch_code: expired.batch_code,
        message:
          "Lô cần hoàn đã quá hạn; vui lòng không nhập lại tủ và chuyển xử lý hao hụt ở UC-07.",
      },
    ]);
  }
}

/** Gom số lượng hoàn theo từng lô và dựng dòng phân bổ `RETURN_RESTOCK`. */
function buildRestockRows(outbounds, authUser) {
  const updatesByBatch = new Map();
  for (const alloc of outbounds) {
    const batchId = Number(alloc.production_batch_id);
    updatesByBatch.set(batchId, (updatesByBatch.get(batchId) ?? 0) + Number(alloc.quantity));
  }
  const updates = [...updatesByBatch.entries()].map(([batchId, quantity]) => ({
    batchId,
    quantity,
  }));
  const restockRows = outbounds.map((alloc) => ({
    orderItemId: alloc.order_item_id,
    productionBatchId: alloc.production_batch_id,
    allocatedByUserId: authUser.id,
    allocationType: "RETURN_RESTOCK",
    quantity: Number(alloc.quantity),
    unitActualCostVnd: Number(alloc.unit_actual_cost_vnd),
  }));
  return { updates, restockRows };
}

/**
 * Tạo service giao hàng UC-14.
 * @param {{
 *   deliveryRepository: object,
 *   auditLogRepository?: object | null,
 * }} deps
 */
export function createDeliveryService({ deliveryRepository, auditLogRepository = null }) {
  /** Ghi nhật ký `AUTH_DENIED` ngoài transaction để không mất dấu khi rollback. */
  async function logAuthDenied({ authUser, branchId = null, entityId = null, reason }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog(
        {
          actorUserId: authUser?.id ?? null,
          branchId,
          actionType: AUDIT_ACTIONS.AUTH_DENIED,
          entityType: "orders",
          entityId,
          reason,
        },
        null,
      );
    } catch {
      // Không để lỗi ghi log phụ che mất 403 AUTH-002.
    }
  }

  /** Chạy hàm kiểm quyền; nếu ném AUTH-002 tự ghi audit_logs rồi ném tiếp. */
  async function guardWithAudit(checkFn, auditContext) {
    try {
      return checkFn();
    } catch (err) {
      if (err?.code === "AUTH-002") {
        await logAuthDenied(auditContext);
      }
      throw err;
    }
  }

  /** Kiểm tra quyền SHIPPER (được phân công đúng đơn + đúng chi nhánh) hoặc ADMIN. */
  async function assertDriverAccess(authUser, order, reason) {
    if (hasAnyRole(authUser, [ROLES.ADMIN])) return;
    await guardWithAudit(
      () => {
        assertBranchAccess(authUser, [ROLES.SHIPPER], order.branch_id);
        if (order.assigned_shipper_user_id == null) {
          throw new AppError("AUTH-002");
        }
        if (String(order.assigned_shipper_user_id) !== String(authUser.id)) {
          throw new AppError("AUTH-002");
        }
      },
      { authUser, branchId: order.branch_id, entityId: order.id, reason },
    );
  }

  /** Xác định Shipper cho đơn `INTERNAL_BIKE` theo 5 điểm nghiệp vụ đã chốt. */
  async function resolveShipperAssignment({ authUser, order, payload, client }) {
    if (payload.delivery_method === DELIVERY_METHODS.SELF_PICKUP) {
      return { assignedShipperUserId: null, warning: null };
    }
    const activeShippers = await deliveryRepository.listActiveShippersByBranch(
      order.branch_id,
      client,
    );
    const activeIds = new Set(activeShippers.map((s) => String(s.id)));
    const requestedId = payload.assigned_shipper_user_id;

    if (requestedId != null) {
      if (!activeIds.has(String(requestedId))) {
        throw new AppError("BIZ-009", [
          { field: "assigned_shipper_user_id", issue: "SHIPPER_NOT_IN_BRANCH" },
        ]);
      }
      return { assignedShipperUserId: Number(requestedId), warning: null };
    }

    // Người soạn kiêm SHIPPER mà bỏ trống → tự phân công cho chính mình.
    if (activeIds.has(String(authUser.id))) {
      return { assignedShipperUserId: Number(authUser.id), warning: null };
    }

    if (activeShippers.length === 0) {
      return {
        assignedShipperUserId: null,
        warning: {
          code: "BIZ-009",
          message:
            "Chi nhánh hiện chưa có nhân sự Giao hàng cho đơn giao tận nơi. Vui lòng gán nhân sự tại UC-33.",
        },
      };
    }
    // Chi nhánh đã có Shipper nhưng chưa chọn người giao → chặn ngay từ bước xuất kho.
    throw new AppError("BIZ-009", [
      { field: "assigned_shipper_user_id", issue: "SHIPPER_REQUIRED" },
    ]);
  }

  return {
    /** Danh sách thẻ đơn giao cho `SCR-08` (`GET /api/deliveries`). */
    async listDeliveries({ authUser, query = {} }) {
      let scope;
      try {
        scope = resolveDeliveryScope(authUser);
      } catch (err) {
        if (err?.code === "AUTH-002") {
          await logAuthDenied({
            authUser,
            reason: "Không đủ vai trò xem danh sách giao hàng",
          });
        }
        throw err;
      }

      await assertBranchFilterAllowed({
        authUser,
        scope,
        branchId: query.branchId,
        logAuthDenied,
      });

      const { from, to } = normalizeDateRange(query.from, query.to);
      const sort = parseSort(query.sort);
      if (!sort) {
        throw new AppError("VAL-001", [{ field: "sort", issue: "INVALID_FORMAT" }]);
      }
      const statuses = query.statuses ?? ["READY_FOR_DELIVERY", "DELIVERING"];
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

      const { rows, total } = await deliveryRepository.listDeliveries({
        isGlobal: scope.isGlobal,
        branchId: query.branchId ?? null,
        accountantBranchIds: scope.accountantBranchIds,
        branchOpsBranchIds: scope.branchOpsBranchIds,
        shipperUserId: scope.shipperUserId,
        shipperBranchIds: scope.shipperBranchIds,
        statuses,
        paymentStatus: query.paymentStatus ?? null,
        q: query.q ?? null,
        from,
        to,
        sortBy: sort.sortBy,
        sortDir: sort.sortDir,
        page,
        limit,
      });

      return {
        data: rows.map((row) =>
          serializeDeliveryRow(maskDeliveryRow(row, shouldMaskCustomerPii(authUser, row.branch_id))),
        ),
        meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
      };
    },

    /** Nhận soạn đơn chống trùng (`POST /api/orders/:id/claim-prep`). */
    async claimPrep({ authUser, orderId }) {
      return deliveryRepository.withTransaction(async (client) => {
        const order = await deliveryRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) throw new AppError("APP-002");

        await guardWithAudit(
          () => assertBranchAccess(authUser, PREP_ROLES, order.branch_id),
          {
            authUser,
            branchId: order.branch_id,
            entityId: order.id,
            reason: "Nhận soạn đơn ngoài phạm vi chi nhánh",
          },
        );

        if (order.status === "PREPARING") {
          if (String(order.assigned_picker_user_id) === String(authUser.id)) {
            return {
              id: order.id,
              status: order.status,
              assigned_picker_user_id: order.assigned_picker_user_id,
              picker_name: order.picker_name ?? authUser.full_name ?? null,
            };
          }
          throw new AppError("BIZ-006", [
            {
              field: "assigned_picker_user_id",
              issue: "ALREADY_CLAIMED",
              picker_name: order.picker_name ?? null,
            },
          ]);
        }

        if (order.status !== "WAITING_PREP") {
          throw new AppError("BIZ-007", [{ field: "status", issue: "INVALID_STATUS" }]);
        }

        const updated = await deliveryRepository.updateOrderRow(
          order.id,
          { status: "PREPARING", assignedPickerUserId: authUser.id },
          client,
        );
        await deliveryRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: "WAITING_PREP",
            toStatus: "PREPARING",
            reason: "Bắt đầu soạn đơn",
          },
          client,
        );

        return {
          id: updated.id,
          status: updated.status,
          assigned_picker_user_id: updated.assigned_picker_user_id,
          picker_name: authUser.full_name ?? order.picker_name ?? null,
        };
      });
    },

    /** Xuất kho FEFO & chuyển `READY_FOR_DELIVERY` (`POST /api/orders/:id/allocate-fefo`). */
    async allocateFefo({ authUser, orderId, payload }) {
      if (
        payload.delivery_method !== DELIVERY_METHODS.INTERNAL_BIKE &&
        payload.delivery_method !== DELIVERY_METHODS.SELF_PICKUP
      ) {
        throw new AppError("VAL-001", [{ field: "delivery_method", issue: "INVALID_ENUM" }]);
      }

      return deliveryRepository.withTransaction(async (client) => {
        const order = await deliveryRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) throw new AppError("APP-002");

        await guardWithAudit(
          () => assertBranchAccess(authUser, PREP_ROLES, order.branch_id),
          {
            authUser,
            branchId: order.branch_id,
            entityId: order.id,
            reason: "Xuất kho FEFO ngoài phạm vi chi nhánh",
          },
        );

        assertFefoPreconditions(order, payload);

        const shipper = await resolveShipperAssignment({
          authUser,
          order,
          payload,
          client,
        });

        const items = await deliveryRepository.findOrderItemsByOrderId(order.id, client);
        if (items.length === 0) {
          throw new AppError("BIZ-007", [{ field: "items", issue: "EMPTY_ORDER" }]);
        }

        const productIds = [...new Set(items.map((item) => Number(item.product_id)))];
        const batches = await deliveryRepository.lockFefoBatchesByProductsForUpdate(
          order.branch_id,
          productIds,
          client,
        );
        const plan = planFefoAllocations(items, batches);
        if (!plan.sufficient) {
          throw new AppError("BIZ-004");
        }

        const updatedCount = await deliveryRepository.deductBatchQuantities(
          plan.batchDeductions,
          client,
        );
        if (updatedCount !== plan.batchDeductions.length) {
          throw new AppError("BIZ-005");
        }

        const insertedAllocations = await persistAllocations({
          deliveryRepository,
          authUser,
          plan,
          client,
        });

        const updated = await deliveryRepository.updateOrderRow(
          order.id,
          {
            status: "READY_FOR_DELIVERY",
            deliveryMethod: payload.delivery_method,
            assignedShipperUserId: shipper.assignedShipperUserId,
          },
          client,
        );

        const totalQuantity = plan.allocations.reduce((sum, a) => sum + a.quantity, 0);
        await deliveryRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: "PREPARING",
            toStatus: "READY_FOR_DELIVERY",
            reason: `Đã xuất FEFO ${totalQuantity} hũ`,
          },
          client,
        );

        await recordAllocateAudit({
          auditLogRepository,
          authUser,
          order,
          payload,
          insertedAllocations,
          client,
        });

        return {
          id: updated.id,
          status: updated.status,
          assigned_shipper_user_id: updated.assigned_shipper_user_id,
          allocations: plan.allocations.map((a) => ({
            batch_id: a.batch_id,
            batch_code: a.batch_code,
            quantity: a.quantity,
            allocation_type: "OUTBOUND",
          })),
          ...(shipper.warning ? { warning: shipper.warning } : {}),
        };
      });
    },

    /** Bắt đầu giao (`POST /api/orders/:id/start-delivery`). */
    async startDelivery({ authUser, orderId }) {
      return deliveryRepository.withTransaction(async (client) => {
        const order = await deliveryRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) throw new AppError("APP-002");

        await assertDriverAccess(
          authUser,
          order,
          "Bắt đầu giao đơn không được phân công hoặc sai chức vụ",
        );

        if (
          order.status !== "READY_FOR_DELIVERY" ||
          order.delivery_method !== DELIVERY_METHODS.INTERNAL_BIKE ||
          order.assigned_shipper_user_id == null
        ) {
          throw new AppError("BIZ-007", [{ field: "status", issue: "INVALID_STATUS" }]);
        }

        const updated = await deliveryRepository.updateOrderRow(
          order.id,
          { status: "DELIVERING" },
          client,
        );
        await deliveryRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: "READY_FOR_DELIVERY",
            toStatus: "DELIVERING",
            reason: "Shipper bắt đầu giao hàng",
          },
          client,
        );

        return { id: updated.id, status: updated.status };
      });
    },

    /** Báo giao thất bại có lý do (`POST /api/orders/:id/fail-delivery`) — không hoàn kho. */
    async failDelivery({ authUser, orderId, payload }) {
      return deliveryRepository.withTransaction(async (client) => {
        const order = await deliveryRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) throw new AppError("APP-002");

        await assertDriverAccess(
          authUser,
          order,
          "Báo giao thất bại cho đơn không được phân công hoặc sai chức vụ",
        );

        if (order.status !== "DELIVERING") {
          throw new AppError("BIZ-007", [{ field: "status", issue: "INVALID_STATUS" }]);
        }

        const reason = String(payload?.reason ?? "").trim();
        if (!reason) {
          throw new AppError("BIZ-010", [{ field: "reason", issue: "REQUIRED" }]);
        }

        const updated = await deliveryRepository.updateOrderRow(
          order.id,
          { status: "DELIVERY_FAILED" },
          client,
        );
        await deliveryRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: "DELIVERING",
            toStatus: "DELIVERY_FAILED",
            reason,
          },
          client,
        );

        return { id: updated.id, status: updated.status };
      });
    },

    /** Xác nhận nhập hoàn hàng lại tủ (`POST /api/orders/:id/restock`). */
    async restock({ authUser, orderId, payload }) {
      return deliveryRepository.withTransaction(async (client) => {
        const order = await deliveryRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) throw new AppError("APP-002");

        await guardWithAudit(
          () => assertBranchAccess(authUser, PREP_ROLES, order.branch_id),
          {
            authUser,
            branchId: order.branch_id,
            entityId: order.id,
            reason: "Nhập hoàn kho ngoài phạm vi chi nhánh",
          },
        );

        if (order.status !== "DELIVERY_FAILED") {
          throw new AppError("BIZ-007", [{ field: "status", issue: "INVALID_STATUS" }]);
        }

        const allocations = await deliveryRepository.listAllocationsByOrderId(order.id, client);
        const outbounds = assertRestockable(allocations);

        const batchIds = [...new Set(outbounds.map((a) => Number(a.production_batch_id)))];
        const lockedBatches = await deliveryRepository.lockBatchesByIdsForUpdate(batchIds, client);
        if (lockedBatches.length !== batchIds.length) {
          throw new AppError("BIZ-007", [
            { field: "production_batch_id", issue: "BATCH_NOT_FOUND" },
          ]);
        }
        assertBatchesNotExpired(lockedBatches);

        const { updates, restockRows } = buildRestockRows(outbounds, authUser);

        const updatedCount = await deliveryRepository.incrementBatchQuantities(updates, client);
        if (updatedCount !== updates.length) {
          throw new AppError("BIZ-007", [{ field: "allocations", issue: "RESTOCK_CONFLICT" }]);
        }

        await deliveryRepository.insertBatchAllocationsMulti(restockRows, client);

        const restockedQuantity = restockRows.reduce((sum, r) => sum + r.quantity, 0);
        const note = payload?.note ? String(payload.note).trim() : null;

        if (auditLogRepository?.recordAuditLog) {
          await auditLogRepository.recordAuditLog(
            {
              actorUserId: authUser.id,
              branchId: order.branch_id,
              actionType: AUDIT_ACTIONS.INVENTORY_RETURNED,
              entityType: "orders",
              entityId: order.id,
              afterValue: {
                order_code: order.order_code,
                restocked_quantity: restockedQuantity,
                allocations: restockRows.map((r) => ({
                  batch_id: r.productionBatchId,
                  quantity: r.quantity,
                })),
              },
              reason: note || "Nhập hoàn hàng giao thất bại",
            },
            client,
          );
        }

        return {
          id: order.id,
          status: order.status,
          restocked_quantity: restockedQuantity,
          allocations: restockRows.map((r) => ({
            batch_id: r.productionBatchId,
            quantity: r.quantity,
            allocation_type: "RETURN_RESTOCK",
          })),
        };
      });
    },
  };
}

export default createDeliveryService;
