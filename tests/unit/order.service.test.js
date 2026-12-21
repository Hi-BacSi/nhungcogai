import { describe, expect, it } from "vitest";

import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createOrderService, shouldMaskCustomerPii } from "../../src/api/services/order.service.js";

function makeAuthUser(id, assignments) {
  return { id, username: `user${id}@local`, full_name: `User ${id}`, assignments };
}

/**
 * Tạo bộ repository in-memory có cơ chế snapshot/rollback giống SQL `BEGIN / ROLLBACK`
 * để xác minh khi 1 bước giữa chừng fail thì toàn bộ bảng liên quan được hoàn nguyên.
 */
function createTransactionalMemoryRepos({ failOnInsertOrderItems = false, failOnDeductBatch = false } = {}) {
  const state = {
    branches: [{ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" }],
    customers: [],
    batches: [
      {
        id: 1,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-20261217-01",
        remaining_quantity: 50,
        expires_at: new Date(Date.now() + 86400000 * 3).toISOString(),
        unit_actual_cost_vnd: 4500,
      },
    ],
    orders: [],
    orderItems: [],
    histories: [],
    allocations: [],
    payments: [],
    ledgers: [],
    audits: [],
    rollbacks: 0,
    commits: 0,
  };

  let nextId = 1;

  const productRepository = {
    async findProductsAndCombosByIds() {
      return {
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
      };
    },
  };

  const customerRepository = {
    async findByPhone(phone) {
      return state.customers.find((c) => c.phone === phone) ?? null;
    },
    async findByIdForUpdate(id) {
      return state.customers.find((c) => c.id === id) ?? null;
    },
    async createCustomer({ phone, fullName, defaultAddress, careOwnerUserId }) {
      const c = {
        id: nextId++,
        phone,
        full_name: fullName,
        default_address: defaultAddress ?? null,
        care_owner_user_id: careOwnerUserId,
        loyalty_stamp_count: 0,
      };
      state.customers.push(c);
      return c;
    },
    async updateCustomerProfile() {
      return null;
    },
    async updateLoyaltyStampCount(id, count) {
      const c = state.customers.find((item) => item.id === id);
      if (c) c.loyalty_stamp_count = count;
    },
  };

  const orderRepository = {
    async withTransaction(fn) {
      const snapshot = structuredClone({
        customers: state.customers,
        batches: state.batches,
        orders: state.orders,
        orderItems: state.orderItems,
        histories: state.histories,
        allocations: state.allocations,
        payments: state.payments,
        ledgers: state.ledgers,
        audits: state.audits,
      });
      try {
        const res = await fn({ isFakeTx: true });
        state.commits += 1;
        return res;
      } catch (err) {
        state.customers = snapshot.customers;
        state.batches = snapshot.batches;
        state.orders = snapshot.orders;
        state.orderItems = snapshot.orderItems;
        state.histories = snapshot.histories;
        state.allocations = snapshot.allocations;
        state.payments = snapshot.payments;
        state.ledgers = snapshot.ledgers;
        state.audits = snapshot.audits;
        state.rollbacks += 1;
        throw err;
      }
    },
    async findBranchById(id) {
      return state.branches.find((b) => b.id === Number(id)) ?? null;
    },
    async hasSameDayWaitingPrepOrder() {
      return false;
    },
    async hasCompletedDeliveryOrder() {
      return false;
    },
    async hasOpenLoyaltyOrder() {
      return false;
    },
    async getAvailableStockByProducts() {
      return new Map([["1", state.batches.reduce((s, b) => s + b.remaining_quantity, 0)]]);
    },
    async generateOrderCode(branchCode) {
      return `ORD-${branchCode}-TEST-${state.orders.length + 1}`;
    },
    async insertOrder(payload) {
      const order = {
        id: nextId++,
        order_code: payload.orderCode,
        branch_id: payload.branchId,
        customer_id: payload.customerId,
        customer_name_snapshot: payload.customerNameSnapshot,
        customer_phone_snapshot: payload.customerPhoneSnapshot,
        delivery_address_snapshot: payload.deliveryAddressSnapshot,
        delivery_method: payload.deliveryMethod,
        status: payload.status,
        payment_status: payload.paymentStatus,
        subtotal_vnd: payload.subtotalVnd,
        shipping_fee_customer_vnd: payload.shippingFeeCustomerVnd,
        total_payable_vnd: payload.totalPayableVnd,
      };
      state.orders.push(order);
      return order;
    },
    async insertOrderItems(orderId, lines) {
      if (failOnInsertOrderItems) {
        throw new Error("Simulated DB crash during insertOrderItems");
      }
      const created = lines.map((line) => {
        const row = {
          id: nextId++,
          order_id: orderId,
          ...line,
          total_quantity:
            line.paid_quantity +
            (line.bonus_quantity || 0) +
            (line.loyalty_bonus_quantity || 0),
        };
        state.orderItems.push(row);
        return row;
      });
      return created;
    },
    async insertOrderStatusHistory(entry) {
      const h = { id: nextId++, ...entry };
      state.histories.push(h);
      return h;
    },
    async lockFefoBatchesForUpdate() {
      return state.batches.map((b) => ({ ...b }));
    },
    async deductBatchQuantity(batchId, qty) {
      if (failOnDeductBatch) {
        return false;
      }
      const b = state.batches.find((item) => item.id === batchId);
      if (!b || b.remaining_quantity < qty) return false;
      b.remaining_quantity -= qty;
      return true;
    },
    async insertBatchAllocation(entry) {
      const a = { id: nextId++, ...entry };
      state.allocations.push(a);
      return a;
    },
    async insertOrderPayment(entry) {
      const p = { id: nextId++, ...entry };
      state.payments.push(p);
      return p;
    },
    async insertLoyaltyLedger(entry) {
      const l = { id: nextId++, ...entry };
      state.ledgers.push(l);
      return l;
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry, client) {
      if (client) state.audits.push(entry);
    },
  };

  return {
    state,
    service: createOrderService({
      orderRepository,
      customerRepository,
      productRepository,
      auditLogRepository,
    }),
  };
}

describe("order.service (Transaction Rollback & PII Masking)", () => {
  it("hoàn nguyên toàn bộ (ROLLBACK) khách hàng và đơn hàng khi insertOrderItems thất bại", async () => {
    const { state, service } = createTransactionalMemoryRepos({
      failOnInsertOrderItems: true,
    });
    const saleUser = makeAuthUser(2, [
      { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
    ]);

    await expect(
      service.createOrder({
        authUser: saleUser,
        payload: {
          branch_id: 1,
          customer_phone: "0903999888",
          customer_name: "Khách Test Rollback",
          delivery_method: "INTERNAL_BIKE",
          delivery_address: "100 Lê Lợi, Q1",
          delivery_scheduled_at: new Date(Date.now() + 3600000).toISOString(),
          items: [{ product_id: 1, paid_quantity: 2 }],
        },
      }),
    ).rejects.toThrow("Simulated DB crash during insertOrderItems");

    expect(state.rollbacks).toBe(1);
    expect(state.commits).toBe(0);
    // Không còn khách hàng hay đơn hàng mồ côi nào bị lưu dở dang sau rollback.
    expect(state.customers).toHaveLength(0);
    expect(state.orders).toHaveLength(0);
    expect(state.histories).toHaveLength(0);
  });

  it("hoàn nguyên toàn bộ khi bán tại quầy gặp tranh chấp tồn kho FEFO (BIZ-005)", async () => {
    const { state, service } = createTransactionalMemoryRepos({
      failOnDeductBatch: true,
    });
    const adminUser = makeAuthUser(1, [
      { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
    ]);

    await expect(
      service.createCounterSale({
        authUser: adminUser,
        payload: {
          branch_id: 1,
          is_walk_in: false,
          customer_phone: "0903777666",
          customer_name: "Chị Lan",
          payment_method: "CASH",
          amount_paid_vnd: 18000,
          items: [{ product_id: 1, paid_quantity: 2 }],
        },
      }),
    ).rejects.toThrow(/BIZ-005/);

    expect(state.rollbacks).toBe(1);
    expect(state.orders).toHaveLength(0);
    expect(state.orderItems).toHaveLength(0);
    expect(state.payments).toHaveLength(0);
    expect(state.batches[0].remaining_quantity).toBe(50);
  });
});

describe("TD-018 — order.service shouldMaskCustomerPii theo branch_id từng dòng", () => {
  it("BRANCH_OPS SG + SALE_CSKH BL: che PII dòng SG, không che dòng BL", () => {
    const multiUser = makeAuthUser(20, [
      { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
    ]);
    expect(shouldMaskCustomerPii(multiUser, 1)).toBe(true);
    expect(shouldMaskCustomerPii(multiUser, 2)).toBe(false);
  });
});
