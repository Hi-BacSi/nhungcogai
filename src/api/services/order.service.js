/**
 * services/order.service.js — Nghiệp vụ cốt lõi UC-09 (Đơn hàng: danh sách, chi tiết,
 * tạo đơn, bán tại quầy POS, sửa đơn, duyệt freeship, hủy đơn).
 *
 * Ranh giới:
 *  - Không biết về HTTP (`req`/`res`), chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Toàn bộ thao tác ghi nhiều bảng đều bọc trong `orderRepository.withTransaction(client)`.
 *  - Mọi kiểm tra quyền 2 trục (Vai trò × Chi nhánh) đều thực thi tại đây kết hợp route guard.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import {
  DEFAULT_SHIPPING_FEE_VND,
  DELIVERY_METHODS,
  LOYALTY_MAX_STAMPS,
  LOYALTY_MIN_PAID_CUPS,
  canEditOrder,
  calculateOrderItemsAndTotals,
  nextStampCountAfterPayment,
} from "../lib/order-pricing.js";
import { isValidVnPhone, maskAddress, maskPhone, normalizePhone } from "../lib/phone.js";
import {
  assertAllRolesOnBranch,
  assertBranchAccess,
  assertOwnerAccess,
  hasAnyRole,
  hasRoleOnBranch,
  resolveAllowedBranchIds,
} from "../lib/scope.js";
import { planFefoAllocations } from "./delivery.service.js";
import {
  buildHistoricalOrderResponse,
  resolveHistoricalCogsVnd,
  sumLoyaltyEligiblePaidQuantity,
  validateHistoricalOrderInput,
} from "./historical-order.helper.js";

const ORDER_VIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.SALE_CSKH, ROLES.BRANCH_OPS];
const ORDER_WRITE_ROLES = [ROLES.ADMIN, ROLES.SALE_CSKH];
const PII_VIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.SALE_CSKH, ROLES.SHIPPER];
const MAX_LIST_SPAN_DAYS = 366;
const SCHEDULE_PAST_GRACE_MS = 5 * 60 * 1000;

/**
 * Kiểm tra xem người gọi có bị che SĐT + địa chỉ giao trên dòng đơn thuộc `branchId` hay không.
 * Nếu truyền `branchId`, xét theo quyền của từng vai trò × chi nhánh của dòng (TD-018).
 * Nếu bỏ trống `branchId`, giữ hành vi cũ để tương thích ngược các test 1 tham số.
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

/**
 * Che SĐT & địa chỉ giao trên một dòng đơn khi `shouldMask === true`.
 * @param {object} row
 * @param {boolean} shouldMask
 */
export function maskOrderRow(row, shouldMask) {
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

  const diffDays = Math.round((toMs - fromMs) / 86400000);
  if (diffDays > MAX_LIST_SPAN_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "RANGE_TOO_LONG" }]);
  }

  return { from, to };
}

/** Đọc sản phẩm & combo và kiểm tra sản phẩm đang ACTIVE, combo thuộc đúng sản phẩm. */
async function loadAndVerifyProductsAndCombos({ items, productRepository, client }) {
  const productIds = items.map((item) => item.product_id);
  const comboIds = items.map((item) => item.product_combo_id).filter(Boolean);

  const { productsById, combosById } = await productRepository.findProductsAndCombosByIds({
    productIds,
    comboIds,
    client,
  });

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const product = productsById.get(String(item.product_id));
    if (!product || product.status !== "ACTIVE") {
      throw new AppError("VAL-001", [{ field: `items.${i}.product_id`, issue: "INACTIVE_OR_MISSING" }]);
    }
    if (item.product_combo_id) {
      const combo = combosById.get(String(item.product_combo_id));
      if (!combo || !combo.is_active || String(combo.product_id) !== String(product.id)) {
        throw new AppError("VAL-001", [
          { field: `items.${i}.product_combo_id`, issue: "INVALID_COMBO" },
        ]);
      }
    }
  }

  return { productsById, combosById };
}

/** Gom tổng nhu cầu xuất kho theo từng `product_id` (gồm paid + bonus + loyalty_bonus). */
function aggregateRequiredQuantityByProduct(calculatedItems) {
  const totals = new Map();
  for (const item of calculatedItems) {
    const key = String(item.product_id);
    const qty =
      Number(item.paid_quantity) +
      Number(item.bonus_quantity || 0) +
      Number(item.loyalty_bonus_quantity || 0);
    totals.set(key, (totals.get(key) ?? 0) + qty);
  }
  return totals;
}

/**
 * Kiểm tra nếu người gọi ép đổi thưởng (`force_loyalty_redeem`) nhưng tổng hũ trả tiền
 * của sản phẩm đủ điều kiện chưa đạt 5 → ném đúng `422 BIZ-013` trước khi `calculateOrderItemsAndTotals`
 * kiểm đến điều kiện 4/5 tem (`409 BIZ-012`).
 */
function assertLoyaltyMinimumCupsIfForced({ items, productsById, combosById, forceLoyaltyRedeem }) {
  if (!forceLoyaltyRedeem) return;
  let eligiblePaidCups = 0;
  for (const line of items) {
    const product = productsById.get(String(line.product_id));
    if (!product?.is_loyalty_eligible) continue;
    const combo = line.product_combo_id ? combosById.get(String(line.product_combo_id)) : null;
    eligiblePaidCups += combo
      ? Number(line.paid_quantity) * Number(combo.paid_quantity)
      : Number(line.paid_quantity);
  }
  if (eligiblePaidCups < LOYALTY_MIN_PAID_CUPS) {
    throw new AppError("BIZ-013", [{ field: "items", issue: "LOYALTY_MIN_CUPS" }]);
  }
}

/**
 * Tạo service đơn hàng UC-09.
 * @param {{
 *   orderRepository: object,
 *   customerRepository: object,
 *   productRepository: object,
 *   auditLogRepository?: object | null,
 * }} deps
 */
