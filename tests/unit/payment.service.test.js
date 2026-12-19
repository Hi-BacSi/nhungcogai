import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  assertPaymentAccess,
  createPaymentService,
  planLoyaltySettlement,
} from "../../src/api/services/payment.service.js";

function makeAuthUser(id, fullName, assignments) {
  return { id, username: `u${id}@local`, full_name: fullName, assignments };
}

const ADMIN = makeAuthUser(1, "Chủ Shop", [
  { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
]);
const SALE_SG = makeAuthUser(2, "Sale SG", [
  { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);
const BRANCH_OPS_SG = makeAuthUser(3, "Bếp SG", [
  { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);
const BRANCH_OPS_BL = makeAuthUser(7, "Bếp BL", [
  { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
]);
const SHIPPER_SG = makeAuthUser(4, "Shipper SG", [
  { role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);
const SHIPPER_2_SG = makeAuthUser(8, "Shipper 2 SG", [
  { role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);
const ACCOUNTANT = makeAuthUser(5, "Kế toán", [
  { role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
]);
const POS_SG = makeAuthUser(9, "POS SG", [
  { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
  { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);
const FOUNDER_MULTI = makeAuthUser(10, "Founder SG", [
  { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
  { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
  { role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);

function makeHarness(overrides = {}) {
  const state = {
    order: {
      id: 4,
      order_code: "ORD-SG-20261218-004",
      branch_id: 1,
      customer_id: 1,
      delivery_method: "INTERNAL_BIKE",
      status: "DELIVERING",
      payment_status: "UNPAID",
      total_payable_vnd: 65000,
      assigned_shipper_user_id: 4,
      ...overrides.order,
    },
    existingPayment: overrides.existingPayment ?? null,
    customer: {
      id: 1,
      full_name: "Chị Hương",
      loyalty_stamp_count: 2,
      ...overrides.customer,
    },
    items: overrides.items ?? [
      {
        id: 1,
        product_id: 1,
        paid_quantity: 5,
        bonus_quantity: 0,
        loyalty_bonus_quantity: 0,
        is_loyalty_eligible: true,
      },
    ],
    payments: [],
    histories: [],
    ledgers: [],
    stampUpdates: [],
    audits: [],
  };

  const paymentRepository = {
    withTransaction: vi.fn(async (fn) => fn({ tx: true })),
    findOrderByIdForUpdate: vi.fn(async () => ({ ...state.order })),
    findActivePaymentByOrderId: vi.fn(async () => state.existingPayment),
    findOrderItemsWithLoyaltyFlag: vi.fn(async () => state.items),
    insertOrderPayment: vi.fn(async (entry) => {
      if (overrides.throwOnInsert) throw overrides.throwOnInsert;
      const row = {
        id: 1001,
        order_id: entry.orderId,
        payment_method: entry.paymentMethod,
        amount_paid_vnd: entry.amountPaidVnd,
        paid_at: "2026-12-19T12:00:00.000Z",
        note: entry.note ?? null,
      };
      state.payments.push(row);
      return row;
    }),
    updateOrderPaidCompleted: vi.fn(async () => {
      state.order.payment_status = "PAID";
      state.order.status = "COMPLETED";
      return { id: state.order.id, status: "COMPLETED", payment_status: "PAID" };
    }),
    insertOrderStatusHistory: vi.fn(async (entry) => {
      state.histories.push(entry);
      return { id: 1, ...entry };
    }),
    insertLoyaltyLedgersMulti: vi.fn(async (entries) => {
      state.ledgers.push(...entries);
      return entries;
    }),
  };

  const customerRepository = {
    findByIdForUpdate: vi.fn(async () => state.customer),
    updateLoyaltyStampCount: vi.fn(async (customerId, stampCount) => {
      state.stampUpdates.push({ customerId, stampCount });
      state.customer.loyalty_stamp_count = stampCount;
    }),
  };

  const auditLogRepository = {
    recordAuditLog: vi.fn(async (entry) => {
      state.audits.push(entry);
    }),
  };

  const service = createPaymentService({
    paymentRepository,
    customerRepository,
    auditLogRepository,
  });

  return {
    service,
    state,
    paymentRepository,
    customerRepository,
    auditLogRepository,
  };
}

describe("Checklist UC-16 · Nghiệp vụ thu tiền & thẻ tích điểm (Unit)", () => {
  describe("planLoyaltySettlement — bảng tính tay tích điểm", () => {
    it("TC-65 & TC-69a: 5 hũ trả tiền, khách 2/5→3/5 hoặc 3/5→4/5 thì ghi đúng 1 EARN (+1)", () => {
      const plan2 = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 2,
        items: [{ paid_quantity: 5, is_loyalty_eligible: true }],
        orderCode: "ORD-SG-20261218-004",
      });
      expect(plan2.ledgers).toHaveLength(1);
      expect(plan2.ledgers[0]).toMatchObject({ eventType: "EARN", deltaStamps: 1 });
      expect(plan2.nextStampCount).toBe(3);
      expect(plan2.redeemed).toBe(false);
      expect(plan2.e8Warning).toBeNull();

      const plan3 = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 3,
        items: [{ paid_quantity: 5, is_loyalty_eligible: true }],
        orderCode: "ORD-SG-20261218-009",
      });
      expect(plan3.ledgers).toHaveLength(1);
      expect(plan3.ledgers[0]).toMatchObject({ eventType: "EARN", deltaStamps: 1 });
      expect(plan3.nextStampCount).toBe(4);
      expect(plan3.redeemed).toBe(false);
    });

    it("TC-69b: combo 20 hũ (20 trả tiền + 3 tặng) chỉ +1 lần/đơn; đơn 6 hũ cũng chỉ +1 lần", () => {
      const combo20 = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 0,
        items: [{ paid_quantity: 20, bonus_quantity: 3, loyalty_bonus_quantity: 0, is_loyalty_eligible: true }],
        orderCode: "ORD-COMBO20",
      });
      expect(combo20.ledgers).toHaveLength(1);
      expect(combo20.ledgers[0].deltaStamps).toBe(1);
      expect(combo20.nextStampCount).toBe(1);
      expect(combo20.redeemed).toBe(false);

      const six = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 1,
        items: [{ paid_quantity: 6, is_loyalty_eligible: true }],
        orderCode: "ORD-6",
      });
      expect(six.ledgers).toHaveLength(1);
      expect(six.ledgers[0].deltaStamps).toBe(1);
      expect(six.nextStampCount).toBe(2);
    });

    it("E7: đơn 4 hũ trả tiền hoặc sản phẩm không đủ điều kiện tích điểm → 0 dòng sổ cái, thẻ giữ nguyên", () => {
      const four = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 4,
        items: [{ paid_quantity: 4, is_loyalty_eligible: true }],
        orderCode: "ORD-4",
      });
      expect(four.ledgers).toHaveLength(0);
      expect(four.nextStampCount).toBe(4);
      expect(four.redeemed).toBe(false);
      expect(four.e8Warning).toBeNull();

      const ineligible = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 1,
        items: [{ paid_quantity: 10, is_loyalty_eligible: false }],
        orderCode: "ORD-LA-DUA",
      });
      expect(ineligible.eligiblePaidQty).toBe(0);
      expect(ineligible.ledgers).toHaveLength(0);
      expect(ineligible.nextStampCount).toBe(1);
      expect(ineligible.redeemed).toBe(false);
    });

    it("TC-69d: khách 4/5 + đơn 5 hũ trả tiền + loyalty_bonus_quantity = 2 → cặp EARN (+1) & REDEEM (-5), thẻ về 0/5", () => {
      const plan = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 4,
        items: [{ paid_quantity: 5, loyalty_bonus_quantity: 2, is_loyalty_eligible: true }],
        orderCode: "ORD-5TH",
      });
      expect(plan.eligiblePaidQty).toBe(5);
      expect(plan.orderHasLoyaltyBonus).toBe(true);
      expect(plan.ledgers).toHaveLength(2);
      expect(plan.ledgers.map((l) => [l.eventType, l.deltaStamps])).toEqual([
        ["EARN", 1],
        ["REDEEM", -5],
      ]);
      expect(plan.nextStampCount).toBe(0);
      expect(plan.redeemed).toBe(true);
      expect(plan.e8Warning).toBeNull();
    });

    it("E8a: khách 3/5 + đơn 5 hũ gắn loyalty_bonus_quantity = 2 → không REDEEM, chỉ EARN (+1) lên 4/5 kèm cảnh báo E8", () => {
      const plan = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 3,
        items: [{ paid_quantity: 5, loyalty_bonus_quantity: 2, is_loyalty_eligible: true }],
        orderCode: "ORD-E8A",
      });
      expect(plan.ledgers).toHaveLength(1);
      expect(plan.ledgers[0]).toMatchObject({ eventType: "EARN", deltaStamps: 1 });
      expect(plan.nextStampCount).toBe(4);
      expect(plan.redeemed).toBe(false);
      expect(plan.e8Warning).toContain("E8");
    });

    it("E8b: đơn gắn loyalty_bonus_quantity = 2 nhưng bị sửa còn 4 hũ trả tiền → 0 sổ cái, thẻ giữ nguyên, cảnh báo E8", () => {
      const plan = planLoyaltySettlement({
        customerId: 1,
        currentStamps: 4,
        items: [{ paid_quantity: 4, loyalty_bonus_quantity: 2, is_loyalty_eligible: true }],
        orderCode: "ORD-E8B",
      });
      expect(plan.eligiblePaidQty).toBe(4);
      expect(plan.ledgers).toHaveLength(0);
      expect(plan.nextStampCount).toBe(4);
      expect(plan.redeemed).toBe(false);
      expect(plan.e8Warning).toContain("E8");
    });

    it("Khách vãng lai (customerId = null) → 0 dòng sổ cái dù đơn 20 hũ", () => {
      const plan = planLoyaltySettlement({
        customerId: null,
        currentStamps: 0,
        items: [{ paid_quantity: 20, is_loyalty_eligible: true }],
        orderCode: "ORD-GUEST",
      });
      expect(plan.ledgers).toHaveLength(0);
      expect(plan.nextStampCount).toBe(0);
      expect(plan.redeemed).toBe(false);
    });
  });

  describe("assertPaymentAccess — phân quyền 2 trục & multi-role OR", () => {
    const deliveryOrder = {
      branch_id: 1,
      delivery_method: "INTERNAL_BIKE",
      assigned_shipper_user_id: 4,
    };
    const pickupOrder = {
      branch_id: 1,
      delivery_method: "SELF_PICKUP",
      assigned_shipper_user_id: null,
    };

    it("Cho phép ADMIN toàn quyền, SHIPPER chính chủ đơn giao, BRANCH_OPS cùng chi nhánh đơn SELF_PICKUP", () => {
      expect(() => assertPaymentAccess(ADMIN, deliveryOrder)).not.toThrow();
      expect(() => assertPaymentAccess(ADMIN, pickupOrder)).not.toThrow();
      expect(() => assertPaymentAccess(SHIPPER_SG, deliveryOrder)).not.toThrow();
      expect(() => assertPaymentAccess(BRANCH_OPS_SG, pickupOrder)).not.toThrow();
    });

    it("Từ chối SHIPPER khác, SALE_CSKH, ACCOUNTANT, BRANCH_OPS đơn INTERNAL_BIKE hoặc khác chi nhánh (AUTH-002)", () => {
      for (const [user, order] of [
        [SHIPPER_2_SG, deliveryOrder],
        [SALE_SG, pickupOrder],
        [ACCOUNTANT, pickupOrder],
        [BRANCH_OPS_SG, deliveryOrder],
        [BRANCH_OPS_BL, pickupOrder],
        [SHIPPER_SG, { ...deliveryOrder, branch_id: 2, assigned_shipper_user_id: 4 }],
      ]) {
        expect(() => assertPaymentAccess(user, order)).toThrowError(
          expect.objectContaining({ code: "AUTH-002" }),
        );
      }
    });

    it("Multi-role OR: pos.sg (SALE_CSKH + BRANCH_OPS SG) được thu SELF_PICKUP SG nhưng vẫn bị chặn INTERNAL_BIKE SG & SELF_PICKUP BL", () => {
      expect(() => assertPaymentAccess(POS_SG, pickupOrder)).not.toThrow();
      expect(() => assertPaymentAccess(POS_SG, deliveryOrder)).toThrowError(
        expect.objectContaining({ code: "AUTH-002" }),
      );
      expect(() =>
        assertPaymentAccess(POS_SG, { branch_id: 2, delivery_method: "SELF_PICKUP" }),
      ).toThrowError(expect.objectContaining({ code: "AUTH-002" }));
      expect(() => assertPaymentAccess(FOUNDER_MULTI, deliveryOrder)).not.toThrow();
    });
  });

  describe("collectPayment — chốt thu tiền & tích điểm trong transaction", () => {
    it("TC-65: Shipper SG thu 65.000 đ chuyển khoản đơn Chị Hương 2/5 → PAID/COMPLETED, EARN +1, thẻ 3/5", async () => {
      const { service, state, customerRepository, auditLogRepository } = makeHarness();

      const res = await service.collectPayment({
        authUser: SHIPPER_SG,
        orderId: 4,
        payload: {
          payment_method: "BANK_TRANSFER",
          amount_paid_vnd: 65000,
          note: null,
        },
      });

      expect(res).toEqual({
        id: 4,
        payment_status: "PAID",
        status: "COMPLETED",
        payment: {
          id: 1001,
          method: "BANK_TRANSFER",
          amount_paid_vnd: 65000,
          paid_at: "2026-12-19T12:00:00.000Z",
          note: null,
        },
        loyalty: { stamp_count: 3, redeemed: false },
      });
      expect(state.payments).toHaveLength(1);
      expect(state.histories).toHaveLength(1);
      expect(state.histories[0]).toMatchObject({
        fromStatus: "DELIVERING",
        toStatus: "COMPLETED",
      });
      expect(state.ledgers).toHaveLength(1);
      expect(state.ledgers[0]).toMatchObject({ eventType: "EARN", deltaStamps: 1 });
      expect(customerRepository.updateLoyaltyStampCount).toHaveBeenCalledWith(1, 3, { tx: true });
      expect(auditLogRepository.recordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({ actionType: AUDIT_ACTIONS.LOYALTY_EARNED }),
        { tx: true },
      );
    });

    it("E1: amount_paid_vnd < 0 → 422 VAL-003, không mở transaction", async () => {
      const { service, paymentRepository } = makeHarness();
      await expect(
        service.collectPayment({
          authUser: SHIPPER_SG,
          orderId: 4,
          payload: { payment_method: "CASH", amount_paid_vnd: -1, note: null },
        }),
      ).rejects.toMatchObject({ code: "VAL-003" });
      expect(paymentRepository.withTransaction).not.toHaveBeenCalled();
    });

    it("E3/TC-68: đơn đã PAID hoặc đã có order_payments → 409 BIZ-008 trước khi ghi", async () => {
      const paid = makeHarness({ order: { payment_status: "PAID" } });
      await expect(
        paid.service.collectPayment({
          authUser: SHIPPER_SG,
          orderId: 4,
          payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
        }),
      ).rejects.toMatchObject({ code: "BIZ-008" });
      expect(paid.paymentRepository.insertOrderPayment).not.toHaveBeenCalled();

      const existing = makeHarness({
        existingPayment: { id: 99, payment_method: "CASH", amount_paid_vnd: 65000 },
      });
      await expect(
        existing.service.collectPayment({
          authUser: SHIPPER_SG,
          orderId: 4,
          payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
        }),
      ).rejects.toMatchObject({ code: "BIZ-008" });
      expect(existing.paymentRepository.insertOrderPayment).not.toHaveBeenCalled();
    });

    it("Bắt lỗi PostgreSQL 23505 khi chèn đúp order_payments → 409 BIZ-008", async () => {
      const dupErr = Object.assign(new Error("duplicate key"), { code: "23505" });
      const { service, customerRepository } = makeHarness({ throwOnInsert: dupErr });
      await expect(
        service.collectPayment({
          authUser: SHIPPER_SG,
          orderId: 4,
          payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
        }),
      ).rejects.toMatchObject({ code: "BIZ-008" });
      expect(customerRepository.updateLoyaltyStampCount).not.toHaveBeenCalled();
    });

    it("E4: thực thu khác dự kiến (83.000 đ kèm ghi chú) ghi đúng 83.000 đ vào order_payments", async () => {
      const { service, state } = makeHarness();
      const res = await service.collectPayment({
        authUser: SHIPPER_SG,
        orderId: 4,
        payload: {
          payment_method: "CASH",
          amount_paid_vnd: 83000,
          note: "Mua thêm 2 hộp",
        },
      });
      expect(res.payment.amount_paid_vnd).toBe(83000);
      expect(res.payment.note).toBe("Mua thêm 2 hộp");
      expect(state.payments[0].amount_paid_vnd).toBe(83000);
      expect(state.order.total_payable_vnd).toBe(65000);
      expect(state.histories[0].reason).toBe("Mua thêm 2 hộp");
    });

    it("E5: gói tháng đã trả trước (amount_paid_vnd = 0) vẫn hợp lệ → PAID/COMPLETED", async () => {
      const { service, state } = makeHarness({ order: { total_payable_vnd: 0 } });
      const res = await service.collectPayment({
        authUser: SHIPPER_SG,
        orderId: 4,
        payload: { payment_method: "BANK_TRANSFER", amount_paid_vnd: 0, note: null },
      });
      expect(res.payment.amount_paid_vnd).toBe(0);
      expect(res.payment_status).toBe("PAID");
      expect(res.status).toBe("COMPLETED");
      expect(state.payments).toHaveLength(1);
    });

    it("E6/TC-67/TC-69: sai quyền → 403 AUTH-002 + ghi audit AUTH_DENIED ngoài transaction", async () => {
      const cases = [
        [BRANCH_OPS_SG, { id: 7, delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 }],
        [SALE_SG, { id: 8, delivery_method: "SELF_PICKUP", assigned_shipper_user_id: null }],
        [ACCOUNTANT, { id: 8, delivery_method: "SELF_PICKUP", assigned_shipper_user_id: null }],
        [BRANCH_OPS_SG, { id: 14, branch_id: 2, delivery_method: "SELF_PICKUP", assigned_shipper_user_id: null }],
        [SHIPPER_2_SG, { id: 4, delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 }],
      ];

      for (const [user, orderOverride] of cases) {
        const { service, auditLogRepository, paymentRepository } = makeHarness({
          order: orderOverride,
        });
        await expect(
          service.collectPayment({
            authUser: user,
            orderId: orderOverride.id,
            payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
          }),
        ).rejects.toMatchObject({ code: "AUTH-002" });
        expect(paymentRepository.insertOrderPayment).not.toHaveBeenCalled();
        expect(auditLogRepository.recordAuditLog).toHaveBeenCalledWith(
          expect.objectContaining({ actionType: AUDIT_ACTIONS.AUTH_DENIED }),
          null,
        );
      }
    });

    it("Trạng thái không thu được (WAITING_PREP/PREPARING/DELIVERY_FAILED/CANCELLED/READY_FOR_DELIVERY INTERNAL_BIKE) → 409 BIZ-007", async () => {
      const badStatuses = [
        { status: "WAITING_PREP", delivery_method: "INTERNAL_BIKE" },
        { status: "PREPARING", delivery_method: "INTERNAL_BIKE" },
        { status: "DELIVERY_FAILED", delivery_method: "INTERNAL_BIKE" },
        { status: "CANCELLED", delivery_method: "INTERNAL_BIKE" },
        { status: "READY_FOR_DELIVERY", delivery_method: "INTERNAL_BIKE" },
        { status: "DELIVERING", delivery_method: "SELF_PICKUP" },
      ];
      for (const override of badStatuses) {
        const { service } = makeHarness({ order: override });
        await expect(
          service.collectPayment({
            authUser: SHIPPER_SG,
            orderId: 4,
            payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
          }),
        ).rejects.toMatchObject({ code: "BIZ-007" });
      }
    });

    it("TC-69d: đơn thứ 5 của khách 4/5 ghi cặp EARN (+1) + REDEEM (-5), thẻ về 0, audit LOYALTY_REDEEMED", async () => {
      const { service, state, customerRepository, auditLogRepository } = makeHarness({
        order: { status: "READY_FOR_DELIVERY", delivery_method: "SELF_PICKUP", assigned_shipper_user_id: null },
        customer: { loyalty_stamp_count: 4 },
        items: [{ id: 1, paid_quantity: 5, loyalty_bonus_quantity: 2, is_loyalty_eligible: true }],
      });

      const res = await service.collectPayment({
        authUser: BRANCH_OPS_SG,
        orderId: 4,
        payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
      });
      expect(res.loyalty).toEqual({ stamp_count: 0, redeemed: true });
      expect(state.ledgers.map((l) => [l.eventType, l.deltaStamps])).toEqual([
        ["EARN", 1],
        ["REDEEM", -5],
      ]);
      expect(customerRepository.updateLoyaltyStampCount).toHaveBeenCalledWith(1, 0, { tx: true });
      expect(auditLogRepository.recordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({ actionType: AUDIT_ACTIONS.LOYALTY_REDEEMED }),
        { tx: true },
      );
    });

    it("E8a: ghi 1 ledger EARN (+1) + audit LOYALTY_EARNED kèm afterValue.e8_redeem_skipped = true", async () => {
      const { service, state, auditLogRepository } = makeHarness({
        customer: { loyalty_stamp_count: 3 },
        items: [{ id: 1, paid_quantity: 5, loyalty_bonus_quantity: 2, is_loyalty_eligible: true }],
      });
      const res = await service.collectPayment({
        authUser: SHIPPER_SG,
        orderId: 4,
        payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
      });
      expect(res.loyalty).toEqual({ stamp_count: 4, redeemed: false });
      expect(state.ledgers).toHaveLength(1);
      expect(state.ledgers[0]).toMatchObject({ eventType: "EARN", deltaStamps: 1 });
      expect(auditLogRepository.recordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          actionType: AUDIT_ACTIONS.LOYALTY_EARNED,
          afterValue: expect.objectContaining({ e8_redeem_skipped: true }),
        }),
        { tx: true },
      );
    });

    it("E8b: đơn 4 hũ gắn loyalty_bonus_quantity = 2 → 0 ledger, thẻ giữ nguyên, audit LOYALTY_REVERT_CLAMPED", async () => {
      const { service, state, customerRepository, auditLogRepository } = makeHarness({
        customer: { loyalty_stamp_count: 4 },
        items: [{ id: 1, paid_quantity: 4, loyalty_bonus_quantity: 2, is_loyalty_eligible: true }],
      });
      const res = await service.collectPayment({
        authUser: SHIPPER_SG,
        orderId: 4,
        payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
      });
      expect(res.loyalty).toEqual({ stamp_count: 4, redeemed: false });
      expect(state.ledgers).toHaveLength(0);
      expect(customerRepository.updateLoyaltyStampCount).not.toHaveBeenCalled();
      expect(auditLogRepository.recordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          actionType: AUDIT_ACTIONS.LOYALTY_REVERT_CLAMPED,
          afterValue: expect.objectContaining({ e8_redeem_skipped: true }),
        }),
        { tx: true },
      );
    });

    it("Khách vãng lai (customer_id = null) → không ghi sổ cái, trả loyalty { stamp_count: 0, redeemed: false }", async () => {
      const { service, state, customerRepository, auditLogRepository } = makeHarness({
        order: { customer_id: null, status: "READY_FOR_DELIVERY", delivery_method: "SELF_PICKUP" },
      });
      const res = await service.collectPayment({
        authUser: ADMIN,
        orderId: 4,
        payload: { payment_method: "CASH", amount_paid_vnd: 45000, note: null },
      });
      expect(res.loyalty).toEqual({ stamp_count: 0, redeemed: false });
      expect(state.ledgers).toHaveLength(0);
      expect(customerRepository.findByIdForUpdate).not.toHaveBeenCalled();
      expect(auditLogRepository.recordAuditLog).not.toHaveBeenCalled();
    });

    it("Đơn không tồn tại → 404 APP-002", async () => {
      const { service, paymentRepository } = makeHarness();
      paymentRepository.findOrderByIdForUpdate.mockResolvedValueOnce(null);
      await expect(
        service.collectPayment({
          authUser: ADMIN,
          orderId: 999999,
          payload: { payment_method: "CASH", amount_paid_vnd: 65000, note: null },
        }),
      ).rejects.toMatchObject({ code: "APP-002" });
    });
  });
});
