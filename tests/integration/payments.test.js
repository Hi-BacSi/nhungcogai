import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-payments-".padEnd(36, "0");

/**
 * Dựng môi trường in-memory cho UC-16.
 *
 * Transaction được xếp hàng tuần tự (`runSerializedTx`) để mô phỏng đúng hành vi
 * `SELECT ... FOR UPDATE` trên PostgreSQL thật: 2 request song song cho cùng 1 đơn
 * thì request sau chỉ đọc được trạng thái sau khi request trước COMMIT.
 */
async function buildPaymentsHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);
  const nowIso = new Date().toISOString();

  const branches = [
    { id: 1, code: "SG", name: "Sài Gòn", address: "12 Nguyễn Trãi, Q1", status: "ACTIVE" },
    { id: 2, code: "BL", name: "Bảo Lộc", address: "Chưa mở", status: "NOT_OPENED" },
  ];

  const users = new Map([
    ["1", { id: 1, username: "admin@local", full_name: "Chủ Shop", assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }] }],
    ["2", { id: 2, username: "sale.sg@local", full_name: "Sale SG", assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["3", { id: 3, username: "bep.sg@local", full_name: "Bếp SG", assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["4", { id: 4, username: "shipper.sg@local", full_name: "Shipper SG", assignments: [{ role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["5", { id: 5, username: "ketoan@local", full_name: "Kế toán", assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }] }],
    ["8", { id: 8, username: "bep.bl@local", full_name: "Bếp BL", assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 }] }],
    ["9", { id: 9, username: "shipper2.sg@local", full_name: "Shipper Phụ SG", assignments: [{ role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    [
      "10",
      {
        id: 10,
        username: "pos.sg@local",
        full_name: "POS SG",
        assignments: [
          { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
          { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
  ]);
  for (const user of users.values()) {
    Object.assign(user, {
      password_hash: passwordHash,
      is_active: true,
      failed_login_attempts: 0,
      locked_until_at: null,
    });
  }

  const sessions = new Map();
  let nextSessionId = 1;
  let nextSeqId = 5000;

  const customers = [
    { id: 1, phone: "0909444555", full_name: "Chị Hương", loyalty_stamp_count: 2, default_address: "27 Lê Văn Sỹ, Q. Phú Nhuận", care_owner_user_id: 2 },
    { id: 2, phone: "0901234567", full_name: "Chị Lan", loyalty_stamp_count: 1, default_address: "42 Võ Văn Tần, Q.3", care_owner_user_id: 2 },
    { id: 3, phone: "0908765432", full_name: "Anh Minh", loyalty_stamp_count: 0, default_address: "88 CMT8, Q.10", care_owner_user_id: 2 },
    { id: 4, phone: "0903111222", full_name: "Chị Thảo", loyalty_stamp_count: 4, default_address: "15 Nguyễn Thị Minh Khai, Q.1", care_owner_user_id: 2 },
    { id: 5, phone: "0905111222", full_name: "Chị E8", loyalty_stamp_count: 3, default_address: "9 Pasteur, Q.1", care_owner_user_id: 2 },
    { id: 6, phone: "0906111222", full_name: "Chị Thường", loyalty_stamp_count: 2, default_address: "7 Điện Biên Phủ, Q.1", care_owner_user_id: 2 },
  ];

  function makeOrder(id, overrides = {}) {
    return {
      id,
      order_code: `ORD-SG-20261218-${String(id).padStart(3, "0")}`,
      branch_id: 1,
      branch_code: "SG",
      customer_id: 1,
      created_by_user_id: 2,
      assigned_picker_user_id: 3,
      assigned_shipper_user_id: 4,
      customer_name_snapshot: "Chị Hương",
      customer_phone_snapshot: "0909444555",
      delivery_address_snapshot: "27 Lê Văn Sỹ, Q. Phú Nhuận",
      delivery_scheduled_at: nowIso,
      delivery_method: "INTERNAL_BIKE",
      status: "DELIVERING",
      payment_status: "UNPAID",
      is_first_order_freeship: false,
      is_freeship_overridden: false,
      freeship_override_reason: null,
      shipping_fee_customer_vnd: 20000,
      shipping_fee_shop_vnd: 0,
      subtotal_vnd: 45000,
      total_payable_vnd: 65000,
      note: null,
      cancel_reason: null,
      created_at: nowIso,
      updated_at: nowIso,
      ...overrides,
    };
  }

  function makeItem(id, orderId, paid, overrides = {}) {
    return {
      id,
      order_id: orderId,
      product_id: 1,
      product_combo_id: null,
      product_name_snapshot: "Sữa chua nếp cẩm",
      paid_quantity: paid,
      bonus_quantity: 0,
      loyalty_bonus_quantity: 0,
      total_quantity: paid,
      unit_sale_price_vnd: 9000,
      unit_ref_cost_vnd: 4500,
      line_total_vnd: paid * 9000,
      is_loyalty_eligible: true,
      deleted_at: null,
      ...overrides,
    };
  }

  const state = {
    orders: [
      makeOrder(4),
      makeOrder(5, { status: "READY_FOR_DELIVERY", customer_id: 3 }),
      makeOrder(6, {
        status: "READY_FOR_DELIVERY",
        delivery_method: "SELF_PICKUP",
        delivery_address_snapshot: null,
        assigned_shipper_user_id: null,
        customer_id: 2,
        customer_name_snapshot: "Chị Lan",
        customer_phone_snapshot: "0901234567",
        subtotal_vnd: 90000,
        total_payable_vnd: 90000,
        shipping_fee_customer_vnd: 0,
      }),
      makeOrder(7, {
        branch_id: 2,
        branch_code: "BL",
        order_code: "ORD-BL-20261218-007",
        status: "READY_FOR_DELIVERY",
        delivery_method: "SELF_PICKUP",
        delivery_address_snapshot: null,
        assigned_shipper_user_id: null,
        customer_id: 2,
      }),
      makeOrder(8, {
        customer_id: 3,
        customer_name_snapshot: "Anh Minh",
        customer_phone_snapshot: "0908765432",
        subtotal_vnd: 180000,
        total_payable_vnd: 180000,
      }),
      makeOrder(9, {
        customer_id: 3,
        subtotal_vnd: 36000,
        total_payable_vnd: 36000,
      }),
      makeOrder(10, {
        status: "READY_FOR_DELIVERY",
        delivery_method: "SELF_PICKUP",
        delivery_address_snapshot: null,
        assigned_shipper_user_id: null,
        customer_id: 4,
        customer_name_snapshot: "Chị Thảo",
        customer_phone_snapshot: "0903111222",
      }),
      makeOrder(11, { status: "COMPLETED", payment_status: "PAID" }),
      makeOrder(12, {
        status: "READY_FOR_DELIVERY",
        delivery_method: "SELF_PICKUP",
        delivery_address_snapshot: null,
        assigned_shipper_user_id: null,
        customer_id: null,
        customer_name_snapshot: "Khách vãng lai mua tại quầy",
        customer_phone_snapshot: null,
      }),
      makeOrder(13, {
        status: "READY_FOR_DELIVERY",
        delivery_method: "SELF_PICKUP",
        delivery_address_snapshot: null,
        assigned_shipper_user_id: null,
        customer_id: 6,
        customer_name_snapshot: "Chị Thường",
        customer_phone_snapshot: "0906111222",
        subtotal_vnd: 0,
        total_payable_vnd: 0,
        shipping_fee_customer_vnd: 0,
      }),
      makeOrder(14, {
        customer_id: 2,
        customer_name_snapshot: "Chị Lan",
        customer_phone_snapshot: "0901234567",
      }),
      makeOrder(16, {
        customer_id: 5,
        customer_name_snapshot: "Chị E8",
        customer_phone_snapshot: "0905111222",
      }),
      makeOrder(17, {
        customer_id: 5,
        customer_name_snapshot: "Chị E8",
        customer_phone_snapshot: "0905111222",
        subtotal_vnd: 36000,
        total_payable_vnd: 36000,
      }),
      makeOrder(18, {
        customer_id: 6,
        customer_name_snapshot: "Chị Thường",
        customer_phone_snapshot: "0906111222",
      }),
      makeOrder(19, {
        customer_id: 4,
        customer_name_snapshot: "Chị Thảo",
        customer_phone_snapshot: "0903111222",
      }),
      makeOrder(20, {
        status: "READY_FOR_DELIVERY",
        delivery_method: "SELF_PICKUP",
        delivery_address_snapshot: null,
        assigned_shipper_user_id: null,
        customer_id: 4,
        customer_name_snapshot: "Chị Thảo",
        customer_phone_snapshot: "0903111222",
      }),
    ],
    orderItems: [
      makeItem(4001, 4, 5),
      makeItem(4002, 5, 5),
      makeItem(4003, 6, 10, { bonus_quantity: 1, total_quantity: 11 }),
      makeItem(4004, 7, 5),
      makeItem(4005, 8, 20, { bonus_quantity: 3, total_quantity: 23 }),
      makeItem(4006, 9, 4),
      makeItem(4007, 10, 5, { loyalty_bonus_quantity: 2, total_quantity: 7 }),
      makeItem(4008, 11, 5),
      makeItem(4009, 12, 4),
      makeItem(4010, 13, 5),
      makeItem(4011, 14, 20, { product_id: 2, is_loyalty_eligible: false, unit_sale_price_vnd: 12000 }),
      makeItem(4012, 16, 5, { loyalty_bonus_quantity: 2, total_quantity: 7 }),
      makeItem(4013, 17, 4, { loyalty_bonus_quantity: 2, total_quantity: 6 }),
      makeItem(4014, 18, 5),
      makeItem(4015, 19, 5, { loyalty_bonus_quantity: 2, total_quantity: 7 }),
      makeItem(4016, 20, 5),
    ],
    payments: [],
    statusHistories: [],
    ledgers: [],
    audits: [],
    batches: [
      { id: 105, batch_code: "SG-20261218-01", branch_id: 1, remaining_quantity: 43, initial_quantity: 64, unit_actual_cost_vnd: 4063, expires_at: new Date(Date.now() + 9 * 86400000).toISOString() },
    ],
    allocations: [],
  };

  // --- Transaction xếp hàng tuần tự + rollback snapshot (mô phỏng PG) ---
  let txTail = Promise.resolve();
  function runSerializedTx(fn) {
    const next = txTail.then(async () => {
      const snapshot = structuredClone({
        orders: state.orders,
        customers: state.customers,
        payments: state.payments,
        statusHistories: state.statusHistories,
        ledgers: state.ledgers,
        batches: state.batches,
        allocations: state.allocations,
      });
      try {
        return await fn({ tx: true });
      } catch (err) {
        state.orders = snapshot.orders;
        state.customers = snapshot.customers;
        state.payments = snapshot.payments;
        state.statusHistories = snapshot.statusHistories;
        state.ledgers = snapshot.ledgers;
        state.batches = snapshot.batches;
        state.allocations = snapshot.allocations;
        throw err;
      }
    });
    txTail = next.catch(() => {});
    return next;
  }

  const authRepository = {
    async findUserByUsername(username) {
      return [...users.values()].find((u) => u.username === username) ?? null;
    },
    async findUserById(id) {
      return users.get(String(id)) ?? null;
    },
    async findActiveAssignmentsByUserId(id) {
      return users.get(String(id))?.assignments ?? [];
    },
    async resetFailedLogin() {},
    async incrementFailedLogin() {},
    async createSession({ userId, tokenHash, expiresAt }) {
      const s = { id: nextSessionId++, user_id: userId, token_hash: tokenHash, expires_at: expiresAt, revoked_at: null, created_at: new Date() };
      sessions.set(String(s.id), s);
      return s;
    },
    async findSessionById(id) {
      return sessions.get(String(id)) ?? null;
    },
    async findSessionByTokenHash(h) {
      return [...sessions.values()].find((s) => s.token_hash === h) ?? null;
    },
  };

  const branchRepository = {
    async listBranches({ isGlobal, allowedBranchIds }) {
      const rows = isGlobal ? branches : branches.filter((b) => allowedBranchIds.includes(String(b.id)));
      return { rows, total: rows.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextSeqId++, ...entry, created_at: new Date().toISOString() });
    },
  };

  const customerRepository = {
    async searchCustomers() {
      return [];
    },
    async findByPhone(phone) {
      return customers.find((c) => c.phone === phone) ?? null;
    },
    async findByIdForUpdate(id) {
      return customers.find((c) => Number(c.id) === Number(id)) ?? null;
    },
    async createCustomer() {
      throw new Error("Không dùng trong test UC-16");
    },
    async updateCustomerProfile() {
      return null;
    },
    async updateLoyaltyStampCount(id, stampCount) {
      const c = customers.find((item) => Number(item.id) === Number(id));
      if (c) c.loyalty_stamp_count = stampCount;
    },
  };

  function findOrder(id) {
    return state.orders.find((o) => Number(o.id) === Number(id)) ?? null;
  }

  const orderRepository = {
    withTransaction: runSerializedTx,
    async findOrderByIdForUpdate(id) {
      const order = findOrder(id);
      return order ? { ...order } : null;
    },
    async updateOrderRow(orderId, patch) {
      const order = findOrder(orderId);
      if (!order) return null;
      if (patch.status !== undefined) order.status = patch.status;
      if (patch.cancelReason !== undefined) order.cancel_reason = patch.cancelReason;
      order.updated_at = new Date().toISOString();
      return order;
    },
    async insertOrderStatusHistory(entry) {
      const saved = { id: nextSeqId++, ...entry, changed_at: new Date().toISOString() };
      state.statusHistories.push(saved);
      return saved;
    },
    async listOutboundAllocationsByOrderId(orderId) {
      return state.allocations.filter(
        (a) =>
          a.allocation_type === "OUTBOUND" &&
          state.orderItems.some((i) => i.id === a.order_item_id && i.order_id === Number(orderId)),
      );
    },
    async restockBatchQuantity(batchId, quantity) {
      const batch = state.batches.find((b) => Number(b.id) === Number(batchId));
      if (batch) batch.remaining_quantity += quantity;
    },
    async insertBatchAllocation(entry) {
      const saved = { id: nextSeqId++, ...entry, allocated_at: new Date().toISOString() };
      state.allocations.push(saved);
      return saved;
    },
    async listLoyaltyLedgersByOrderId(orderId) {
      return state.ledgers.filter((l) => Number(l.order_id) === Number(orderId));
    },
    async insertLoyaltyLedger(entry) {
      const saved = {
        id: nextSeqId++,
        customer_id: entry.customerId,
        order_id: entry.orderId,
        branch_id: entry.branchId,
        created_by_user_id: entry.createdByUserId,
        event_type: entry.eventType,
        delta_stamps: entry.deltaStamps,
        note: entry.note ?? null,
      };
      state.ledgers.push(saved);
      return saved;
    },
  };

  const paymentRepository = {
    withTransaction: runSerializedTx,
    async findOrderByIdForUpdate(id) {
      const order = findOrder(id);
      return order ? { ...order } : null;
    },
    async findActivePaymentByOrderId(orderId) {
      return state.payments.find((p) => Number(p.order_id) === Number(orderId)) ?? null;
    },
    async findOrderItemsWithLoyaltyFlag(orderId) {
      return state.orderItems.filter(
        (i) => Number(i.order_id) === Number(orderId) && !i.deleted_at,
      );
    },
    async insertOrderPayment({ orderId, collectedByUserId, paymentMethod, amountPaidVnd, note = null }) {
      if (state.payments.some((p) => Number(p.order_id) === Number(orderId))) {
        throw Object.assign(new Error("duplicate key value violates unique constraint"), {
          code: "23505",
        });
      }
      const row = {
        id: nextSeqId++,
        order_id: Number(orderId),
        collected_by_user_id: collectedByUserId,
        payment_method: paymentMethod,
        amount_paid_vnd: amountPaidVnd,
        paid_at: new Date().toISOString(),
        note,
      };
      state.payments.push(row);
      return row;
    },
    async updateOrderPaidCompleted(orderId) {
      const order = findOrder(orderId);
      order.payment_status = "PAID";
      order.status = "COMPLETED";
      order.updated_at = new Date().toISOString();
      return { id: order.id, status: order.status, payment_status: order.payment_status };
    },
    async insertOrderStatusHistory(entry) {
      const saved = { id: nextSeqId++, ...entry, changed_at: new Date().toISOString() };
      state.statusHistories.push(saved);
      return saved;
    },
    async insertLoyaltyLedgersMulti(entries) {
      const saved = entries.map((e) => ({
        id: nextSeqId++,
        customer_id: e.customerId,
        order_id: e.orderId,
        branch_id: e.branchId,
        event_type: e.eventType,
        delta_stamps: e.deltaStamps,
        note: e.note,
      }));
      state.ledgers.push(...saved);
      return saved;
    },
  };

  const productRepository = {
    async listProductOptions() {
      return [];
    },
    async findProductsAndCombosByIds() {
      return { productsById: new Map(), combosById: new Map() };
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
    customerRepository,
    orderRepository,
    paymentRepository,
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
  });

  async function loginAs(username) {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username, password: "MatKhauTest@123" });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"];
  }

  return { app, state, customers, loginAs };
}

const PAY_URL = (id) => `/api/orders/${id}/payments`;

describe("Checklist UC-16 · API thu tiền POST /api/orders/:id/payments (Integration)", () => {
  it("TC-65: Shipper SG thu 65.000 đ chuyển khoản cho đơn Chị Hương 2/5 → 201, PAID/COMPLETED, thẻ 3/5", async () => {
    const { app, state, customers, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    const res = await request(app)
      .post(PAY_URL(4))
      .set("Cookie", shipper)
      .send({ payment_method: "BANK_TRANSFER", amount_paid_vnd: 65000 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: 4,
      payment_status: "PAID",
      status: "COMPLETED",
      payment: { method: "BANK_TRANSFER", amount_paid_vnd: 65000, note: null },
      loyalty: { stamp_count: 3, redeemed: false },
    });
    expect(state.payments).toHaveLength(1);
    expect(state.ledgers.map((l) => [l.event_type, l.delta_stamps])).toEqual([["EARN", 1]]);
    expect(customers.find((c) => c.id === 1).loyalty_stamp_count).toBe(3);
    expect(state.statusHistories[0]).toMatchObject({
      fromStatus: "DELIVERING",
      toStatus: "COMPLETED",
    });
  });

  it("Ca chặn sai trình tự: đơn INTERNAL_BIKE còn READY_FOR_DELIVERY → 409 BIZ-007, không ghi gì", async () => {
    const { app, state, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    const res = await request(app)
      .post(PAY_URL(5))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 45000 });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("BIZ-007");
    expect(state.payments).toHaveLength(0);
    expect(state.ledgers).toHaveLength(0);
  });

  it("TC-69: bep.sg thu đơn SELF_PICKUP SG 90.000 đ → 201 thẻ 1/5→2/5; cố thu đơn SELF_PICKUP BL → 403 AUTH-002", async () => {
    const { app, customers, loginAs } = await buildPaymentsHarness();
    const bep = await loginAs("bep.sg@local");

    const ok = await request(app)
      .post(PAY_URL(6))
      .set("Cookie", bep)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });
    expect(ok.status).toBe(201);
    expect(ok.body.loyalty).toEqual({ stamp_count: 2, redeemed: false });
    expect(customers.find((c) => c.id === 2).loyalty_stamp_count).toBe(2);

    const cross = await request(app)
      .post(PAY_URL(7))
      .set("Cookie", bep)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(cross.status).toBe(403);
    expect(cross.body.code).toBe("AUTH-002");
  });

  it("TC-69b & E7: combo 20 chỉ +1 tem, đơn 4 hũ 0 tem, sản phẩm không đủ điều kiện 0 tem", async () => {
    const { app, customers, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    const combo20 = await request(app)
      .post(PAY_URL(8))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 180000 });
    expect(combo20.status).toBe(201);
    expect(combo20.body.loyalty).toEqual({ stamp_count: 1, redeemed: false });
    expect(customers.find((c) => c.id === 3).loyalty_stamp_count).toBe(1);

    const four = await request(app)
      .post(PAY_URL(9))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 36000 });
    expect(four.status).toBe(201);
    expect(four.body.loyalty).toEqual({ stamp_count: 1, redeemed: false });

    const ineligible = await request(app)
      .post(PAY_URL(14))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 240000 });
    expect(ineligible.status).toBe(201);
    expect(ineligible.body.loyalty).toEqual({ stamp_count: 1, redeemed: false });
    expect(customers.find((c) => c.id === 2).loyalty_stamp_count).toBe(1);
  });

  it("TC-69d: đơn thứ 5 của Chị Thảo 4/5 → cặp EARN (+1)/REDEEM (-5), thẻ về 0/5, redeemed = true", async () => {
    const { app, state, customers, loginAs } = await buildPaymentsHarness();
    const bep = await loginAs("bep.sg@local");

    const res = await request(app)
      .post(PAY_URL(10))
      .set("Cookie", bep)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });

    expect(res.status).toBe(201);
    expect(res.body.loyalty).toEqual({ stamp_count: 0, redeemed: true });
    expect(state.ledgers.map((l) => [l.event_type, l.delta_stamps])).toEqual([
      ["EARN", 1],
      ["REDEEM", -5],
    ]);
    expect(customers.find((c) => c.id === 4).loyalty_stamp_count).toBe(0);
    expect(
      state.audits.some((a) => a.actionType === AUDIT_ACTIONS.LOYALTY_REDEEMED),
    ).toBe(true);
  });

  it("E8a & E8b: đơn thứ 5 mất điều kiện → vẫn ghi cảnh báo E8 vào audit_logs, không ghi REDEEM", async () => {
    const { app, state, customers, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    // E8a: thẻ đang 3/5 + đơn 5 hũ gắn hộp tặng → chỉ EARN (+1) lên 4/5.
    const e8a = await request(app)
      .post(PAY_URL(16))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(e8a.status).toBe(201);
    expect(e8a.body.loyalty).toEqual({ stamp_count: 4, redeemed: false });
    const auditE8a = state.audits.find((a) => a.actionType === AUDIT_ACTIONS.LOYALTY_EARNED && a.afterValue?.e8_redeem_skipped);
    expect(auditE8a).toBeTruthy();

    // E8b: đơn bị sửa còn 4 hũ trả tiền → 0 dòng sổ cái, ghi LOYALTY_REVERT_CLAMPED.
    const e8b = await request(app)
      .post(PAY_URL(17))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 36000 });
    expect(e8b.status).toBe(201);
    expect(e8b.body.loyalty).toEqual({ stamp_count: 4, redeemed: false });
    expect(
      state.audits.some((a) => a.actionType === AUDIT_ACTIONS.LOYALTY_REVERT_CLAMPED),
    ).toBe(true);
    expect(customers.find((c) => c.id === 5).loyalty_stamp_count).toBe(4);
  });

  it("E3/TC-68: đơn đã PAID → 409 BIZ-008, không phát sinh thêm dòng quỹ", async () => {
    const { app, state, loginAs } = await buildPaymentsHarness();
    const admin = await loginAs("admin@local");

    const res = await request(app)
      .post(PAY_URL(11))
      .set("Cookie", admin)
      .send({ payment_method: "CASH", amount_paid_vnd: 69000 });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("BIZ-008");
    expect(state.payments).toHaveLength(0);
    expect(state.ledgers).toHaveLength(0);
  });

  it("E4: thực thu khác dự kiến (83.000 đ kèm ghi chú) → ghi đúng số thực thu, giữ nguyên total_payable_vnd", async () => {
    const { app, state, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    const res = await request(app)
      .post(PAY_URL(4))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 83000, note: "  Mua thêm 2 hộp  " });

    expect(res.status).toBe(201);
    expect(res.body.payment.amount_paid_vnd).toBe(83000);
    expect(res.body.payment.note).toBe("Mua thêm 2 hộp");
    expect(state.orders.find((o) => o.id === 4).total_payable_vnd).toBe(65000);
  });

  it("E5: gói tháng đã trả trước (0 VND) vẫn chốt PAID/COMPLETED", async () => {
    const { app, loginAs } = await buildPaymentsHarness();
    const bep = await loginAs("bep.sg@local");

    const res = await request(app)
      .post(PAY_URL(13))
      .set("Cookie", bep)
      .send({ payment_method: "BANK_TRANSFER", amount_paid_vnd: 0 });

    expect(res.status).toBe(201);
    expect(res.body.payment.amount_paid_vnd).toBe(0);
    expect(res.body.payment_status).toBe("PAID");
    expect(res.body.status).toBe("COMPLETED");
  });

  it("Khách vãng lai (customer_id = null) → 201, loyalty 0/5, không ghi sổ cái", async () => {
    const { app, state, loginAs } = await buildPaymentsHarness();
    const bep = await loginAs("bep.sg@local");

    const res = await request(app)
      .post(PAY_URL(12))
      .set("Cookie", bep)
      .send({ payment_method: "CASH", amount_paid_vnd: 36000 });

    expect(res.status).toBe(201);
    expect(res.body.loyalty).toEqual({ stamp_count: 0, redeemed: false });
    expect(state.ledgers).toHaveLength(0);
  });

  it("Hướng 1: thiếu trường/sai kiểu/trường lạ → 400 VAL-001; amount_paid_vnd = -1 → 422 VAL-003", async () => {
    const { app, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    const badBodies = [
      { amount_paid_vnd: 65000 },
      { payment_method: "CASH" },
      { payment_method: "CASH", amount_paid_vnd: "abc" },
      { payment_method: "CASH", amount_paid_vnd: 65000.5 },
      { payment_method: "MOMO", amount_paid_vnd: 65000 },
      { payment_method: "CASH", amount_paid_vnd: 65000, unknown_field: 1 },
    ];
    for (const body of badBodies) {
      const res = await request(app).post(PAY_URL(4)).set("Cookie", shipper).send(body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VAL-001");
    }

    const negative = await request(app)
      .post(PAY_URL(4))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: -1 });
    expect(negative.status).toBe(422);
    expect(negative.body.code).toBe("VAL-003");
  });

  it("Hướng 2: :id rác & note > 500 ký tự → 400 VAL-001; :id không tồn tại → 404 APP-002", async () => {
    const { app, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    for (const badId of ["abc", "0", "-1"]) {
      const res = await request(app)
        .post(PAY_URL(badId))
        .set("Cookie", shipper)
        .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VAL-001");
    }

    const longNote = await request(app)
      .post(PAY_URL(4))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000, note: "x".repeat(501) });
    expect(longNote.status).toBe(400);
    expect(longNote.body.code).toBe("VAL-001");

    const missing = await request(app)
      .post(PAY_URL(999999))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe("APP-002");
  });

  it("Hướng 3: 2 request song song (Promise.all) cho cùng đơn → 1×201 + 1×409 BIZ-008, chỉ 1 dòng quỹ & 1 lần cộng tem", async () => {
    const { app, state, customers, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");

    const [r1, r2] = await Promise.all([
      request(app).post(PAY_URL(4)).set("Cookie", shipper).send({ payment_method: "CASH", amount_paid_vnd: 65000 }),
      request(app).post(PAY_URL(4)).set("Cookie", shipper).send({ payment_method: "CASH", amount_paid_vnd: 65000 }),
    ]);

    expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([201, 409]);
    const loser = r1.status === 409 ? r1 : r2;
    expect(loser.body.code).toBe("BIZ-008");

    expect(state.payments).toHaveLength(1);
    expect(state.ledgers.filter((l) => l.event_type === "EARN")).toHaveLength(1);
    expect(
      state.statusHistories.filter((h) => h.toStatus === "COMPLETED"),
    ).toHaveLength(1);
    expect(customers.find((c) => c.id === 1).loyalty_stamp_count).toBe(3);
  });

  it("Hướng 4: 401 AUTH-001 khi chưa đăng nhập", async () => {
    const { app } = await buildPaymentsHarness();
    const res = await request(app)
      .post(PAY_URL(4))
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("AUTH-001");
  });

  it("Hướng 4: SALE_CSKH & ACCOUNTANT → 403 AUTH-002 + audit AUTH_DENIED, đơn giữ UNPAID", async () => {
    const { app, state, loginAs } = await buildPaymentsHarness();
    const sale = await loginAs("sale.sg@local");
    const keToan = await loginAs("ketoan@local");

    const auditsBefore = state.audits.length;
    for (const cookie of [sale, keToan]) {
      const res = await request(app)
        .post(PAY_URL(4))
        .set("Cookie", cookie)
        .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    expect(
      state.audits
        .slice(auditsBefore)
        .filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length,
    ).toBeGreaterThanOrEqual(2);
    expect(state.orders.find((o) => o.id === 4).payment_status).toBe("UNPAID");
  });

  it("Hướng 4: Shipper không được phân công, BRANCH_OPS đơn INTERNAL_BIKE, BRANCH_OPS chéo chi nhánh → 403 AUTH-002 + audit", async () => {
    const { app, state, loginAs } = await buildPaymentsHarness();
    const shipper2 = await loginAs("shipper2.sg@local");
    const bepSg = await loginAs("bep.sg@local");
    const bepBl = await loginAs("bep.bl@local");

    const cases = [
      { cookie: shipper2, orderId: 4, body: { payment_method: "CASH", amount_paid_vnd: 65000 } },
      { cookie: bepSg, orderId: 4, body: { payment_method: "CASH", amount_paid_vnd: 65000 } },
      { cookie: bepBl, orderId: 6, body: { payment_method: "CASH", amount_paid_vnd: 90000 } },
    ];

    const auditsBefore = state.audits.length;
    for (const item of cases) {
      const res = await request(app)
        .post(PAY_URL(item.orderId))
        .set("Cookie", item.cookie)
        .send(item.body);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    expect(
      state.audits
        .slice(auditsBefore)
        .filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length,
    ).toBeGreaterThanOrEqual(cases.length);

    expect(state.payments).toHaveLength(0);
    expect(state.orders.find((o) => o.id === 6).payment_status).toBe("UNPAID");
  });

  it("Multi-role OR: pos.sg (SALE_CSKH + BRANCH_OPS SG) thu được SELF_PICKUP SG, bị chặn INTERNAL_BIKE SG & SELF_PICKUP BL", async () => {
    const { app, loginAs } = await buildPaymentsHarness();
    const pos = await loginAs("pos.sg@local");

    const ok = await request(app)
      .post(PAY_URL(6))
      .set("Cookie", pos)
      .send({ payment_method: "CASH", amount_paid_vnd: 90000 });
    expect(ok.status).toBe(201);

    const bike = await request(app)
      .post(PAY_URL(4))
      .set("Cookie", pos)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(bike.status).toBe(403);
    expect(bike.body.code).toBe("AUTH-002");

    const crossBranch = await request(app)
      .post(PAY_URL(7))
      .set("Cookie", pos)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(crossBranch.status).toBe(403);
    expect(crossBranch.body.code).toBe("AUTH-002");
  });

  it("Liên thông TC-69c: thu tiền đơn thường (2/5→3/5) rồi Admin hủy đơn → EARN_REVERT (-1) về 2/5", async () => {
    const { app, state, customers, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");
    const admin = await loginAs("admin@local");

    const pay = await request(app)
      .post(PAY_URL(18))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(pay.status).toBe(201);
    expect(customers.find((c) => c.id === 6).loyalty_stamp_count).toBe(3);

    const cancel = await request(app)
      .post("/api/orders/18/cancel")
      .set("Cookie", admin)
      .send({ reason: "Khách báo hủy sau khi thu tiền" });

    expect(cancel.status).toBe(200);
    expect(cancel.body).toMatchObject({ status: "CANCELLED", loyalty_reverted: true });
    expect(customers.find((c) => c.id === 6).loyalty_stamp_count).toBe(2);
    expect(
      state.ledgers.filter((l) => l.order_id === 18).map((l) => [l.event_type, l.delta_stamps]),
    ).toEqual([
      ["EARN", 1],
      ["EARN_REVERT", -1],
    ]);
  });

  it("Liên thông TC-69e: thu đơn thứ 5 (0/5, EARN+1/REDEEM-5) rồi Admin hủy → REDEEM_REVERT (+5) + EARN_REVERT (-1) về 4/5", async () => {
    const { app, state, customers, loginAs } = await buildPaymentsHarness();
    const shipper = await loginAs("shipper.sg@local");
    const admin = await loginAs("admin@local");

    const pay = await request(app)
      .post(PAY_URL(19))
      .set("Cookie", shipper)
      .send({ payment_method: "CASH", amount_paid_vnd: 65000 });
    expect(pay.status).toBe(201);
    expect(pay.body.loyalty).toEqual({ stamp_count: 0, redeemed: true });

    const cancel = await request(app)
      .post("/api/orders/19/cancel")
      .set("Cookie", admin)
      .send({ reason: "Hủy đơn thứ 5 để hoàn thưởng" });

    expect(cancel.status).toBe(200);
    expect(customers.find((c) => c.id === 4).loyalty_stamp_count).toBe(4);
    expect(
      state.ledgers.filter((l) => l.order_id === 19).map((l) => [l.event_type, l.delta_stamps]),
    ).toEqual([
      ["EARN", 1],
      ["REDEEM", -5],
      ["REDEEM_REVERT", 5],
      ["EARN_REVERT", -1],
    ]);
  });

  it("Liên thông: hủy đơn thứ 5 TRƯỚC khi thu tiền → thẻ giữ 4/5 và 0 dòng sổ cái", async () => {
    const { app, state, customers, loginAs } = await buildPaymentsHarness();
    const admin = await loginAs("admin@local");

    const cancel = await request(app)
      .post("/api/orders/20/cancel")
      .set("Cookie", admin)
      .send({ reason: "Khách đổi ý trước khi tới lấy" });

    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe("CANCELLED");
    expect(customers.find((c) => c.id === 4).loyalty_stamp_count).toBe(4);
    expect(state.ledgers.filter((l) => l.order_id === 20)).toHaveLength(0);
  });

  it("OpenAPI `/docs.json`: có path /api/orders/{id}/payments với x-error-codes khớp docs/api.md Mục 2.7", async () => {
    const { app } = await buildPaymentsHarness();
    const docs = await request(app).get("/docs.json");
    expect(docs.status).toBe(200);

    const path = docs.body.paths["/api/orders/{id}/payments"];
    expect(path).toBeTruthy();
    const post = path.post;
    expect(post).toBeTruthy();
    expect(Object.keys(post.responses).sort()).toEqual(
      ["201", "400", "401", "403", "404", "409", "422"].sort(),
    );
    expect([...post["x-error-codes"]].sort()).toEqual(
      ["VAL-001", "AUTH-001", "AUTH-002", "APP-002", "BIZ-007", "BIZ-008", "VAL-003"].sort(),
    );
  });
});