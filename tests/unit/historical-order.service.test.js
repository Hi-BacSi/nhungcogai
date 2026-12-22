import { describe, expect, it, vi } from "vitest";

import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  buildHistoricalOrderResponse,
  calculateReferenceCogsVnd,
  parseHistoricalPaidDate,
  sumLoyaltyEligiblePaidQuantity,
  validateHistoricalOrderInput,
} from "../../src/api/services/historical-order.helper.js";
import { createCareReminderService } from "../../src/api/services/care-reminder.service.js";
import { createOrderService } from "../../src/api/services/order.service.js";

const ADMIN = {
  id: 1,
  username: "admin@local",
  full_name: "Chủ Shop",
  assignments: [
    { role_code: ROLES.ADMIN, role_name: "Chủ shop", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
  ],
};

describe("Checklist UC-37 — Nhập tay đơn hàng lịch sử (Unit)", () => {
  it("parseHistoricalPaidDate: nhận ngày quá khứ/hôm nay theo UTC+7 và chặn ngày tương lai 422 VAL-004", () => {
    const now = new Date("2026-12-22T03:00:00+07:00");
    expect(parseHistoricalPaidDate("2026-12-18", now)).toBe("2026-12-18T12:00:00+07:00");
    expect(parseHistoricalPaidDate("2026-12-22", now)).toBe("2026-12-22T12:00:00+07:00");

    expect(() => parseHistoricalPaidDate("2026-12-23", now)).toThrow(
      expect.objectContaining({ code: "VAL-004" }),
    );
    expect(() => parseHistoricalPaidDate("2026-02-30", now)).toThrow(
      expect.objectContaining({ code: "VAL-004" }),
    );
  });

  it("calculateReferenceCogsVnd & sumLoyaltyEligiblePaidQuantity tính đúng gồm hộp tặng combo và tích điểm", () => {
    const items = [
      {
        product_id: 1,
        paid_quantity: 10,
        bonus_quantity: 1,
        loyalty_bonus_quantity: 2,
        unit_ref_cost_vnd: 4500,
        is_loyalty_eligible: true,
      },
      {
        product_id: 2,
        paid_quantity: 2,
        bonus_quantity: 0,
        loyalty_bonus_quantity: 0,
        unit_ref_cost_vnd: 3000,
        is_loyalty_eligible: false,
      },
    ];
    expect(calculateReferenceCogsVnd(items)).toBe(13 * 4500 + 2 * 3000);
    const productsById = new Map([
      ["1", { id: 1, is_loyalty_eligible: true }],
      ["2", { id: 2, is_loyalty_eligible: false }],
    ]);
    expect(sumLoyaltyEligiblePaidQuantity(items, productsById)).toBe(10);
  });

  it("validateHistoricalOrderInput: chặn khách vãng lai với giao xe máy (VAL-003), thiếu SĐT (VAL-001), SĐT sai (VAL-002)", () => {
    const now = new Date("2026-12-22T03:00:00+07:00");
    expect(() =>
      validateHistoricalOrderInput(
        { paid_date: "2026-12-18", is_walk_in: true, delivery_method: "INTERNAL_BIKE" },
        now,
      ),
    ).toThrow(expect.objectContaining({ code: "VAL-003" }));
    expect(() =>
      validateHistoricalOrderInput({ paid_date: "2026-12-18", is_walk_in: false }, now),
    ).toThrow(expect.objectContaining({ code: "VAL-001" }));
    expect(() =>
      validateHistoricalOrderInput(
        { paid_date: "2026-12-18", is_walk_in: false, customer_phone: "123" },
        now,
      ),
    ).toThrow(expect.objectContaining({ code: "VAL-002" }));
  });

  it("buildHistoricalOrderResponse ghép đúng khuôn docs/api.md Mục 2.16", () => {
    const res = buildHistoricalOrderResponse({
      order: { id: 9, order_code: "ORD-SG-20261222-009", status: "COMPLETED", payment_status: "PAID" },
      branchCode: "SG",
      insertedItems: [{ id: 1 }],
      payment: { id: 2, payment_method: "CASH", amount_paid_vnd: 60000 },
      calculated: {
        totals: { total_quantity: 4, bonus_quantity: 0, subtotal_vnd: 60000, total_payable_vnd: 60000 },
        loyalty: { stamp_count: 3, redeemed: false },
      },
      historicalCogsVnd: 30000,
      customer: { id: 5, full_name: "Chị Lan", phone: "0901234567" },
      customerCreated: true,
      shouldEarnLoyalty: true,
      finalStampCount: 3,
    });
    expect(res.is_historical).toBe(true);
    expect(res.historical_cogs_vnd).toBe(30000);
    expect(res.totals.total_amount_vnd).toBe(60000);
    expect(res.customer).toEqual({ id: 5, full_name: "Chị Lan", phone: "0901234567", created: true });
    expect(res.loyalty).toEqual({ applied: true, stamp_count: 3, redeemed: false });
  });

  it("createHistoricalOrder: khách đã có OPENING_BALANCE bị chặn 409 BIZ-020 và rollback toàn bộ", async () => {
    let rollbacks = 0;
    const orderRepository = {
      async withTransaction(fn) {
        try {
          return await fn({ tx: true });
        } catch (err) {
          rollbacks += 1;
          throw err;
        }
      },
      findBranchById: vi.fn(async () => ({ id: 1, code: "SG", status: "ACTIVE" })),
      hasOpeningBalanceLedger: vi.fn(async () => true),
      insertOrder: vi.fn(),
    };
    const productRepository = {
      findProductsAndCombosByIds: vi.fn(async () => ({
        productsById: new Map([
          [
            "1",
            {
              id: 1,
              name: "Sữa chua nếp cẩm",
              unit_sale_price_vnd: 9000,
              unit_ref_cost_vnd: 4500,
              is_loyalty_eligible: true,
              status: "ACTIVE",
            },
          ],
        ]),
        combosById: new Map(),
      })),
    };
    const customerRepository = {
      findByPhone: vi.fn(async () => ({
        id: 7,
        full_name: "Khách Đầu Kỳ",
        phone: "0901234567",
        loyalty_stamp_count: 3,
        is_anonymized: false,
      })),
      findByIdForUpdate: vi.fn(async () => ({
        id: 7,
        full_name: "Khách Đầu Kỳ",
        phone: "0901234567",
        loyalty_stamp_count: 3,
        is_anonymized: false,
      })),
    };
    const service = createOrderService({
      orderRepository,
      customerRepository,
      productRepository,
    });

    await expect(
      service.createHistoricalOrder({
        authUser: ADMIN,
        input: {
          branch_id: 1,
          paid_date: "2026-12-18",
          payment_method: "CASH",
          customer_phone: "0901234567",
          customer_name: "Khách Đầu Kỳ",
          apply_loyalty: true,
          items: [{ product_id: 1, paid_quantity: 5 }],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-020" });
    expect(rollbacks).toBe(1);
    expect(orderRepository.insertOrder).not.toHaveBeenCalled();
  });

  it("syncReminderForCompletedOrder: chỉ tạo khi ACTIVE, không gói tháng và bỏ qua nếu quá hạn khi skipIfOverdue", async () => {
    const makeRepo = (careStatus = "ACTIVE", monthlyPlan = false) => ({
      lockCustomerCareState: vi.fn(async () => ({
        id: 10,
        care_owner_user_id: 1,
        care_status: careStatus,
        has_active_monthly_plan: monthlyPlan,
      })),
      findActiveReminderBySourceOrderId: vi.fn(async () => null),
      sumOrderPaidQuantity: vi.fn(async () => 5),
      closePendingRemindersForCustomer: vi.fn(async () => [11]),
      insertCareReminder: vi.fn(async (d) => ({ id: 20, ...d })),
      linkSupersededReminders: vi.fn(async () => undefined),
    });

    const pausedRepo = makeRepo("PAUSED", false);
    await createCareReminderService({ careReminderRepository: pausedRepo }).syncReminderForCompletedOrder({
      order: { id: 1, branch_id: 1, customer_id: 10 },
      completedAt: "2026-12-20T12:00:00+07:00",
      skipIfOverdue: true,
      client: {},
    });
    expect(pausedRepo.insertCareReminder).not.toHaveBeenCalled();

    const overdueRepo = makeRepo("ACTIVE", false);
    await createCareReminderService({ careReminderRepository: overdueRepo }).syncReminderForCompletedOrder({
      order: { id: 1, branch_id: 1, customer_id: 10 },
      completedAt: "2025-01-01T12:00:00+07:00",
      skipIfOverdue: true,
      client: {},
    });
    expect(overdueRepo.insertCareReminder).not.toHaveBeenCalled();
    expect(overdueRepo.closePendingRemindersForCustomer).not.toHaveBeenCalled();
  });

  it("cancelOrder với đơn lịch sử: không hoàn kho FEFO và không ghi đảo sổ quỹ cashbook", async () => {
    const cashbookRepository = { insertCashbookEntry: vi.fn() };
    const orderRepository = {
      withTransaction: async (fn) => fn({ tx: true }),
      findOrderByIdForUpdate: vi.fn(async () => ({
        id: 20,
        order_code: "ORD-SG-20261222-020",
        branch_id: 1,
        customer_id: null,
        guest: true,
        payment_status: "PAID",
        status: "COMPLETED",
        is_historical: true,
      })),
      listOutboundAllocationsByOrderId: vi.fn(async () => [
        { order_item_id: 1, production_batch_id: 1, quantity: 5, unit_actual_cost_vnd: 4500 },
      ]),
      updateOrderRow: vi.fn(async (id, patch) => ({ id, ...patch, payment_status: "PAID" })),
      insertOrderStatusHistory: vi.fn(async () => undefined),
    };
    const service = createOrderService({
      orderRepository,
      customerRepository: {},
      productRepository: {},
      cashbookRepository,
    });

    const res = await service.cancelOrder({
      authUser: ADMIN,
      orderId: 20,
      reason: "Nhập nhầm đơn lịch sử",
    });
    expect(res.status).toBe("CANCELLED");
    expect(res.restocked_quantity).toBe(0);
    expect(orderRepository.listOutboundAllocationsByOrderId).not.toHaveBeenCalled();
    expect(cashbookRepository.insertCashbookEntry).not.toHaveBeenCalled();
  });

  it("createHistoricalOrder #3: ánh xạ 23505 khi tạo khách trùng SĐT sang 409 BIZ-018 và chặn care_owner_user_id không tồn tại sang 400 VAL-001", async () => {
    const makeService = ({ createError = null, ownerFound = true } = {}) => {
      const orderRepository = {
        withTransaction: async (fn) => fn({ tx: true }),
        findBranchById: vi.fn(async () => ({ id: 1, code: "SG", status: "ACTIVE" })),
      };
      const productRepository = {
        findProductsAndCombosByIds: vi.fn(async () => ({
          productsById: new Map([
            [
              "1",
              {
                id: 1,
                name: "Sữa chua nếp cẩm",
                unit_sale_price_vnd: 9000,
                unit_ref_cost_vnd: 4500,
                is_loyalty_eligible: true,
                status: "ACTIVE",
              },
            ],
          ]),
          combosById: new Map(),
        })),
      };
      const customerRepository = {
        findByPhone: vi.fn(async () => null),
        findActiveUserById: vi.fn(async () => (ownerFound ? { id: 9, is_active: true } : null)),
        createCustomer: vi.fn(async () => {
          if (createError) throw createError;
          return { id: 88, full_name: "Khách Mới", phone: "0901234567", loyalty_stamp_count: 0 };
        }),
      };
      return createOrderService({ orderRepository, customerRepository, productRepository });
    };

    const dupErr = Object.assign(new Error("duplicate key"), { code: "23505" });
    await expect(
      makeService({ createError: dupErr }).createHistoricalOrder({
        authUser: ADMIN,
        input: {
          branch_id: 1,
          paid_date: "2026-12-18",
          payment_method: "CASH",
          customer_phone: "0901234567",
          customer_name: "Khách Trùng SĐT",
          items: [{ product_id: 1, paid_quantity: 5 }],
        },
      }),
    ).rejects.toMatchObject({ code: "BIZ-018" });

    await expect(
      makeService({ ownerFound: false }).createHistoricalOrder({
        authUser: ADMIN,
        input: {
          branch_id: 1,
          paid_date: "2026-12-18",
          payment_method: "CASH",
          customer_phone: "0901234567",
          customer_name: "Khách Owner Lỗi",
          care_owner_user_id: 999,
          items: [{ product_id: 1, paid_quantity: 5 }],
        },
      }),
    ).rejects.toMatchObject({ code: "VAL-001" });
  });
});
