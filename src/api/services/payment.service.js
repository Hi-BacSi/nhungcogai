/**
 * services/payment.service.js — Nghiệp vụ UC-16 (Thu tiền đơn hàng & chốt Thẻ tích điểm).
 *
 * Ranh giới:
 *  - Chỉ ném `AppError(code, details)` để `loi.js` dịch sang HTTP.
 *  - Chạy trọn trong 1 transaction: khóa `orders` + `customers` `FOR UPDATE`,
 *    ghi `order_payments`, chốt `PAID`/`COMPLETED`, ghi `order_status_histories`,
 *    ghi `customer_loyalty_ledgers` & cập nhật `customers.loyalty_stamp_count`.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import {
  DELIVERY_METHODS,
  LOYALTY_MIN_PAID_CUPS,
  LOYALTY_REDEEM_STAMP_THRESHOLD,
  nextStampCountAfterPayment,
} from "../lib/order-pricing.js";
import { hasAnyRole, resolveAllowedBranchIds } from "../lib/scope.js";

/**
 * Hàm thuần tính kết quả chốt Thẻ tích điểm khi thu tiền đơn hàng (không I/O).
 *
 * Luật (docs/usecase/use-case.md UC-16 + 4 điểm Mục 4 kế hoạch):
 *  - Khách vãng lai (`customerId == null`): không ghi sổ cái.
 *  - Tổng `paid_quantity` của sản phẩm `is_loyalty_eligible = true` >= 5 → tối đa 1 lần `EARN (+1)`/đơn.
 *  - Đơn thứ 5 (`orderHasLoyaltyBonus`):
 *    - Khách đang đúng `4/5`: ghi cặp `EARN (+1)` + `REDEEM (-5)`, thẻ về `0`.
 *    - Khách không còn `4/5` (`E8`): bỏ `REDEEM`, chỉ ghi `EARN (+1)` nếu vẫn >= 5 hũ, kèm cảnh báo E8.
 *  - Dưới 5 hũ trả tiền (`E7`): không ghi `EARN`; nếu đơn có hộp tặng tích điểm → cảnh báo `E8`.
 *
 * @param {{
 *   customerId: number | string | null | undefined,
 *   currentStamps: number,
 *   items: Array<{ paid_quantity: number, bonus_quantity?: number, loyalty_bonus_quantity?: number, is_loyalty_eligible?: boolean }>,
 *   orderCode: string,
 * }} params
 */
function buildRedeemPair(orderCode) {
  return [
    { eventType: "EARN", deltaStamps: 1, note: `Tích 1 tem đơn ${orderCode}` },
    { eventType: "REDEEM", deltaStamps: -5, note: `Đổi thưởng 2 hũ đơn thứ 5 ${orderCode}` },
  ];
}

function assertAmountPaid(amountPaidVnd) {
  if (!Number.isInteger(amountPaidVnd) || amountPaidVnd < 0) {
    throw new AppError("VAL-003", [{ field: "amount_paid_vnd", issue: "TOO_SMALL" }]);
  }
}

export function planLoyaltySettlement({ customerId, currentStamps, items, orderCode }) {
  if (customerId == null) {
    return {
      eligiblePaidQty: 0,
      orderHasLoyaltyBonus: false,
      ledgers: [],
      nextStampCount: 0,
      redeemed: false,
      e8Warning: null,
    };
  }

  const eligiblePaidQty = (items ?? [])
    .filter((item) => Boolean(item.is_loyalty_eligible))
    .reduce((sum, item) => sum + Number(item.paid_quantity || 0), 0);
  const orderHasLoyaltyBonus = (items ?? []).some(
    (item) => Number(item.loyalty_bonus_quantity || 0) > 0,
  );
  const stamps = Number(currentStamps) || 0;

  if (eligiblePaidQty < LOYALTY_MIN_PAID_CUPS) {
    const e8Warning = orderHasLoyaltyBonus
      ? `Cảnh báo E8: đơn ${orderCode} có hộp tặng tích điểm nhưng dưới 5 hũ trả tiền — không đổi thưởng.`
      : null;
    return {
      eligiblePaidQty,
      orderHasLoyaltyBonus,
      ledgers: [],
      nextStampCount: stamps,
      redeemed: false,
      e8Warning,
    };
  }

  if (orderHasLoyaltyBonus && stamps === LOYALTY_REDEEM_STAMP_THRESHOLD) {
    return {
      eligiblePaidQty,
      orderHasLoyaltyBonus,
      ledgers: buildRedeemPair(orderCode),
      nextStampCount: 0,
      redeemed: true,
      e8Warning: null,
    };
  }

  const nextStampCount = nextStampCountAfterPayment({
    currentStampCount: stamps,
    redeemed: false,
  });
  const ledgers = orderHasLoyaltyBonus
    ? [
        {
          eventType: "EARN",
          deltaStamps: 1,
          note: `Tích 1 tem đơn ${orderCode} (bỏ đổi thưởng do thẻ rời mốc 4/5)`,
        },
      ]
    : [{ eventType: "EARN", deltaStamps: 1, note: `Tích 1 tem đơn ${orderCode}` }];
  const e8Warning = orderHasLoyaltyBonus
    ? `Cảnh báo E8: đơn ${orderCode} gắn hộp tặng tích điểm nhưng thẻ khách đang ${stamps}/5 — chỉ cộng EARN (+1), không ghi REDEEM.`
    : null;

  return {
    eligiblePaidQty,
    orderHasLoyaltyBonus,
    ledgers,
    nextStampCount,
    redeemed: false,
    e8Warning,
  };
}

