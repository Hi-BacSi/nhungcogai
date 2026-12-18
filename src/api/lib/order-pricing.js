/**
 * lib/order-pricing.js — Toàn bộ phép tính tiền & luật trạng thái đơn của UC-09.
 *
 * Tệp này THUẦN (không I/O, không đọc DB, không ném lỗi HTTP) nên unit test gọi trực tiếp.
 * Ranh giới: `service` lo quyền + truy vấn; tệp này lo con số.
 *
 * Đối chiếu docs/usecase/use-case.md UC-09 bước 4 (tính tiền) & bước 5 (thẻ tích điểm):
 *  - Giá chụp cứng tại thời điểm đặt đơn (`unit_sale_price_vnd`, `unit_ref_cost_vnd`).
 *  - `SELF_PICKUP` luôn có phí ship khách trả = 0.
 *  - Freeship đơn đầu chỉ xét đơn `INTERNAL_BIKE` đã `COMPLETED` trước đó.
 *  - Thẻ tích điểm: khách đang 4/5 tem + đơn có ≥ 5 hũ trả tiền sản phẩm đủ điều kiện
 *    + chưa có đơn mở nào khác gắn ưu đãi → tự động tặng 2 hũ.
 */

import { AppError } from "../loi.js";

/** Phí giao hàng mặc định một chiều (VND). */
export const DEFAULT_SHIPPING_FEE_VND = 20000;

/** Số hũ trả tiền tối thiểu để được đổi thưởng tích điểm. */
export const LOYALTY_MIN_PAID_CUPS = 5;

/** Khách phải đang ở mốc 4/5 tem mới được đổi. */
export const LOYALTY_REDEEM_STAMP_THRESHOLD = 4;

/** Số hũ tặng khi đổi thưởng. */
export const LOYALTY_BONUS_CUPS = 2;

/** Trần số tem của thẻ tích điểm (đơn thứ 5 chốt về 0 nên không bao giờ chạm 5). */
export const LOYALTY_MAX_STAMPS = 4;

/** Trạng thái khóa: không cho sửa nội dung đơn nữa. */
export const LOCKED_ORDER_STATUSES = Object.freeze(
  new Set(["COMPLETED", "CANCELLED", "DELIVERING"]),
);

/** Trạng thái còn "mở" (chưa chốt) — dùng để phát hiện đơn trùng và đơn đang giữ ưu đãi. */
export const OPEN_ORDER_STATUSES = Object.freeze([
  "WAITING_PREP",
  "WAITING_NEXT_BATCH",
  "PREPARING",
  "READY_FOR_DELIVERY",
]);

/** Hai phương thức nhận hàng hợp lệ. */
export const DELIVERY_METHODS = Object.freeze({
  INTERNAL_BIKE: "INTERNAL_BIKE",
  SELF_PICKUP: "SELF_PICKUP",
});

/**
 * Tính tiền một dòng hàng.
 * - Có `product_combo_id`: số hũ trả tiền = số combo × `paid_quantity` của combo;
 *   hũ tặng = số combo × `bonus_quantity`; tiền hàng = số combo × `combo_price_vnd`.
 * - Không có combo: khách mua lẻ từng hũ theo giá sản phẩm.
 * @param {{
 *   line: { product_id: number | string, product_combo_id?: number | string | null, paid_quantity: number },
 *   product: { id: number | string, name: string, unit_sale_price_vnd: number, unit_ref_cost_vnd: number, is_loyalty_eligible: boolean },
 *   combo?: { id: number | string, name: string, paid_quantity: number, bonus_quantity: number, combo_price_vnd: number } | null,
 * }} params
 */
