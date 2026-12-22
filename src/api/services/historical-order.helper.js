/**
 * services/historical-order.helper.js — Các hàm thuần hỗ trợ UC-37 (Nhập tay đơn hàng lịch sử).
 *
 * Không I/O, không gọi CSDL; chỉ kiểm tra & tính toán ngày/giá vốn/tích điểm.
 */

import { AppError } from "../loi.js";
import { formatLocalDateYmd, isValidCalendarYmd } from "../lib/date-vn.js";
import { DELIVERY_METHODS, LOYALTY_MIN_PAID_CUPS } from "../lib/order-pricing.js";
import { isValidVnPhone, normalizePhone } from "../lib/phone.js";

/**
 * Kiểm tra `paid_date` (YYYY-MM-DD) không nằm trong tương lai theo giờ Việt Nam (UTC+7),
 * trả về chuỗi ISO thời điểm thu tiền trọn ngày quá khứ (`12:00:00+07:00`).
 */
export function parseHistoricalPaidDate(paidDateYmd, now = new Date()) {
  const value = typeof paidDateYmd === "string" ? paidDateYmd.trim() : "";
  if (!isValidCalendarYmd(value)) {
    throw new AppError("VAL-004", [{ field: "paid_date", issue: "INVALID_DATE" }]);
  }
  const todayYmd = formatLocalDateYmd(now);
  if (value > todayYmd) {
    throw new AppError("VAL-004", [{ field: "paid_date", issue: "FUTURE_DATE" }]);
  }
  return `${value}T12:00:00+07:00`;
}

/** Tổng giá vốn tham chiếu mặc định cho đơn lịch sử (gồm cả hộp tặng combo & tích điểm). */
export function calculateReferenceCogsVnd(calculatedItems = []) {
  let total = 0;
  for (const item of calculatedItems) {
    const qty =
      Number(item.paid_quantity || 0) +
      Number(item.bonus_quantity || 0) +
      Number(item.loyalty_bonus_quantity || 0);
    total += qty * Number(item.unit_ref_cost_vnd || 0);
  }
  return Math.max(0, Math.round(total));
}

/** Tổng số hũ trả tiền thuộc sản phẩm đủ điều kiện tích điểm (>= 5 hũ để tích/đổi). */
export function sumLoyaltyEligiblePaidQuantity(calculatedItems = [], productsById) {
  let total = 0;
  for (const item of calculatedItems) {
    const product = productsById?.get(String(item.product_id));
    const eligible =
      product?.is_loyalty_eligible !== undefined
        ? Boolean(product.is_loyalty_eligible)
        : Boolean(item.is_loyalty_eligible);
    if (eligible) total += Number(item.paid_quantity || 0);
  }
  return total;
}

/** Chọn tổng giá vốn lịch sử: dùng số Admin nhập nếu có, ngược lại tính theo giá vốn tham chiếu. */
export function resolveHistoricalCogsVnd(rawCogsVnd, calculatedItems) {
  if (rawCogsVnd !== undefined && rawCogsVnd !== null) {
    return Number(rawCogsVnd);
  }
  return calculateReferenceCogsVnd(calculatedItems);
}

/** Dựng phản hồi chuẩn `POST /api/orders/historical` (docs/api.md Mục 2.16). */
export function buildHistoricalOrderResponse({
  order,
  branchCode,
  insertedItems,
  payment,
  calculated,
  historicalCogsVnd,
  customer,
  customerCreated,
  shouldEarnLoyalty,
  finalStampCount,
}) {
  return {
    ...order,
    is_historical: true,
    historical_cogs_vnd: historicalCogsVnd,
    branch_code: branchCode,
    items: insertedItems,
    payment,
    totals: {
      total_quantity: calculated.totals.total_quantity,
      bonus_quantity: calculated.totals.bonus_quantity,
      subtotal_vnd: calculated.totals.subtotal_vnd,
      total_amount_vnd: calculated.totals.total_payable_vnd,
    },
    customer: customer
      ? {
          id: customer.id,
          full_name: customer.full_name,
          phone: customer.phone,
          created: customerCreated,
        }
      : null,
    loyalty: {
      applied: shouldEarnLoyalty,
      stamp_count: finalStampCount,
      redeemed: shouldEarnLoyalty && calculated.loyalty.redeemed,
    },
  };
}

/**
 * Validate đầu vào đơn lịch sử (ngày quá khứ, khách vãng lai chỉ SELF_PICKUP, SĐT).
 */
export function validateHistoricalOrderInput(input = {}, now = new Date()) {
  const deliveryMethod = input.delivery_method || DELIVERY_METHODS.SELF_PICKUP;
  const isWalkIn = Boolean(input.is_walk_in);
  if (isWalkIn && deliveryMethod !== DELIVERY_METHODS.SELF_PICKUP) {
    throw new AppError("VAL-003", [{ field: "is_walk_in", issue: "WALK_IN_SELF_PICKUP_ONLY" }]);
  }

  const paidAtIso = parseHistoricalPaidDate(input.paid_date, now);

  let normalizedPhone = null;
  if (!isWalkIn) {
    const rawPhone = typeof input.customer_phone === "string" ? input.customer_phone.trim() : "";
    if (!rawPhone) {
      throw new AppError("VAL-001", [{ field: "customer_phone", issue: "REQUIRED" }]);
    }
    normalizedPhone = normalizePhone(rawPhone);
    if (!isValidVnPhone(normalizedPhone)) {
      throw new AppError("VAL-002", [{ field: "customer_phone", issue: "INVALID_FORMAT" }]);
    }
  }

  const hasLoyaltyThreshold = Array.isArray(input.items) && input.items.length > 0;
  return {
    deliveryMethod,
    isWalkIn,
    paidAtIso,
    normalizedPhone,
    hasLoyaltyThreshold,
    applyLoyaltyRequested: !isWalkIn && (input.apply_loyalty ?? true),
    createCareReminder: Boolean(input.create_care_reminder),
    minPaidCups: LOYALTY_MIN_PAID_CUPS,
  };
}