/** Kiểm tra chức vụ + chi nhánh có nằm trong phạm vi cho phép hay không. */
function branchScopeAllows(authUser, roleCode, branchId) {
  const scope = resolveAllowedBranchIds(authUser, [roleCode]);
  if (!scope.hasAccess) return false;
  return scope.isGlobal || scope.branchIds.includes(String(branchId));
}

/**
 * Kiểm quyền 2 trục (hỗ trợ multi-role OR) cho `POST /api/orders/:id/payments`:
 *  - `ADMIN`: toàn quyền.
 *  - `BRANCH_OPS` đúng chi nhánh: chỉ đơn `SELF_PICKUP`.
 *  - `SHIPPER` chính chủ đúng chi nhánh: đơn được phân công cho mình.
 */
export function assertPaymentAccess(authUser, order) {
  if (hasAnyRole(authUser, [ROLES.ADMIN])) return;

  if (
    order.delivery_method === DELIVERY_METHODS.SELF_PICKUP &&
    branchScopeAllows(authUser, ROLES.BRANCH_OPS, order.branch_id)
  ) {
    return;
  }

  if (
    order.assigned_shipper_user_id != null &&
    String(order.assigned_shipper_user_id) === String(authUser.id) &&
    branchScopeAllows(authUser, ROLES.SHIPPER, order.branch_id)
  ) {
    return;
  }

  throw new AppError("AUTH-002");
}

/** Kiểm trạng thái đơn hợp lệ để thu tiền (sau khi đã kiểm `PAID` → `BIZ-008`). */
function assertCollectableOrderStatus(order) {
  const expectedStatus =
    order.delivery_method === DELIVERY_METHODS.SELF_PICKUP
      ? "READY_FOR_DELIVERY"
      : "DELIVERING";

  if (order.status !== expectedStatus) {
    throw new AppError("BIZ-007", [{ field: "status", issue: "INVALID_STATUS" }]);
  }
}

/**
 * Tạo service thu tiền đơn hàng UC-16.
 * @param {{
 *   paymentRepository: object,
 *   customerRepository: object,
 *   auditLogRepository?: object | null,
 * }} deps
 */