function buildOrderLine({ line, product, combo }) {
  if (combo) {
    const comboCount = Number(line.paid_quantity);
    const paidQuantity = comboCount * Number(combo.paid_quantity);
    const bonusQuantity = comboCount * Number(combo.bonus_quantity);
    return {
      product_id: product.id,
      product_combo_id: combo.id,
      product_name_snapshot: product.name,
      paid_quantity: paidQuantity,
      bonus_quantity: bonusQuantity,
      loyalty_bonus_quantity: 0,
      unit_sale_price_vnd: Number(product.unit_sale_price_vnd),
      unit_ref_cost_vnd: Number(product.unit_ref_cost_vnd),
      line_total_vnd: comboCount * Number(combo.combo_price_vnd),
      combo_count: comboCount,
      is_loyalty_eligible: Boolean(product.is_loyalty_eligible),
    };
  }

  const paidQuantity = Number(line.paid_quantity);
  const unitPrice = Number(product.unit_sale_price_vnd);
  return {
    product_id: product.id,
    product_combo_id: null,
    product_name_snapshot: product.name,
    paid_quantity: paidQuantity,
    bonus_quantity: 0,
    loyalty_bonus_quantity: 0,
    unit_sale_price_vnd: unitPrice,
    unit_ref_cost_vnd: Number(product.unit_ref_cost_vnd),
    line_total_vnd: paidQuantity * unitPrice,
    combo_count: 0,
    is_loyalty_eligible: Boolean(product.is_loyalty_eligible),
  };
}

/**
 * Tính toàn bộ dòng hàng + tổng tiền của một đơn.
 *
 * Không kiểm tồn kho ở đây (service lo bằng truy vấn riêng) — tệp này chỉ ra con số.
 *
 * @param {{
 *   items: Array<{ product_id: number | string, product_combo_id?: number | string | null, paid_quantity: number }>,
 *   productsById: Map<string, object>,
 *   combosById: Map<string, object>,
 *   deliveryMethod: "INTERNAL_BIKE" | "SELF_PICKUP",
 *   isFirstOrderFreeship?: boolean,
 *   customerLoyaltyStampCount?: number,
 *   hasOpenLoyaltyOrder?: boolean,
 *   forceLoyaltyRedeem?: boolean,
 *   shippingFeeVnd?: number,
 * }} params
 */
