import { describe, expect, it } from "vitest";

import {
  DEFAULT_SHIPPING_FEE_VND,
  calculateOrderItemsAndTotals,
  canCancelOrder,
  canEditOrder,
  nextStampCountAfterPayment,
} from "../../src/api/lib/order-pricing.js";

const SAMPLE_PRODUCT = {
  id: 1,
  name: "Sữa chua nếp cẩm",
  unit_sale_price_vnd: 9000,
  unit_ref_cost_vnd: 4500,
  is_loyalty_eligible: true,
};

const COMBOS = new Map([
  [
    "10",
    {
      id: 10,
      product_id: 1,
      name: "Combo 5",
      paid_quantity: 5,
      bonus_quantity: 0,
      combo_price_vnd: 45000,
    },
  ],
  [
    "11",
    {
      id: 11,
      product_id: 1,
      name: "Combo 10",
      paid_quantity: 10,
      bonus_quantity: 1,
      combo_price_vnd: 90000,
    },
  ],
  [
    "12",
    {
      id: 12,
      product_id: 1,
      name: "Combo 20",
      paid_quantity: 20,
      bonus_quantity: 3,
      combo_price_vnd: 180000,
    },
  ],
]);

const PRODUCTS = new Map([["1", SAMPLE_PRODUCT]]);

describe("order-pricing.js (UC-09 tính tiền & tích điểm)", () => {
  it("tính đúng Combo 5, Combo 10 (+1 tặng), Combo 20 (+3 tặng) và mua lẻ", () => {
    const combo10 = calculateOrderItemsAndTotals({
      items: [{ product_id: 1, product_combo_id: 11, paid_quantity: 1 }],
      productsById: PRODUCTS,
      combosById: COMBOS,
      deliveryMethod: "INTERNAL_BIKE",
      isFirstOrderFreeship: false,
    });
    expect(combo10.totals).toMatchObject({
      paid_quantity: 10,
      bonus_quantity: 1,
      loyalty_bonus_quantity: 0,
      total_quantity: 11,
      subtotal_vnd: 90000,
      shipping_fee_customer_vnd: DEFAULT_SHIPPING_FEE_VND,
      total_payable_vnd: 110000,
      shipping_fee_shop_vnd: 0,
    });

    const combo20 = calculateOrderItemsAndTotals({
      items: [{ product_id: 1, product_combo_id: 12, paid_quantity: 2 }],
      productsById: PRODUCTS,
      combosById: COMBOS,
      deliveryMethod: "SELF_PICKUP",
    });
    expect(combo20.totals).toMatchObject({
      paid_quantity: 40,
      bonus_quantity: 6,
      total_quantity: 46,
      subtotal_vnd: 360000,
      shipping_fee_customer_vnd: 0,
      total_payable_vnd: 360000,
    });

    const single = calculateOrderItemsAndTotals({
      items: [{ product_id: 1, paid_quantity: 3 }],
      productsById: PRODUCTS,
      combosById: COMBOS,
      deliveryMethod: "INTERNAL_BIKE",
      isFirstOrderFreeship: true,
    });
    expect(single.totals).toMatchObject({
      paid_quantity: 3,
      total_quantity: 3,
      subtotal_vnd: 27000,
      shipping_fee_customer_vnd: 0,
      shipping_fee_shop_vnd: DEFAULT_SHIPPING_FEE_VND,
      total_payable_vnd: 27000,
    });
  });

  it("tự động tặng 2 hũ tích điểm khi khách đang 4/5 tem và mua >= 5 hũ đủ điều kiện", () => {
    const res = calculateOrderItemsAndTotals({
      items: [{ product_id: 1, product_combo_id: 10, paid_quantity: 1 }],
      productsById: PRODUCTS,
      combosById: COMBOS,
      deliveryMethod: "SELF_PICKUP",
      customerLoyaltyStampCount: 4,
      hasOpenLoyaltyOrder: false,
    });

    expect(res.loyalty).toEqual({ stamp_count: 4, redeemed: true });
    expect(res.totals.loyalty_bonus_quantity).toBe(2);
    expect(res.totals.total_quantity).toBe(7);
  });

  it("không gắn trùng ưu đãi nếu khách đã có đơn mở giữ tích điểm (BIZ-012)", () => {
    expect(() =>
      calculateOrderItemsAndTotals({
        items: [{ product_id: 1, paid_quantity: 5 }],
        productsById: PRODUCTS,
        combosById: COMBOS,
        deliveryMethod: "INTERNAL_BIKE",
        customerLoyaltyStampCount: 4,
        hasOpenLoyaltyOrder: true,
      }),
    ).toThrow(/BIZ-012/);
  });

  it("chặn khi ép đổi thưởng nhưng khách chưa đạt 4/5 tem (BIZ-012)", () => {
    expect(() =>
      calculateOrderItemsAndTotals({
        items: [{ product_id: 1, paid_quantity: 5 }],
        productsById: PRODUCTS,
        combosById: COMBOS,
        deliveryMethod: "INTERNAL_BIKE",
        customerLoyaltyStampCount: 2,
        forceLoyaltyRedeem: true,
      }),
    ).toThrow(/BIZ-012/);
  });

  it("chặn số lượng <= 0 bằng mã lỗi VAL-003", () => {
    expect(() =>
      calculateOrderItemsAndTotals({
        items: [{ product_id: 1, paid_quantity: 0 }],
        productsById: PRODUCTS,
        combosById: COMBOS,
        deliveryMethod: "INTERNAL_BIKE",
      }),
    ).toThrow(/VAL-003/);
  });

  it("tính đúng số tem sau khi thu tiền và luật khóa sửa/hủy đơn", () => {
    expect(nextStampCountAfterPayment({ currentStampCount: 2, redeemed: false })).toBe(3);
    expect(nextStampCountAfterPayment({ currentStampCount: 4, redeemed: false })).toBe(4);
    expect(nextStampCountAfterPayment({ currentStampCount: 4, redeemed: true })).toBe(0);

    expect(canEditOrder({ status: "WAITING_PREP" })).toBe(true);
    expect(canEditOrder({ status: "DELIVERING" })).toBe(false);
    expect(canEditOrder({ status: "COMPLETED" })).toBe(false);
    expect(canEditOrder({ status: "CANCELLED" })).toBe(false);

    expect(canCancelOrder({ status: "WAITING_PREP" })).toBe(true);
    expect(canCancelOrder({ status: "DELIVERING" })).toBe(false);
    expect(canCancelOrder({ status: "CANCELLED" })).toBe(false);
  });
});