export function createPaymentService({
  paymentRepository,
  customerRepository,
  auditLogRepository = null,
  cashbookRepository = null,
  careReminderService = null,
}) {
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

  /** Ghi audit cảnh báo E8 khi đơn thứ 5 mất điều kiện đổi thưởng ngay lúc chốt. */
  async function logE8Warning({ authUser, order, customer, plan, client }) {
    if (!auditLogRepository?.recordAuditLog || !plan.e8Warning) return;
    const actionType =
      plan.eligiblePaidQty >= LOYALTY_MIN_PAID_CUPS
        ? AUDIT_ACTIONS.LOYALTY_EARNED
        : AUDIT_ACTIONS.LOYALTY_E8_SKIPPED;
    await auditLogRepository.recordAuditLog(
      {
        actorUserId: authUser.id,
        branchId: order.branch_id,
        actionType,
        entityType: "customers",
        entityId: customer.id,
        beforeValue: { stamp_count: customer.loyalty_stamp_count },
        afterValue: {
          stamp_count: plan.nextStampCount,
          order_code: order.order_code,
          e8_redeem_skipped: true,
        },
        reason: plan.e8Warning,
      },
      client,
    );
  }

  /** Áp dụng sổ tích điểm và cập nhật số tem cho khách hàng trong transaction. */
  async function applyLoyaltyToCustomer({ authUser, order, customer, plan, client }) {
    if (plan.ledgers.length > 0) {
      const entries = plan.ledgers.map((ledger) => ({
        customerId: customer.id,
        orderId: order.id,
        branchId: order.branch_id,
        createdByUserId: authUser.id,
        eventType: ledger.eventType,
        deltaStamps: ledger.deltaStamps,
        note: ledger.note,
      }));
      await paymentRepository.insertLoyaltyLedgersMulti(entries, client);
      await customerRepository.updateLoyaltyStampCount(customer.id, plan.nextStampCount, client);
    }

    if (!auditLogRepository?.recordAuditLog) return;
    if (plan.e8Warning) {
      await logE8Warning({ authUser, order, customer, plan, client });
      return;
    }
    if (plan.redeemed) {
      await auditLogRepository.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: order.branch_id,
          actionType: AUDIT_ACTIONS.LOYALTY_REDEEMED,
          entityType: "customers",
          entityId: customer.id,
          beforeValue: { stamp_count: customer.loyalty_stamp_count },
          afterValue: { stamp_count: 0, order_code: order.order_code },
          reason: `Đổi thưởng 2 hũ đơn thứ 5 ${order.order_code}`,
        },
        client,
      );
      return;
    }
    if (plan.ledgers.length > 0) {
      await auditLogRepository.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: order.branch_id,
          actionType: AUDIT_ACTIONS.LOYALTY_EARNED,
          entityType: "customers",
          entityId: customer.id,
          beforeValue: { stamp_count: customer.loyalty_stamp_count },
          afterValue: { stamp_count: plan.nextStampCount, order_code: order.order_code },
          reason: `Tích 1 tem đơn ${order.order_code}`,
        },
        client,
      );
    }
  }

  /** Chốt Thẻ tích điểm cho đơn trong cùng transaction thu tiền. */
  async function settleOrderLoyalty({ authUser, order, client }) {
    // Khách vãng lai (không gắn customer_id): không tích/đổi tem.
    if (order.customer_id == null) {
      return { stamp_count: 0, redeemed: false };
    }
    const customer = await customerRepository.findByIdForUpdate(order.customer_id, client);
    // Dữ liệu khách không tìm thấy (ví dụ bị xóa mềm): bỏ qua chốt tích điểm an toàn.
    if (!customer) {
      return { stamp_count: 0, redeemed: false };
    }

    const items = await paymentRepository.findOrderItemsWithLoyaltyFlag(order.id, client);
    const plan = planLoyaltySettlement({
      customerId: customer.id,
      currentStamps: customer.loyalty_stamp_count,
      items,
      orderCode: order.order_code,
    });

    await applyLoyaltyToCustomer({ authUser, order, customer, plan, client });
    return { stamp_count: plan.nextStampCount, redeemed: plan.redeemed };
  }

  return {
    /**
     * Xác nhận thu tiền & hoàn tất đơn (`POST /api/orders/:id/payments`).
     * @param {{ authUser: object, orderId: number|string, payload: { payment_method: string, amount_paid_vnd: number, note?: string|null } }} params
     */
    async collectPayment({ authUser, orderId, payload }) {
      const amountPaidVnd = payload?.amount_paid_vnd;
      assertAmountPaid(amountPaidVnd);
      const trimmedNote = payload?.note != null ? String(payload.note).trim() : "";
      const note = trimmedNote || null;

      return paymentRepository.withTransaction(async (client) => {
        const order = await paymentRepository.findOrderByIdForUpdate(orderId, client);
        if (!order) throw new AppError("APP-002");

        await guardWithAudit(() => assertPaymentAccess(authUser, order), {
          authUser,
          branchId: order.branch_id,
          entityId: order.id,
          reason: "Thu tiền đơn ngoài phạm vi chức vụ hoặc chi nhánh",
        });

        const existingPayment = await paymentRepository.findActivePaymentByOrderId(
          order.id,
          client,
        );
        if (order.payment_status === "PAID" || existingPayment) {
          throw new AppError("BIZ-008");
        }

        assertCollectableOrderStatus(order);

        let payment;
        try {
          payment = await paymentRepository.insertOrderPayment(
            {
              orderId: order.id,
              collectedByUserId: authUser.id,
              paymentMethod: payload.payment_method,
              amountPaidVnd,
              note,
            },
            client,
          );
        } catch (err) {
          if (err?.code === "23505") throw new AppError("BIZ-008");
          throw err;
        }

        if (
          cashbookRepository?.insertCashbookEntry &&
          Number(payment.amount_paid_vnd) > 0
        ) {
          await cashbookRepository.insertCashbookEntry(
            {
              branchId: order.branch_id,
              createdByUserId: authUser.id,
              direction: "IN",
              paymentChannel: payment.payment_method,
              sourceType: "ORDER_PAYMENT",
              sourceId: payment.id,
              amountVnd: Number(payment.amount_paid_vnd),
              note: `Thu tiền đơn ${order.order_code}`,
            },
            client,
          );
        }

        const updatedOrder = await paymentRepository.updateOrderPaidCompleted(order.id, client);
        await paymentRepository.insertOrderStatusHistory(
          {
            orderId: order.id,
            changedByUserId: authUser.id,
            fromStatus: order.status,
            toStatus: "COMPLETED",
            reason: note || "Xác nhận thu tiền & Hoàn tất",
          },
          client,
        );

        const loyalty = await settleOrderLoyalty({ authUser, order, client });

        if (careReminderService?.syncReminderForCompletedOrder) {
          await careReminderService.syncReminderForCompletedOrder({
            order,
            completedAt: payment.paid_at,
            client,
          });
        }

        return {
          id: updatedOrder.id,
          payment_status: updatedOrder.payment_status,
          status: updatedOrder.status,
          payment: {
            id: payment.id,
            method: payment.payment_method,
            amount_paid_vnd: Number(payment.amount_paid_vnd),
            paid_at: payment.paid_at,
            note: payment.note ?? null,
          },
          loyalty,
        };
      });
    },
  };
}

export default createPaymentService;