export function calculateOrderItemsAndTotals({
  items = [],
  productsById,
  combosById,
  deliveryMethod = DELIVERY_METHODS.INTERNAL_BIKE,
  isFirstOrderFreeship = false,
  customerLoyaltyStampCount = 0,
  hasOpenLoyaltyOrder = false,
  forceLoyaltyRedeem = false,
  shippingFeeVnd = DEFAULT_SHIPPING_FEE_VND,
}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError("VAL-003", [{ field: "items", issue: "TOO_SMALL" }]);
  }

  const lines = [];
  for (const [index, line] of items.entries()) {
    const product = productsById?.get(String(line.product_id));
    if (!product) {
      throw new AppError("VAL-001", [{ field: `items.${index}.product_id`, issue: "NOT_FOUND" }]);
    }

    const combo = line.product_combo_id
      ? combosById?.get(String(line.product_combo_id))
      : null;
    if (line.product_combo_id && !combo) {
      throw new AppError("VAL-001", [
        { field: `items.${index}.product_combo_id`, issue: "NOT_FOUND" },
      ]);
    }

    // Số lượng phải là số nguyên dương: combo tính theo "số combo", lẻ tính theo "số hũ".
    const quantity = Number(line.paid_quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new AppError("VAL-003", [{ field: `items.${index}.paid_quantity`, issue: "TOO_SMALL" }]);
    }

    lines.push(buildOrderLine({ line, product, combo }));
  }

  const totalPaidCups = lines.reduce((sum, item) => sum + item.paid_quantity, 0);
  const totalLoyaltyEligiblePaidCups = lines
    .filter((item) => item.is_loyalty_eligible)
    .reduce((sum, item) => sum + item.paid_quantity, 0);

  // --- Thẻ tích điểm (UC-09 bước 5) ---
  // Điều kiện: khách đang 4/5 tem, đơn có ≥ 5 hũ trả tiền của sản phẩm đủ điều kiện,
  // và khách không có đơn mở nào khác đang giữ ưu đãi (tránh tặng 2 lần).
  const loyaltyEligible =
    Number(customerLoyaltyStampCount) >= LOYALTY_REDEEM_STAMP_THRESHOLD &&
    totalLoyaltyEligiblePaidCups >= LOYALTY_MIN_PAID_CUPS;

  if (forceLoyaltyRedeem && !loyaltyEligible) {
    // Chưa đủ 4/5 tem hoặc đơn chưa đủ 5 hũ: chưa đến lượt đổi.
    throw new AppError("BIZ-012");
  }
  if (loyaltyEligible && hasOpenLoyaltyOrder) {
    // Khách đã có đơn khác đang mở gắn ưu đãi tích điểm.
    throw new AppError("BIZ-012");
  }

  const applyLoyaltyBonus = loyaltyEligible || forceLoyaltyRedeem;
  if (applyLoyaltyBonus) {
    // Gắn 2 hũ tặng vào đúng dòng sản phẩm đủ điều kiện đầu tiên.
    const target = lines.find((item) => item.is_loyalty_eligible);
    target.loyalty_bonus_quantity = LOYALTY_BONUS_CUPS;
  }

  const subtotalVnd = lines.reduce((sum, item) => sum + item.line_total_vnd, 0);
  if (subtotalVnd <= 0) {
    throw new AppError("VAL-003", [{ field: "items", issue: "TOO_SMALL" }]);
  }

  // SELF_PICKUP: khách tự đến lấy nên không thu phí ship, không xét freeship.
  const isSelfPickup = deliveryMethod === DELIVERY_METHODS.SELF_PICKUP;
  const shippingFeeCustomerVnd = isSelfPickup
    ? 0
    : isFirstOrderFreeship
      ? 0
      : Number(shippingFeeVnd);

  const totalQuantity = lines.reduce(
    (sum, item) =>
      sum + item.paid_quantity + item.bonus_quantity + item.loyalty_bonus_quantity,
    0,
  );
  const bonusQuantity = lines.reduce((sum, item) => sum + item.bonus_quantity, 0);
  const loyaltyBonusQuantity = lines.reduce(
    (sum, item) => sum + item.loyalty_bonus_quantity,
    0,
  );

  return {
    items: lines,
    totals: {
      total_quantity: totalQuantity,
      paid_quantity: totalPaidCups,
      bonus_quantity: bonusQuantity,
      loyalty_bonus_quantity: loyaltyBonusQuantity,
      subtotal_vnd: subtotalVnd,
      shipping_fee_customer_vnd: shippingFeeCustomerVnd,
      total_payable_vnd: subtotalVnd + shippingFeeCustomerVnd,
      /** Phần shop chịu khi miễn phí ship cho khách (dùng cho báo cáo lãi lỗ UC-32). */
      shipping_fee_shop_vnd: isSelfPickup || shippingFeeCustomerVnd > 0 ? 0 : Number(shippingFeeVnd),
    },
    loyalty: {
      stamp_count: Number(customerLoyaltyStampCount),
      redeemed: applyLoyaltyBonus,
    },
  };
}

/**
 * Số tem SAU khi thu tiền thành công (UC-16, nhưng UC-09 cần tính trước để báo cho người dùng).
 * - Đơn có đổi thưởng (đơn thứ 5): trừ 5 tem → về 0.
 * - Đơn thường: cộng 1 tem, tối đa 4.
 * @param {{ currentStampCount: number, redeemed: boolean }} params
 */
export function nextStampCountAfterPayment({ currentStampCount, redeemed }) {
  const current = Number(currentStampCount) || 0;
  if (redeemed) return 0;
  return Math.min(current + 1, LOYALTY_MAX_STAMPS);
}

/** Đơn còn sửa được nội dung không. */
export function canEditOrder(order) {
  if (!order) return false;
  return !LOCKED_ORDER_STATUSES.has(String(order.status));
}

/** Đơn còn hủy được không (đã hủy hoặc đang giao thì không). */
export function canCancelOrder(order) {
  if (!order) return false;
  if (String(order.status) === "CANCELLED") return false;
  if (String(order.status) === "DELIVERING") return false;
  return String(order.status) !== "COMPLETED";
}

export default {
  DEFAULT_SHIPPING_FEE_VND,
  LOYALTY_MIN_PAID_CUPS,
  LOYALTY_REDEEM_STAMP_THRESHOLD,
  LOYALTY_BONUS_CUPS,
  LOYALTY_MAX_STAMPS,
  LOCKED_ORDER_STATUSES,
  OPEN_ORDER_STATUSES,
  DELIVERY_METHODS,
  calculateOrderItemsAndTotals,
  nextStampCountAfterPayment,
  canEditOrder,
  canCancelOrder,
};