export function createOrderService({
  orderRepository,
  customerRepository,
  productRepository,
  auditLogRepository = null,
  deliveryRepository = null,
  cashbookRepository = null,
  careReminderService = null,
}) {
  /** Tìm hoặc tạo khách hàng cho đơn lịch sử (UC-37) — chạy tuần tự trên `client` của transaction. */
  async function resolveHistoricalCustomer({
    input,
    isWalkIn,
    normalizedPhone,
    deliveryMethod,
    branch,
    authUser,
    client,
  }) {
    if (isWalkIn) {
      return {
        customer: null,
        customerCreated: false,
        customerNameSnapshot: "Khách vãng lai",
      };
    }
    const trimmedName = input.customer_name ? String(input.customer_name).trim() : "";
    const trimmedAddress = input.delivery_address ? String(input.delivery_address).trim() : null;
    const existing = await customerRepository.findByPhone(normalizedPhone, client);
    if (existing) {
      const locked = await customerRepository.findByIdForUpdate(existing.id, client);
      if (locked?.is_anonymized) {
        throw new AppError("BIZ-018");
      }
      const resolved = locked ?? existing;
      return {
        customer: resolved,
        customerCreated: false,
        customerNameSnapshot: resolved.full_name,
      };
    }
    if (!trimmedName) {
      throw new AppError("VAL-001", [{ field: "customer_name", issue: "REQUIRED" }]);
    }
    if (
      input.care_owner_user_id != null &&
      typeof customerRepository.findActiveUserById === "function"
    ) {
      const owner = await customerRepository.findActiveUserById(input.care_owner_user_id, client);
      if (!owner) {
        throw new AppError("VAL-001", [{ field: "care_owner_user_id", issue: "USER_NOT_FOUND" }]);
      }
    }
    let created;
    try {
      created = await customerRepository.createCustomer(
        {
          phone: normalizedPhone,
          fullName: trimmedName,
          defaultAddress: trimmedAddress,
          careOwnerUserId: input.care_owner_user_id ?? authUser.id,
          primaryBranchId: branch.id,
          hasPriorDeliveryHistory: deliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE,
        },
        client,
      );
    } catch (err) {
      if (err?.code === "23505") {
        throw new AppError("BIZ-018");
      }
      throw err;
    }
    return {
      customer: created,
      customerCreated: true,
      customerNameSnapshot: created.full_name,
    };
  }

  /** Tính trước giá vốn, tích điểm và tổng tiền cho đơn lịch sử (UC-37). */
  function computeHistoricalTotals({ input, productsById, combosById, customer, applyLoyalty }) {
    const forceLoyaltyRedeem = applyLoyalty ? Boolean(input.force_loyalty_redeem) : false;
    assertLoyaltyMinimumCupsIfForced({
      items: input.items,
      productsById,
      combosById,
      forceLoyaltyRedeem,
    });

    const calculated = calculateOrderItemsAndTotals({
      items: input.items,
      productsById,
      combosById,
      deliveryMethod: DELIVERY_METHODS.SELF_PICKUP,
      isFirstOrderFreeship: false,
      customerLoyaltyStampCount: applyLoyalty ? (customer?.loyalty_stamp_count ?? 0) : 0,
      hasOpenLoyaltyOrder: false,
      forceLoyaltyRedeem,
    });

    const eligiblePaidQty = sumLoyaltyEligiblePaidQuantity(calculated.items, productsById);
    const shouldEarnLoyalty =
      applyLoyalty && Boolean(customer) && eligiblePaidQty >= LOYALTY_MIN_PAID_CUPS;
    const historicalCogsVnd = resolveHistoricalCogsVnd(input.historical_cogs_vnd, calculated.items);
    return { calculated, shouldEarnLoyalty, historicalCogsVnd };
  }

  /** Ghi sổ tích điểm cho đơn lịch sử (EARN +1 và REDEEM -5 nếu đổi thưởng) và trả số tem mới. */
  async function applyHistoricalLoyalty({
    order,
    branchId,
    customer,
    calculated,
    shouldEarnLoyalty,
    authUser,
    client,
  }) {
    if (!shouldEarnLoyalty || !customer) {
      return customer?.loyalty_stamp_count ?? 0;
    }
    await orderRepository.insertLoyaltyLedger(
      {
        customerId: customer.id,
        orderId: order.id,
        branchId,
        createdByUserId: authUser.id,
        eventType: "EARN",
        deltaStamps: 1,
        note: `Tích tem đơn lịch sử ${order.order_code}`,
      },
      client,
    );
    if (calculated.loyalty.redeemed) {
      await orderRepository.insertLoyaltyLedger(
        {
          customerId: customer.id,
          orderId: order.id,
          branchId,
          createdByUserId: authUser.id,
          eventType: "REDEEM",
          deltaStamps: -5,
          note: `Đổi 2 hũ tặng đơn lịch sử ${order.order_code}`,
        },
        client,
      );
    }
    const nextStampCount = nextStampCountAfterPayment({
      currentStampCount: customer.loyalty_stamp_count,
      redeemed: calculated.loyalty.redeemed,
    });
    await customerRepository.updateLoyaltyStampCount(customer.id, nextStampCount, client);
    return nextStampCount;
  }

  /** Chuẩn bị dữ liệu đơn lịch sử trong transaction (chi nhánh → sản phẩm → khách → tích điểm). */
  async function prepareHistoricalDraft({ authUser, input, validated, client }) {
    const branch = await orderRepository.findBranchById(input.branch_id, client);
    if (!branch) throw new AppError("APP-002");
    if (branch.status !== "ACTIVE") throw new AppError("BIZ-003");

    const { productsById, combosById } = await loadAndVerifyProductsAndCombos({
      items: input.items,
      productRepository,
      client,
    });

    const customerCtx = await resolveHistoricalCustomer({
      input,
      isWalkIn: validated.isWalkIn,
      normalizedPhone: validated.normalizedPhone,
      deliveryMethod: validated.deliveryMethod,
      branch,
      authUser,
      client,
    });
    const applyLoyalty = validated.applyLoyaltyRequested && Boolean(customerCtx.customer);
    if (applyLoyalty && customerCtx.customer) {
      const hasOpening =
        typeof orderRepository.hasOpeningBalanceLedger === "function"
          ? await orderRepository.hasOpeningBalanceLedger(customerCtx.customer.id, client)
          : false;
      if (hasOpening) throw new AppError("BIZ-020");
    }

    const computed = computeHistoricalTotals({
      input,
      productsById,
      combosById,
      customer: customerCtx.customer,
      applyLoyalty,
    });
    const orderCode = await orderRepository.generateOrderCode(
      branch.code,
      new Date(validated.paidAtIso),
      client,
    );
    return { branch, customerCtx, ...computed, orderCode };
  }

  /** Chèn đơn, dòng hàng, lịch sử trạng thái, thanh toán và tích điểm cho đơn lịch sử. */
  async function insertHistoricalOrderRecords({ authUser, input, validated, draft, client }) {
    const { branch, customerCtx, calculated, historicalCogsVnd, orderCode } = draft;
    const { customer, customerNameSnapshot } = customerCtx;
    const trimmedNote = input.note ? String(input.note).trim() : null;
    const trimmedAddress = input.delivery_address ? String(input.delivery_address).trim() : null;
    const order = await orderRepository.insertOrder(
      {
        orderCode,
        branchId: branch.id,
        customerId: customer?.id ?? null,
        createdByUserId: authUser.id,
        customerNameSnapshot,
        customerPhoneSnapshot: validated.isWalkIn ? null : validated.normalizedPhone,
        deliveryAddressSnapshot: trimmedAddress || null,
        deliveryScheduledAt: validated.paidAtIso,
        deliveryMethod: validated.deliveryMethod,
        status: "COMPLETED",
        paymentStatus: "PAID",
        shippingFeeCustomerVnd: 0,
        shippingFeeShopVnd: 0,
        subtotalVnd: calculated.totals.subtotal_vnd,
        totalPayableVnd: calculated.totals.subtotal_vnd,
        note: trimmedNote,
        isHistorical: true,
        historicalCogsVnd,
      },
      client,
    );
    const insertedItems = await orderRepository.insertOrderItems(order.id, calculated.items, client);
    await orderRepository.insertOrderStatusHistory(
      {
        orderId: order.id,
        changedByUserId: authUser.id,
        fromStatus: null,
        toStatus: "COMPLETED",
        reason: "Nhập tay đơn hàng lịch sử",
      },
      client,
    );
    const payment = await orderRepository.insertOrderPayment(
      {
        orderId: order.id,
        collectedByUserId: authUser.id,
        paymentMethod: input.payment_method,
        amountPaidVnd: Number(order.total_payable_vnd),
        paidAt: validated.paidAtIso,
        note: trimmedNote,
      },
      client,
    );
    return { order, insertedItems, payment };
  }

  /** Ghi nhắc chăm sóc (nếu bật) và audit_HISTORICAL_ORDER_CREATED trong transaction. */
  async function recordHistoricalSideEffects({
    authUser,
    input,
    validated,
    draft,
    order,
    client,
  }) {
    const { branch, customerCtx, historicalCogsVnd } = draft;
    if (
      validated.createCareReminder &&
      customerCtx.customer &&
      careReminderService?.syncReminderForCompletedOrder
    ) {
      await careReminderService.syncReminderForCompletedOrder({
        order,
        completedAt: validated.paidAtIso,
        skipIfOverdue: true,
        client,
      });
    }
    if (auditLogRepository?.recordAuditLog) {
      await auditLogRepository.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: branch.id,
          actionType: AUDIT_ACTIONS.HISTORICAL_ORDER_CREATED,
          entityType: "orders",
          entityId: order.id,
          afterValue: {
            order_code: order.order_code,
            paid_date: input.paid_date,
            historical_cogs_vnd: historicalCogsVnd,
            is_historical: true,
          },
          reason: input.note ? String(input.note).trim() : "Nhập tay đơn hàng lịch sử",
        },
        client,
      );
    }
  }

  /** Ghi nhận toàn bộ bản ghi đơn lịch sử trong transaction và dựng phản hồi chuẩn. */
  async function persistHistoricalOrder({ authUser, input, validated, draft, client }) {
    const { branch, customerCtx, calculated, shouldEarnLoyalty, historicalCogsVnd } = draft;
    const { order, insertedItems, payment } = await insertHistoricalOrderRecords({
      authUser,
      input,
      validated,
      draft,
      client,
    });
    const finalStampCount = await applyHistoricalLoyalty({
      order,
      branchId: branch.id,
      customer: customerCtx.customer,
      calculated,
      shouldEarnLoyalty,
      authUser,
      client,
    });
    await recordHistoricalSideEffects({ authUser, input, validated, draft, order, client });
    return buildHistoricalOrderResponse({
      order,
      branchCode: branch.code,
      insertedItems,
      payment,
      calculated,
      historicalCogsVnd,
      customer: customerCtx.customer,
      customerCreated: customerCtx.customerCreated,
      shouldEarnLoyalty,
      finalStampCount,
    });
  }

  /** Kiểm tra tổng hợp lỗi tồn khả dụng khi tạo/sửa đơn thường (chưa trừ kho thật). */
  async function checkStockOrDecideStatus({ branchId, calculatedItems, allowWaitNextBatch, client }) {
    const requiredMap = aggregateRequiredQuantityByProduct(calculatedItems);
    const availableMap = await orderRepository.getAvailableStockByProducts(
      branchId,
      [...requiredMap.keys()],
      client,
    );

    let shortOfStock = false;
    for (const [productId, needed] of requiredMap.entries()) {
      const available = availableMap.get(productId) ?? 0;
      if (available < needed) {
        shortOfStock = true;
        break;
      }
    }

    if (shortOfStock && !allowWaitNextBatch) {
      throw new AppError("BIZ-004");
    }

    return shortOfStock ? "WAITING_NEXT_BATCH" : "WAITING_PREP";
  }

  /**
   * Ghi nhật ký `AUTH_DENIED` ngoài transaction (`client = null`) để dù transaction có
   * rollback cũng không mất dấu vết truy cập trái phép.
   */
  async function logServiceAuthDenied({ authUser, branchId = null, entityId = null, reason }) {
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

  /** Chạy hàm kiểm quyền (nếu ném AUTH-002 thì tự ghi audit_logs trước khi ném tiếp). */
  async function guardWithAudit(checkFn, auditContext) {
    try {
      return checkFn();
    } catch (err) {
      if (err?.code === "AUTH-002") {
        await logServiceAuthDenied(auditContext);
      }
      throw err;
    }
  }

  /** Kiểm tra quyền xem chi tiết đơn (2 trục + Shipper chính chủ). */
  async function assertOrderDetailAccess({ authUser, detail }) {
    const hasGeneralAccess = hasAnyRole(authUser, ORDER_VIEW_ROLES);
    if (hasGeneralAccess) {
      const scope = resolveAllowedBranchIds(authUser, ORDER_VIEW_ROLES);
      const canViewBranch = scope.isGlobal || scope.branchIds.includes(String(detail.branch_id));
      if (canViewBranch) return;

      if (hasAnyRole(authUser, [ROLES.SHIPPER])) {
        await guardWithAudit(
          () => {
            // Shipper phải thỏa CẢ HAI điều kiện (phan-quyen.md Mục 3.4):
            // đơn được phân công cho mình VÀ chi nhánh thuộc phạm vi chức vụ SHIPPER.
            assertBranchAccess(authUser, [ROLES.SHIPPER], detail.branch_id);
            assertOwnerAccess(authUser, detail.assigned_shipper_user_id);
          },
          {
            authUser,
            branchId: detail.branch_id,
            entityId: detail.id,
            reason: "Truy cập chi tiết đơn không được phân công giao",
          },
        );
        return;
      }

      await logServiceAuthDenied({
        authUser,
        branchId: detail.branch_id,
        entityId: detail.id,
        reason: "Truy cập chi tiết đơn ngoài phạm vi chi nhánh",
      });
      throw new AppError("AUTH-002");
    }

    if (hasAnyRole(authUser, [ROLES.SHIPPER])) {
      await guardWithAudit(
        () => {
          // Shipper phải thỏa CẢ HAI điều kiện (phan-quyen.md Mục 3.4):
          // đơn được phân công cho mình VÀ chi nhánh thuộc phạm vi chức vụ SHIPPER.
          assertBranchAccess(authUser, [ROLES.SHIPPER], detail.branch_id);
          assertOwnerAccess(authUser, detail.assigned_shipper_user_id);
        },
        {
          authUser,
          branchId: detail.branch_id,
          entityId: detail.id,
          reason: "Shipper truy cập đơn không thuộc về mình",
        },
      );
      return;
    }

    await logServiceAuthDenied({
      authUser,
      branchId: detail.branch_id,
      entityId: detail.id,
      reason: "Không đủ vai trò xem chi tiết đơn hàng",
    });
    throw new AppError("AUTH-002");
  }

  /** Gắn danh sách Shipper khả dụng & đề xuất FEFO khi đơn ở trạng thái `PREPARING`. */
  async function attachPrepPreview({ authUser, detail, result }) {
    if (
      !deliveryRepository?.listActiveShippersByBranch ||
      !deliveryRepository?.listAvailableFefoBatchesByProducts ||
      !hasRoleOnBranch(authUser, [ROLES.ADMIN, ROLES.BRANCH_OPS], detail.branch_id)
    ) {
      return;
    }
    if (detail.status !== "PREPARING") {
      result.available_shippers = [];
      result.fefo_preview = null;
      return;
    }
    const [availableShippers, batches] = await Promise.all([
      deliveryRepository.listActiveShippersByBranch(detail.branch_id),
      deliveryRepository.listAvailableFefoBatchesByProducts(
        detail.branch_id,
        detail.items.map((item) => item.product_id),
      ),
    ]);
    const plan = planFefoAllocations(detail.items, batches);
    result.available_shippers = availableShippers;
    result.fefo_preview = {
      sufficient: plan.sufficient,
      items: plan.previewItems,
    };
  }

  return {
    /** Danh sách đơn hàng có phân trang & lọc nhiều tiêu chí (SCR-05). */
    async listOrders({ authUser, query = {} }) {
      const scope = resolveAllowedBranchIds(authUser, ORDER_VIEW_ROLES);
      if (!scope.hasAccess) {
        throw new AppError("AUTH-002");
      }

      if (query.branchId != null) {
        assertBranchAccess(authUser, ORDER_VIEW_ROLES, query.branchId);
      }

      const { from, to } = normalizeDateRange(query.from, query.to);
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

      const { rows, total } = await orderRepository.listOrders({
        allowedBranchIds: scope.branchIds,
        isGlobal: scope.isGlobal,
        branchId: query.branchId ?? null,
        statuses: query.statuses ?? [],
        deliveryMethod: query.deliveryMethod ?? null,
        paymentStatus: query.paymentStatus ?? null,
        q: query.q ?? null,
        from,
        to,
        sortBy: query.sortBy ?? "created_at",
        sortDir: query.sortDir ?? "DESC",
        page,
        limit,
      });

      return {
        data: rows.map((row) => maskOrderRow(row, shouldMaskCustomerPii(authUser, row.branch_id))),
        meta: {
          page,
          limit,
          total,
          total_pages: Math.ceil(total / limit),
        },
      };
    },

    /** Chi tiết một đơn hàng (SCR-07). Shipper chỉ xem được đơn phân công cho mình. */
    async getOrderDetail({ authUser, orderId }) {
      const detail = await orderRepository.findOrderDetailById(orderId);
      if (!detail) {
        throw new AppError("APP-002");
      }

      await assertOrderDetailAccess({ authUser, detail });
      const result = maskOrderRow(detail, shouldMaskCustomerPii(authUser, detail.branch_id));
      await attachPrepPreview({ authUser, detail, result });
      return result;
    },

    /**
     * Tạo đơn hàng mới (giao tận nơi `INTERNAL_BIKE` hoặc tự đến lấy `SELF_PICKUP`).
     * Chưa trừ kho vật lý: chỉ kiểm tra tồn khả dụng của các lô còn hạn để báo `BIZ-004`
     * hoặc chuyển sang `WAITING_NEXT_BATCH` nếu nhân viên bật "Hẹn giao ngày sau".
     */
    async createOrder({ authUser, payload }) {
      assertBranchAccess(authUser, ORDER_WRITE_ROLES, payload.branch_id);

      const normalizedPhone = normalizePhone(payload.customer_phone);
      if (!isValidVnPhone(normalizedPhone)) {
        throw new AppError("VAL-002", [{ field: "customer_phone", issue: "INVALID_FORMAT" }]);
      }

      const scheduledAt = new Date(payload.delivery_scheduled_at);
      if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() - SCHEDULE_PAST_GRACE_MS) {
        throw new AppError("VAL-004", [{ field: "delivery_scheduled_at", issue: "PAST_DATE" }]);
      }

      const deliveryMethod = payload.delivery_method;
      const trimmedAddress = payload.delivery_address ? String(payload.delivery_address).trim() : null;
      if (deliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE && !trimmedAddress) {
        throw new AppError("VAL-001", [{ field: "delivery_address", issue: "REQUIRED" }]);
      }

      return orderRepository.withTransaction(async (client) => {
        const branch = await orderRepository.findBranchById(payload.branch_id, client);
        if (!branch) {
          throw new AppError("APP-002");
        }
        if (branch.status !== "ACTIVE") {
          throw new AppError("BIZ-003");
        }

        // Tìm khách theo SĐT chuẩn hoá; chưa có thì tạo mới gắn nhân viên phụ trách CSKH.
        let customer = await customerRepository.findByPhone(normalizedPhone, client);
        if (!customer) {
          customer = await customerRepository.createCustomer(
            {
              phone: normalizedPhone,
              fullName: String(payload.customer_name).trim(),
              defaultAddress: trimmedAddress,
              careOwnerUserId: payload.care_owner_user_id ?? authUser.id,
              primaryBranchId: branch.id,
            },
            client,
          );
        } else {
          const nextName = String(payload.customer_name).trim();
          const shouldUpdateName = nextName && nextName !== customer.full_name;
          const shouldUpdateAddr = trimmedAddress && trimmedAddress !== customer.default_address;
          if (shouldUpdateName || shouldUpdateAddr) {
            customer =
              (await customerRepository.updateCustomerProfile(
                customer.id,
                {
                  fullName: shouldUpdateName ? nextName : undefined,
                  defaultAddress: shouldUpdateAddr ? trimmedAddress : undefined,
                },
                client,
              )) ?? customer;
          }
        }

        // Chặn tạo trùng nhiều đơn đang chờ soạn trong cùng ngày tại một chi nhánh.
        const hasDuplicateToday = await orderRepository.hasSameDayWaitingPrepOrder(
          customer.id,
          branch.id,
          client,
        );
        if (hasDuplicateToday) {
          throw new AppError("BIZ-011");
        }

        const { productsById, combosById } = await loadAndVerifyProductsAndCombos({
          items: payload.items,
          productRepository,
          client,
        });

        assertLoyaltyMinimumCupsIfForced({
          items: payload.items,
          productsById,
          combosById,
          forceLoyaltyRedeem: Boolean(payload.force_loyalty_redeem),
        });

        // Freeship đơn đầu: chỉ xét khi khách đặt giao tận nơi và CHƯA từng có đơn
        // giao tận nơi nào hoàn tất (`COMPLETED` + `INTERNAL_BIKE`) trên toàn hệ thống.
        const hasCompletedDelivery =
          deliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE
            ? await orderRepository.hasCompletedDeliveryOrder(customer.id, client)
            : true;
        const isFirstOrderFreeship =
          deliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE &&
          !hasCompletedDelivery &&
          !customer.has_prior_delivery_history;

        // Thẻ tích điểm 4/5: không cho phép 2 đơn mở cùng giữ phần thưởng 2 hũ tặng.
        const hasOpenLoyalty = await orderRepository.hasOpenLoyaltyOrder(customer.id, null, client);

        const calculated = calculateOrderItemsAndTotals({
          items: payload.items,
          productsById,
          combosById,
          deliveryMethod,
          isFirstOrderFreeship,
          customerLoyaltyStampCount: customer.loyalty_stamp_count,
          hasOpenLoyaltyOrder: hasOpenLoyalty,
          forceLoyaltyRedeem: Boolean(payload.force_loyalty_redeem),
        });

        const status = await checkStockOrDecideStatus({
          branchId: branch.id,
          calculatedItems: calculated.items,
          allowWaitNextBatch: Boolean(payload.allow_wait_next_batch),
          client,
        });

        const orderCode = await orderRepository.generateOrderCode(branch.code, new Date(), client);
        const order = await orderRepository.insertOrder(
          {
            orderCode,
            branchId: branch.id,
            customerId: customer.id,
            createdByUserId: authUser.id,
            customerNameSnapshot: String(payload.customer_name).trim(),
            customerPhoneSnapshot: normalizedPhone,
            deliveryAddressSnapshot: trimmedAddress,
            deliveryScheduledAt: scheduledAt.toISOString(),
            deliveryMethod,
            status,
            paymentStatus: "UNPAID",
            isFirstOrderFreeship,
            isFreeshipOverridden: false,
            shippingFeeCustomerVnd: calculated.totals.shipping_fee_customer_vnd,
            shippingFeeShopVnd: calculated.totals.shipping_fee_shop_vnd,
            subtotalVnd: calculated.totals.subtotal_vnd,
            totalPayableVnd: calculated.totals.total_payable_vnd,
            note: payload.note ? String(payload.note).trim() : null,
          },
          client,
        );

        const insertedItems = await orderRepository.insertOrderItems(
          order.id,
          calculated.items,
          client,
        );

        await orderRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: null,
            toStatus: status,
            reason: status === "WAITING_NEXT_BATCH" ? "Khách hẹn giao ngày sau" : "Tạo đơn mới",
          },
          client,
        );

        return {
          ...order,
          branch_code: branch.code,
          items: insertedItems,
          totals: {
            ...calculated.totals,
            total_amount_vnd: calculated.totals.total_payable_vnd,
          },
          loyalty: calculated.loyalty,
        };
      });
    },

    /**
     * Bán tại quầy nhanh (POS, SCR-10):
     * Chỉ ADMIN hoặc tài khoản kiêm đồng thời SALE_CSKH + BRANCH_OPS tại cùng chi nhánh.
     * Chạy trọn 1 transaction: tạo đơn SELF_PICKUP → trừ kho FEFO (hết hạn trước xuất trước)
     * → chốt COMPLETED/PAID → ghi nhận thu tiền & sổ tích điểm (nếu không phải khách vãng lai).
     */
    async createCounterSale({ authUser, payload }) {
      assertAllRolesOnBranch(authUser, [ROLES.SALE_CSKH, ROLES.BRANCH_OPS], payload.branch_id);

      if (!Number.isInteger(Number(payload.amount_paid_vnd)) || Number(payload.amount_paid_vnd) <= 0) {
        throw new AppError("VAL-003", [{ field: "amount_paid_vnd", issue: "TOO_SMALL" }]);
      }

      const isWalkIn = Boolean(payload.is_walk_in);
      let normalizedPhone = null;
      let customerNameSnapshot = payload.customer_name ? String(payload.customer_name).trim() : "";

      if (!isWalkIn) {
        normalizedPhone = normalizePhone(payload.customer_phone);
        if (!isValidVnPhone(normalizedPhone)) {
          throw new AppError("VAL-002", [{ field: "customer_phone", issue: "INVALID_FORMAT" }]);
        }
        if (!customerNameSnapshot) {
          throw new AppError("VAL-001", [{ field: "customer_name", issue: "REQUIRED" }]);
        }
      } else if (!customerNameSnapshot) {
        customerNameSnapshot = "Khách vãng lai";
      }

      return orderRepository.withTransaction(async (client) => {
        const branch = await orderRepository.findBranchById(payload.branch_id, client);
        if (!branch) {
          throw new AppError("APP-002");
        }
        if (branch.status !== "ACTIVE") {
          throw new AppError("BIZ-003");
        }

        let customer = null;
        if (!isWalkIn) {
          const existing = await customerRepository.findByPhone(normalizedPhone, client);
          if (existing) {
            customer = await customerRepository.findByIdForUpdate(existing.id, client);
          } else {
            customer = await customerRepository.createCustomer(
              {
                phone: normalizedPhone,
                fullName: customerNameSnapshot,
                defaultAddress: null,
                careOwnerUserId: authUser.id,
                primaryBranchId: branch.id,
              },
              client,
            );
          }
        }

        const { productsById, combosById } = await loadAndVerifyProductsAndCombos({
          items: payload.items,
          productRepository,
          client,
        });

        assertLoyaltyMinimumCupsIfForced({
          items: payload.items,
          productsById,
          combosById,
          forceLoyaltyRedeem: Boolean(payload.force_loyalty_redeem),
        });

        const hasOpenLoyalty = customer
          ? await orderRepository.hasOpenLoyaltyOrder(customer.id, null, client)
          : false;

        const calculated = calculateOrderItemsAndTotals({
          items: payload.items,
          productsById,
          combosById,
          deliveryMethod: DELIVERY_METHODS.SELF_PICKUP,
          isFirstOrderFreeship: false,
          customerLoyaltyStampCount: customer?.loyalty_stamp_count ?? 0,
          hasOpenLoyaltyOrder: hasOpenLoyalty,
          forceLoyaltyRedeem: Boolean(payload.force_loyalty_redeem),
        });

        const now = new Date();
        const orderCode = await orderRepository.generateOrderCode(branch.code, now, client);
        const order = await orderRepository.insertOrder(
          {
            orderCode,
            branchId: branch.id,
            customerId: customer?.id ?? null,
            createdByUserId: authUser.id,
            assignedPickerUserId: authUser.id,
            customerNameSnapshot,
            customerPhoneSnapshot: isWalkIn ? null : normalizedPhone,
            deliveryAddressSnapshot: null,
            deliveryScheduledAt: now.toISOString(),
            deliveryMethod: DELIVERY_METHODS.SELF_PICKUP,
            status: "COMPLETED",
            paymentStatus: "PAID",
            isFirstOrderFreeship: false,
            isFreeshipOverridden: false,
            shippingFeeCustomerVnd: 0,
            shippingFeeShopVnd: 0,
            subtotalVnd: calculated.totals.subtotal_vnd,
            totalPayableVnd: calculated.totals.total_payable_vnd,
            note: payload.note ? String(payload.note).trim() : null,
          },
          client,
        );

        const insertedItems = await orderRepository.insertOrderItems(
          order.id,
          calculated.items,
          client,
        );

        // --- Trừ kho FEFO thực tế (hết hạn sớm xuất trước, gồm cả hũ tặng) ---
        // Dùng FOR UPDATE trên `production_batches` để nhiều quầy/soạn hàng đồng thời không đụng lô.
        const allocations = [];
        for (const item of insertedItems) {
          let remain =
            Number(item.paid_quantity) +
            Number(item.bonus_quantity || 0) +
            Number(item.loyalty_bonus_quantity || 0);

          const batches = await orderRepository.lockFefoBatchesForUpdate(
            branch.id,
            item.product_id,
            client,
          );

          for (const batch of batches) {
            if (remain <= 0) break;
            const take = Math.min(remain, Number(batch.remaining_quantity));
            if (take <= 0) continue;

            const deducted = await orderRepository.deductBatchQuantity(batch.id, take, client);
            if (!deducted) {
              throw new AppError("BIZ-005");
            }

            const allocation = await orderRepository.insertBatchAllocation(
              {
                orderItemId: item.id,
                productionBatchId: batch.id,
                allocatedByUserId: authUser.id,
                allocationType: "OUTBOUND",
                quantity: take,
                unitActualCostVnd: batch.unit_actual_cost_vnd,
              },
              client,
            );
            allocations.push(allocation);
            remain -= take;
          }

          if (remain > 0) {
            // Thiếu tồn kho khả dụng: ném lỗi để ROLLBACK toàn bộ đơn vừa chèn.
            throw new AppError("BIZ-004");
          }
        }

        await orderRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: null,
            toStatus: "COMPLETED",
            reason: "Bán tại quầy (POS)",
          },
          client,
        );

        const payment = await orderRepository.insertOrderPayment(
          {
            orderId: order.id,
            collectedByUserId: authUser.id,
            paymentMethod: payload.payment_method,
            amountPaidVnd: Number(payload.amount_paid_vnd),
            note: payload.note ? String(payload.note).trim() : null,
          },
          client,
        );

        if (
          cashbookRepository?.insertCashbookEntry &&
          Number(payment.amount_paid_vnd) > 0
        ) {
          await cashbookRepository.insertCashbookEntry(
            {
              branchId: branch.id,
              createdByUserId: authUser.id,
              direction: "IN",
              paymentChannel: payment.payment_method,
              sourceType: "ORDER_PAYMENT",
              sourceId: payment.id,
              amountVnd: Number(payment.amount_paid_vnd),
              note: `Thu tiền tại quầy ${order.order_code}`,
            },
            client,
          );
        }

        let newStampCount = 0;
        if (customer) {
          await orderRepository.insertLoyaltyLedger(
            {
              customerId: customer.id,
              orderId: order.id,
              branchId: branch.id,
              createdByUserId: authUser.id,
              eventType: "EARN",
              deltaStamps: 1,
              note: `Tích tem đơn tại quầy ${order.order_code}`,
            },
            client,
          );

          if (calculated.loyalty.redeemed) {
            await orderRepository.insertLoyaltyLedger(
              {
                customerId: customer.id,
                orderId: order.id,
                branchId: branch.id,
                createdByUserId: authUser.id,
                eventType: "REDEEM",
                deltaStamps: -5,
                note: `Đổi 2 hũ tặng đơn tại quầy ${order.order_code}`,
              },
              client,
            );
          }

          newStampCount = nextStampCountAfterPayment({
            currentStampCount: customer.loyalty_stamp_count,
            redeemed: calculated.loyalty.redeemed,
          });
          await customerRepository.updateLoyaltyStampCount(customer.id, newStampCount, client);

          if (careReminderService?.syncReminderForCompletedOrder) {
            await careReminderService.syncReminderForCompletedOrder({
              order,
              completedAt: payment.paid_at,
              client,
            });
          }
        }

        if (auditLogRepository?.recordAuditLog) {
          await auditLogRepository.recordAuditLog(
            {
              actorUserId: authUser.id,
              branchId: branch.id,
              actionType: AUDIT_ACTIONS.INVENTORY_ALLOCATED,
              entityType: "orders",
              entityId: order.id,
              afterValue: {
                order_code: order.order_code,
                allocations: allocations.map((a) => ({
                  batch_id: a.production_batch_id,
                  quantity: a.quantity,
                })),
              },
              reason: "Xuất kho bán tại quầy (POS)",
            },
            client,
          );
        }

        return {
          ...order,
          branch_code: branch.code,
          items: insertedItems,
          payment,
          totals: {
            ...calculated.totals,
            total_amount_vnd: calculated.totals.total_payable_vnd,
          },
          loyalty: {
            stamp_count: newStampCount,
            redeemed: calculated.loyalty.redeemed,
          },
        };
      });
    },

    /**
     * Nhập tay đơn hàng lịch sử (UC-37, SCR-17) — chỉ `ADMIN`.
     * Chạy trọn 1 transaction tuần tự: tạo khách nếu mới → tạo đơn COMPLETED/PAID
     * (`is_historical = true`, `historical_cogs_vnd`, `order_payments.paid_at` theo ngày quá khứ)
     * → ghi tích điểm có kiểm soát `OPENING_BALANCE` (BIZ-020) → tùy chọn nhắc chăm sóc (chỉ nếu chưa quá hạn).
     * Không trừ kho FEFO/`batch_allocations`, không ghi `cashbook_entries`/`cod_remittances`.
     */
    async createHistoricalOrder({ authUser, input = {} }) {
      if (!hasAnyRole(authUser, [ROLES.ADMIN])) {
        await logServiceAuthDenied({
          authUser,
          branchId: input?.branch_id ?? null,
          entityId: null,
          reason: "Nhập đơn hàng lịch sử (yêu cầu quyền ADMIN)",
        });
        throw new AppError("AUTH-002");
      }

      const validated = validateHistoricalOrderInput(input, new Date());
      return orderRepository.withTransaction(async (client) => {
        const draft = await prepareHistoricalDraft({ authUser, input, validated, client });
        return persistHistoricalOrder({ authUser, input, validated, draft, client });
      });
    },

    /** Sửa đơn khi chưa khóa (`WAITING_PREP` / `WAITING_NEXT_BATCH` / `PREPARING` / `READY_FOR_DELIVERY` / `DELIVERY_FAILED`). */
    async updateOrder({ authUser, orderId, payload }) {
      return orderRepository.withTransaction(async (client) => {
        const existing = await orderRepository.findOrderByIdForUpdate(orderId, client);
        if (!existing) {
          throw new AppError("APP-002");
        }

        await guardWithAudit(
          () => assertBranchAccess(authUser, ORDER_WRITE_ROLES, existing.branch_id),
          {
            authUser,
            branchId: existing.branch_id,
            entityId: existing.id,
            reason: "Sửa đơn ngoài phạm vi chi nhánh",
          },
        );

        if (!canEditOrder(existing)) {
          throw new AppError("BIZ-007");
        }

        let nextScheduledAt = existing.delivery_scheduled_at;
        if (payload.delivery_scheduled_at !== undefined) {
          const parsed = new Date(payload.delivery_scheduled_at);
          if (Number.isNaN(parsed.getTime()) || parsed.getTime() < Date.now() - SCHEDULE_PAST_GRACE_MS) {
            throw new AppError("VAL-004", [{ field: "delivery_scheduled_at", issue: "PAST_DATE" }]);
          }
          nextScheduledAt = parsed.toISOString();
        }

        const nextDeliveryMethod = payload.delivery_method ?? existing.delivery_method;
        const nextAddress =
          payload.delivery_address !== undefined
            ? payload.delivery_address
              ? String(payload.delivery_address).trim()
              : null
            : existing.delivery_address_snapshot;

        if (nextDeliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE && !nextAddress) {
          throw new AppError("VAL-001", [{ field: "delivery_address", issue: "REQUIRED" }]);
        }

        const patch = {
          customerNameSnapshot:
            payload.customer_name !== undefined ? String(payload.customer_name).trim() : undefined,
          deliveryAddressSnapshot:
            payload.delivery_address !== undefined ? nextAddress : undefined,
          deliveryScheduledAt:
            payload.delivery_scheduled_at !== undefined ? nextScheduledAt : undefined,
          deliveryMethod: payload.delivery_method !== undefined ? nextDeliveryMethod : undefined,
          note: payload.note !== undefined ? (payload.note ? String(payload.note).trim() : null) : undefined,
        };

        let itemsResult = null;
        let totalsResult = null;
        let loyaltyResult = null;

        // Xét lại phí ship nếu phương thức nhận đổi giữa INTERNAL_BIKE và SELF_PICKUP.
        const isFirstOrderFreeship =
          nextDeliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE
            ? Boolean(existing.is_first_order_freeship)
            : false;

        if (Array.isArray(payload.items)) {
          const { productsById, combosById } = await loadAndVerifyProductsAndCombos({
            items: payload.items,
            productRepository,
            client,
          });

          const customer = existing.customer_id
            ? await customerRepository.findByIdForUpdate(existing.customer_id, client)
            : null;
          const hasOpenLoyalty = existing.customer_id
            ? await orderRepository.hasOpenLoyaltyOrder(existing.customer_id, existing.id, client)
            : false;

          assertLoyaltyMinimumCupsIfForced({
            items: payload.items,
            productsById,
            combosById,
            forceLoyaltyRedeem: Boolean(payload.force_loyalty_redeem),
          });

          const calculated = calculateOrderItemsAndTotals({
            items: payload.items,
            productsById,
            combosById,
            deliveryMethod: nextDeliveryMethod,
            isFirstOrderFreeship,
            customerLoyaltyStampCount: customer?.loyalty_stamp_count ?? 0,
            hasOpenLoyaltyOrder: hasOpenLoyalty,
            forceLoyaltyRedeem: Boolean(payload.force_loyalty_redeem),
          });

          const nextStatus = await checkStockOrDecideStatus({
            branchId: existing.branch_id,
            calculatedItems: calculated.items,
            allowWaitNextBatch: Boolean(payload.allow_wait_next_batch),
            client,
          });

          await orderRepository.softDeleteOrderItems(existing.id, client);
          itemsResult = await orderRepository.insertOrderItems(existing.id, calculated.items, client);

          patch.isFirstOrderFreeship = isFirstOrderFreeship;
          patch.subtotalVnd = calculated.totals.subtotal_vnd;
          patch.shippingFeeCustomerVnd = calculated.totals.shipping_fee_customer_vnd;
          patch.shippingFeeShopVnd = calculated.totals.shipping_fee_shop_vnd;
          patch.totalPayableVnd = calculated.totals.total_payable_vnd;
          if (existing.status === "WAITING_PREP" || existing.status === "WAITING_NEXT_BATCH") {
            patch.status = nextStatus;
          }

          totalsResult = {
            ...calculated.totals,
            total_amount_vnd: calculated.totals.total_payable_vnd,
          };
          loyaltyResult = calculated.loyalty;
        } else if (payload.delivery_method !== undefined) {
          // Không đổi hàng nhưng đổi cách nhận hàng → tính lại phí ship.
          const shippingFeeCustomerVnd =
            nextDeliveryMethod === DELIVERY_METHODS.SELF_PICKUP || isFirstOrderFreeship
              ? 0
              : DEFAULT_SHIPPING_FEE_VND;
          const shippingFeeShopVnd =
            nextDeliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE && shippingFeeCustomerVnd === 0
              ? DEFAULT_SHIPPING_FEE_VND
              : 0;
          patch.isFirstOrderFreeship = isFirstOrderFreeship;
          patch.shippingFeeCustomerVnd = shippingFeeCustomerVnd;
          patch.shippingFeeShopVnd = shippingFeeShopVnd;
          patch.totalPayableVnd = Number(existing.subtotal_vnd) + shippingFeeCustomerVnd;
        }

        const updated = (await orderRepository.updateOrderRow(existing.id, patch, client)) ?? existing;
        return {
          ...updated,
          branch_code: existing.branch_code,
          ...(itemsResult ? { items: itemsResult } : {}),
          ...(totalsResult ? { totals: totalsResult } : {}),
          ...(loyaltyResult ? { loyalty: loyaltyResult } : {}),
        };
      });
    },

    /** Ghi đè miễn phí ship (chỉ ADMIN, bắt buộc nhập lý do BIZ-010, ghi audit_logs). */
    async overrideFreeship({ authUser, orderId, reason }) {
      assertBranchAccess(authUser, [ROLES.ADMIN], null);

      const trimmedReason = String(reason ?? "").trim();
      if (!trimmedReason) {
        throw new AppError("BIZ-010", [{ field: "reason", issue: "REQUIRED" }]);
      }

      return orderRepository.withTransaction(async (client) => {
        const order = await orderRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) {
          throw new AppError("APP-002");
        }
        if (!canEditOrder(order)) {
          throw new AppError("BIZ-007");
        }

        const shippingFeeShopVnd =
          order.delivery_method === DELIVERY_METHODS.INTERNAL_BIKE ? DEFAULT_SHIPPING_FEE_VND : 0;

        const updated = await orderRepository.updateOrderRow(
          order.id,
          {
            isFirstOrderFreeship: true,
            isFreeshipOverridden: true,
            freeshipOverrideReason: trimmedReason,
            shippingFeeCustomerVnd: 0,
            shippingFeeShopVnd,
            totalPayableVnd: Number(order.subtotal_vnd),
          },
          client,
        );

        if (auditLogRepository?.recordAuditLog) {
          await auditLogRepository.recordAuditLog(
            {
              actorUserId: authUser.id,
              branchId: order.branch_id,
              actionType: AUDIT_ACTIONS.FREESHIP_OVERRIDDEN,
              entityType: "orders",
              entityId: order.id,
              beforeValue: {
                shipping_fee_customer_vnd: order.shipping_fee_customer_vnd,
                total_payable_vnd: order.total_payable_vnd,
              },
              afterValue: {
                shipping_fee_customer_vnd: 0,
                total_payable_vnd: updated.total_payable_vnd,
              },
              reason: trimmedReason,
            },
            client,
          );
        }

        return {
          id: updated.id,
          shipping_fee_customer_vnd: updated.shipping_fee_customer_vnd,
          total_payable_vnd: updated.total_payable_vnd,
          is_freeship_overridden: updated.is_freeship_overridden,
        };
      });
    },

    /**
     * Hủy đơn (tách 2 nhánh quyền theo `payment_status`):
     *  - Nhánh 1 (`UNPAID`): ADMIN hoặc SALE_CSKH cùng chi nhánh; hoàn kho FEFO nếu đã xuất tủ.
     *  - Nhánh 2 (`PAID`): CHỈ ADMIN mới được hủy; bắt buộc nhập lý do (`BIZ-010`);
     *    hoàn kho FEFO (nếu có), hoàn bút toán thẻ tích điểm, và ghi `audit_logs ORDER_PAID_CANCELLED`.
     */
    async cancelOrder({ authUser, orderId, reason }) {
      return orderRepository.withTransaction(async (client) => {
        const order = await orderRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) {
          throw new AppError("APP-002");
        }

        const isPaid = order.payment_status === "PAID";
        const trimmedReason = reason ? String(reason).trim() : null;

        if (isPaid) {
          if (!hasAnyRole(authUser, [ROLES.ADMIN])) {
            // Ghi nhận AUTH_DENIED ngoài transaction đang chuẩn bị ROLLBACK để không bị mất dấu.
            if (auditLogRepository?.recordAuditLog) {
              await auditLogRepository.recordAuditLog(
                {
                  actorUserId: authUser.id,
                  branchId: order.branch_id,
                  actionType: AUDIT_ACTIONS.AUTH_DENIED,
                  entityType: "orders",
                  entityId: order.id,
                  reason: "Từ chối hủy đơn đã thu tiền (yêu cầu quyền ADMIN)",
                },
                null,
              );
            }
            throw new AppError("AUTH-002");
          }
          if (!trimmedReason) {
            throw new AppError("BIZ-010", [{ field: "reason", issue: "REQUIRED" }]);
          }
        } else {
          await guardWithAudit(
            () => assertBranchAccess(authUser, ORDER_WRITE_ROLES, order.branch_id),
            {
              authUser,
              branchId: order.branch_id,
              entityId: order.id,
              reason: "Hủy đơn ngoài phạm vi chi nhánh",
            },
          );
        }

        if (order.status === "CANCELLED" || order.status === "DELIVERING") {
          throw new AppError("BIZ-007");
        }

        // Hoàn kho FEFO đúng từng lô đã xuất (chỉ đơn thường; đơn lịch sử không trừ kho nên không hoàn).
        const outbounds = order.is_historical
          ? []
          : await orderRepository.listOutboundAllocationsByOrderId(order.id, client);
        let restockedQuantity = 0;
        if (!order.is_historical && outbounds.length > 0) {
          for (const alloc of outbounds) {
            await orderRepository.restockBatchQuantity(
              alloc.production_batch_id,
              alloc.quantity,
              client,
            );
            await orderRepository.insertBatchAllocation(
              {
                orderItemId: alloc.order_item_id,
                productionBatchId: alloc.production_batch_id,
                allocatedByUserId: authUser.id,
                allocationType: "RETURN_RESTOCK",
                quantity: alloc.quantity,
                unitActualCostVnd: alloc.unit_actual_cost_vnd,
              },
              client,
            );
            restockedQuantity += Number(alloc.quantity);
          }

          if (auditLogRepository?.recordAuditLog) {
            await auditLogRepository.recordAuditLog(
              {
                actorUserId: authUser.id,
                branchId: order.branch_id,
                actionType: AUDIT_ACTIONS.INVENTORY_RETURNED,
                entityType: "orders",
                entityId: order.id,
                afterValue: { restocked_quantity: restockedQuantity },
                reason: trimmedReason || "Hoàn kho khi hủy đơn",
              },
              client,
            );
          }
        }

        // Hoàn tem tích điểm khi hủy đơn đã thu tiền.
        let loyaltyReverted = false;
        if (isPaid && order.customer_id != null) {
          const ledgers = await orderRepository.listLoyaltyLedgersByOrderId(order.id, client);
          const customer = await customerRepository.findByIdForUpdate(order.customer_id, client);
          if (customer && ledgers.length > 0) {
            let delta = 0;
            const hasEarn = ledgers.some((l) => l.event_type === "EARN");
            const hasRedeem = ledgers.some((l) => l.event_type === "REDEEM");

            if (hasRedeem) {
              await orderRepository.insertLoyaltyLedger(
                {
                  customerId: customer.id,
                  orderId: order.id,
                  branchId: order.branch_id,
                  createdByUserId: authUser.id,
                  eventType: "REDEEM_REVERT",
                  deltaStamps: 5,
                  note: `Hoàn đổi thưởng do hủy đơn ${order.order_code}`,
                },
                client,
              );
              delta += 5;
            }
            if (hasEarn) {
              await orderRepository.insertLoyaltyLedger(
                {
                  customerId: customer.id,
                  orderId: order.id,
                  branchId: order.branch_id,
                  createdByUserId: authUser.id,
                  eventType: "EARN_REVERT",
                  deltaStamps: -1,
                  note: `Trừ lại tem tích điểm do hủy đơn ${order.order_code}`,
                },
                client,
              );
              delta -= 1;
            }

            if (delta !== 0) {
              const rawNext = Number(customer.loyalty_stamp_count) + delta;
              const clamped = Math.max(0, Math.min(LOYALTY_MAX_STAMPS, rawNext));
              const wasClamped = clamped !== rawNext;
              await customerRepository.updateLoyaltyStampCount(customer.id, clamped, client);
              loyaltyReverted = true;

              if (auditLogRepository?.recordAuditLog) {
                await auditLogRepository.recordAuditLog(
                  {
                    actorUserId: authUser.id,
                    branchId: order.branch_id,
                    actionType: wasClamped
                      ? AUDIT_ACTIONS.LOYALTY_REVERT_CLAMPED
                      : AUDIT_ACTIONS.LOYALTY_REVERTED,
                    entityType: "customers",
                    entityId: customer.id,
                    beforeValue: { stamp_count: customer.loyalty_stamp_count },
                    afterValue: { stamp_count: clamped, raw_next: rawNext },
                    reason: trimmedReason || "Hoàn tem do hủy đơn PAID",
                  },
                  client,
                );
              }
            }
          }
        }

        const updated = await orderRepository.updateOrderRow(
          order.id,
          {
            status: "CANCELLED",
            cancelReason: trimmedReason,
          },
          client,
        );

        await orderRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: order.status,
            toStatus: "CANCELLED",
            reason: trimmedReason || "Hủy đơn hàng",
          },
          client,
        );

        if (isPaid && !order.is_historical && cashbookRepository?.insertCashbookEntry) {
          const originalPayment = await orderRepository.findActivePaymentByOrderId?.(
            order.id,
            client,
          );
          if (originalPayment && Number(originalPayment.amount_paid_vnd) > 0) {
            await cashbookRepository.insertCashbookEntry(
              {
                branchId: order.branch_id,
                createdByUserId: authUser.id,
                direction: "OUT",
                paymentChannel: originalPayment.payment_method,
                sourceType: "ORDER_PAYMENT_REVERSAL",
                sourceId: originalPayment.id,
                amountVnd: Number(originalPayment.amount_paid_vnd),
                note: `Hoàn tiền hủy đơn ${order.order_code}: ${trimmedReason}`,
              },
              client,
            );
          }
        }

        if (isPaid && auditLogRepository?.recordAuditLog) {
          await auditLogRepository.recordAuditLog(
            {
              actorUserId: authUser.id,
              branchId: order.branch_id,
              actionType: AUDIT_ACTIONS.ORDER_PAID_CANCELLED,
              entityType: "orders",
              entityId: order.id,
              beforeValue: { status: order.status, payment_status: order.payment_status },
              afterValue: { status: "CANCELLED", restocked_quantity: restockedQuantity },
              reason: trimmedReason,
            },
            client,
          );
        }

        return {
          id: updated.id,
          status: updated.status,
          payment_status: updated.payment_status,
          restocked_quantity: restockedQuantity,
          loyalty_reverted: loyaltyReverted,
        };
      });
    },
  };
}

export default createOrderService;
