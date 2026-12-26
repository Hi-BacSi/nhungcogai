import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { addDaysToYmd, formatLocalDateYmd } from "../../src/api/lib/date-vn.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-orders-".padEnd(36, "0");

/**
 * Dựng harness in-memory cho UC-37, tuần tự hóa transaction (`withTransaction` xếp hàng)
 * để mô phỏng `FOR UPDATE` trên PostgreSQL thật khi gọi đồng thời `Promise.all`.
 */
async function buildHistoricalOrdersHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const branches = [
    { id: 1, code: "SG", name: "Sài Gòn", address: "12 Nguyễn Trãi, Q1", status: "ACTIVE" },
    { id: 2, code: "BL", name: "Bảo Lộc", address: "Chưa mở", status: "NOT_OPENED" },
  ];

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@local",
        full_name: "Chủ Shop",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.ADMIN, role_name: "Chủ shop", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
        ],
      },
    ],
    [
      "2",
      {
        id: 2,
        username: "sale.sg@local",
        full_name: "Sale SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.SALE_CSKH, role_name: "Sale SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
    [
      "3",
      {
        id: 3,
        username: "bep.sg@local",
        full_name: "Bếp SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.BRANCH_OPS, role_name: "Vận hành SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
    [
      "4",
      {
        id: 4,
        username: "shipper.sg@local",
        full_name: "Shipper SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.SHIPPER, role_name: "Giao hàng SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
    [
      "5",
      {
        id: 5,
        username: "ketoan@local",
        full_name: "Kế toán",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.ACCOUNTANT, role_name: "Kế toán", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextSeqId = 100;

  const state = {
    products: [
      {
        id: 1,
        name: "Sữa chua nếp cẩm",
        unit_sale_price_vnd: 15000,
        unit_ref_cost_vnd: 8000,
        is_loyalty_eligible: true,
        status: "ACTIVE",
      },
    ],
    combos: [
      {
        id: 1,
        product_id: 1,
        name: "Combo 10 tặng 1",
        paid_quantity: 10,
        bonus_quantity: 1,
        combo_price_vnd: 150000,
        is_active: true,
      },
    ],
    batches: [
      {
        id: 1,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-20261220-01",
        remaining_quantity: 50,
        expires_at: new Date(Date.now() + 86400000 * 5).toISOString(),
        unit_actual_cost_vnd: 8000,
      },
    ],
    customers: [
      { id: 10, phone: "0901111001", full_name: "Khách A", loyalty_stamp_count: 2, is_anonymized: false, care_status: "ACTIVE", has_active_monthly_plan: false, care_owner_user_id: 1, primary_branch_id: 1 },
      { id: 11, phone: "0901111002", full_name: "Khách B", loyalty_stamp_count: 4, is_anonymized: false, care_status: "ACTIVE", has_active_monthly_plan: false, care_owner_user_id: 1, primary_branch_id: 1 },
      { id: 12, phone: "0901111003", full_name: "Khách C", loyalty_stamp_count: 2, is_anonymized: false, care_status: "ACTIVE", has_active_monthly_plan: false, care_owner_user_id: 1, primary_branch_id: 1 },
      { id: 13, phone: "0901111004", full_name: "Khách D", loyalty_stamp_count: 3, is_anonymized: false, care_status: "ACTIVE", has_active_monthly_plan: false, care_owner_user_id: 1, primary_branch_id: 1 },
    ],
    openingBalanceCustomerIds: new Set([13]),
    orders: [],
    orderItems: [],
    statusHistories: [],
    allocations: [],
    payments: [],
    loyaltyLedgers: [],
    cashbookEntries: [],
    careReminders: [],
    audits: [],
  };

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
      const rows = isGlobal
        ? branches
        : branches.filter((b) => allowedBranchIds.includes(String(b.id)));
      return { rows, total: rows.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextSeqId++, ...entry, created_at: new Date().toISOString() });
    },
  };

  const productRepository = {
    async listProductOptions() {
      return state.products
        .filter((p) => p.status === "ACTIVE")
        .map((p) => ({
          id: p.id,
          name: p.name,
          unit_sale_price_vnd: p.unit_sale_price_vnd,
          unit_ref_cost_vnd: p.unit_ref_cost_vnd,
          is_loyalty_eligible: p.is_loyalty_eligible,
          combos: state.combos
            .filter((c) => c.product_id === p.id && c.is_active)
            .map((c) => ({
              id: c.id,
              product_id: c.product_id,
              name: c.name,
              paid_quantity: c.paid_quantity,
              bonus_quantity: c.bonus_quantity,
              combo_price_vnd: c.combo_price_vnd,
            })),
        }));
    },
    async findProductsAndCombosByIds({ productIds = [], comboIds = [] }) {
      const productsById = new Map();
      const combosById = new Map();
      for (const id of productIds) {
        const found = state.products.find((p) => p.id === Number(id));
        if (found) productsById.set(String(found.id), found);
      }
      for (const id of comboIds) {
        const found = state.combos.find((c) => c.id === Number(id));
        if (found) combosById.set(String(found.id), found);
      }
      return { productsById, combosById };
    },
  };

  const customerRepository = {
    async findByPhone(phone) {
      return state.customers.find((c) => c.phone === phone) ?? null;
    },
    async findByIdForUpdate(id) {
      return state.customers.find((c) => c.id === Number(id)) ?? null;
    },
    async createCustomer({ phone, fullName, defaultAddress, careOwnerUserId, primaryBranchId, hasPriorDeliveryHistory }) {
      const c = {
        id: nextSeqId++,
        phone,
        full_name: fullName,
        default_address: defaultAddress ?? null,
        care_owner_user_id: careOwnerUserId,
        primary_branch_id: primaryBranchId ?? null,
        has_prior_delivery_history: Boolean(hasPriorDeliveryHistory),
        loyalty_stamp_count: 0,
        is_anonymized: false,
        care_status: "ACTIVE",
        has_active_monthly_plan: false,
      };
      state.customers.push(c);
      return c;
    },
    async updateLoyaltyStampCount(id, stampCount) {
      const c = state.customers.find((item) => item.id === Number(id));
      if (c) c.loyalty_stamp_count = stampCount;
    },
  };

  // Transaction queue tuần tự như PostgreSQL FOR UPDATE.
  let txQueue = Promise.resolve();
  function runSerializedTx(fn) {
    const run = txQueue.then(fn, fn);
    txQueue = run.catch(() => undefined);
    return run;
  }

  const orderRepository = {
    async withTransaction(fn) {
      return runSerializedTx(async () => {
        const snapshot = structuredClone({
          batches: state.batches,
          customers: state.customers,
          openingBalanceCustomerIds: [...state.openingBalanceCustomerIds],
          orders: state.orders,
          orderItems: state.orderItems,
          statusHistories: state.statusHistories,
          allocations: state.allocations,
          payments: state.payments,
          loyaltyLedgers: state.loyaltyLedgers,
          cashbookEntries: state.cashbookEntries,
          careReminders: state.careReminders,
          audits: state.audits,
        });
        try {
          return await fn({ tx: true });
        } catch (err) {
          state.batches = snapshot.batches;
          state.customers = snapshot.customers;
          state.openingBalanceCustomerIds = new Set(snapshot.openingBalanceCustomerIds);
          state.orders = snapshot.orders;
          state.orderItems = snapshot.orderItems;
          state.statusHistories = snapshot.statusHistories;
          state.allocations = snapshot.allocations;
          state.payments = snapshot.payments;
          state.loyaltyLedgers = snapshot.loyaltyLedgers;
          state.cashbookEntries = snapshot.cashbookEntries;
          state.careReminders = snapshot.careReminders;
          state.audits = snapshot.audits;
          throw err;
        }
      });
    },
    async findBranchById(id) {
      return branches.find((b) => b.id === Number(id)) ?? null;
    },
    async hasOpeningBalanceLedger(customerId) {
      return state.openingBalanceCustomerIds.has(Number(customerId)) ||
        state.loyaltyLedgers.some(
          (l) => l.customer_id === Number(customerId) && l.event_type === "OPENING_BALANCE",
        );
    },
    async generateOrderCode(branchCode) {
      return `ORD-${branchCode}-20261222-${String(state.orders.length + 1).padStart(3, "0")}`;
    },
    async insertOrder(payload) {
      const o = {
        id: nextSeqId++,
        order_code: payload.orderCode,
        branch_id: payload.branchId,
        customer_id: payload.customerId ?? null,
        customer_name_snapshot: payload.customerNameSnapshot,
        customer_phone_snapshot: payload.customerPhoneSnapshot ?? null,
        delivery_address_snapshot: payload.deliveryAddressSnapshot ?? null,
        delivery_scheduled_at: payload.deliveryScheduledAt,
        delivery_method: payload.deliveryMethod,
        status: payload.status,
        payment_status: payload.paymentStatus,
        is_historical: Boolean(payload.isHistorical),
        historical_cogs_vnd: payload.historicalCogsVnd ?? null,
        shipping_fee_customer_vnd: payload.shippingFeeCustomerVnd,
        shipping_fee_shop_vnd: payload.shippingFeeShopVnd ?? 0,
        subtotal_vnd: payload.subtotalVnd,
        total_payable_vnd: payload.totalPayableVnd,
        note: payload.note ?? null,
        cancel_reason: null,
      };
      state.orders.push(o);
      return o;
    },
    async insertOrderItems(orderId, lines) {
      return lines.map((l) => {
        const row = {
          id: nextSeqId++,
          order_id: orderId,
          ...l,
          total_quantity: l.paid_quantity + (l.bonus_quantity || 0) + (l.loyalty_bonus_quantity || 0),
        };
        state.orderItems.push(row);
        return row;
      });
    },
    async insertOrderStatusHistory(entry) {
      const h = { id: nextSeqId++, ...entry };
      state.statusHistories.push(h);
      return h;
    },
    async insertOrderPayment(entry) {
      const p = {
        id: nextSeqId++,
        order_id: entry.orderId,
        payment_method: entry.paymentMethod,
        amount_paid_vnd: entry.amountPaidVnd,
        paid_at: entry.paidAt ?? new Date().toISOString(),
        note: entry.note ?? null,
      };
      state.payments.push(p);
      return p;
    },
    async insertLoyaltyLedger(entry) {
      const l = {
        id: nextSeqId++,
        customer_id: entry.customerId,
        order_id: entry.orderId,
        branch_id: entry.branchId,
        event_type: entry.eventType,
        delta_stamps: entry.deltaStamps,
        note: entry.note,
      };
      state.loyaltyLedgers.push(l);
      return l;
    },
    async listLoyaltyLedgersByOrderId(orderId) {
      return state.loyaltyLedgers.filter((l) => l.order_id === Number(orderId));
    },
    async findOrderByIdForUpdate(id) {
      return state.orders.find((o) => o.id === Number(id)) ?? null;
    },
    async listOutboundAllocationsByOrderId(orderId) {
      return state.allocations.filter(
        (a) =>
          a.allocation_type === "OUTBOUND" &&
          state.orderItems.some((i) => i.id === a.order_item_id && i.order_id === Number(orderId)),
      );
    },
    async updateOrderRow(orderId, patch) {
      const o = state.orders.find((item) => item.id === Number(orderId));
      if (!o) return null;
      if (patch.status !== undefined) o.status = patch.status;
      if (patch.cancelReason !== undefined) o.cancel_reason = patch.cancelReason;
      return o;
    },
  };

  const cashbookRepository = {
    async insertCashbookEntry(entry) {
      state.cashbookEntries.push({ id: nextSeqId++, ...entry });
      return entry;
    },
  };

  const careReminderRepository = {
    async lockCustomerCareState(customerId) {
      return state.customers.find((c) => c.id === Number(customerId)) ?? null;
    },
    async findActiveReminderBySourceOrderId(orderId) {
      return state.careReminders.find((r) => r.source_order_id === Number(orderId)) ?? null;
    },
    async sumOrderPaidQuantity(orderId) {
      return state.orderItems
        .filter((i) => i.order_id === Number(orderId))
        .reduce((sum, i) => sum + Number(i.paid_quantity || 0), 0);
    },
    async closePendingRemindersForCustomer(customerId) {
      const closed = [];
      for (const r of state.careReminders) {
        if (r.customer_id === Number(customerId) && r.status === "PENDING") {
          r.status = "SUPERSEDED";
          closed.push(r.id);
        }
      }
      return closed;
    },
    async insertCareReminder(data) {
      const row = {
        id: nextSeqId++,
        branch_id: data.branchId,
        customer_id: data.customerId,
        source_order_id: data.sourceOrderId,
        assigned_sale_user_id: data.assignedSaleUserId,
        paid_box_quantity: data.paidBoxQuantity,
        reminder_days: data.reminderDays,
        due_date: data.dueDate,
        status: "PENDING",
      };
      state.careReminders.push(row);
      return row;
    },
    async linkSupersededReminders(oldIds, newId) {
      for (const r of state.careReminders) {
        if (oldIds.includes(r.id)) r.superseded_by_reminder_id = newId;
      }
    },
  };

  // Mô phỏng đúng ngữ nghĩa CTE hist_cogs của `UC-32` (`report.repository.js`).
  const reportRepository = {
    async findBranchPnlRows({ fromTs, toTs }) {
      const fromMs = Date.parse(fromTs);
      const toMs = Date.parse(toTs);
      const inRange = (iso) => {
        const ms = Date.parse(iso);
        return ms >= fromMs && ms < toMs;
      };
      return branches.map((b) => {
        const revPayments = state.payments.filter((p) => {
          const o = state.orders.find((ord) => ord.id === p.order_id);
          return o && o.branch_id === b.id && o.status !== "CANCELLED" && inRange(p.paid_at);
        });
        const actualRev = revPayments.reduce((s, p) => s + Number(p.amount_paid_vnd || 0), 0);
        const histCogs = state.orders
          .filter(
            (o) =>
              o.branch_id === b.id &&
              o.status !== "CANCELLED" &&
              o.is_historical &&
              state.payments.some((p) => p.order_id === o.id && inRange(p.paid_at)),
          )
          .reduce((s, o) => s + Number(o.historical_cogs_vnd || 0), 0);
        return {
          branch_id: b.id,
          branch_code: b.code,
          branch_name: b.name,
          branch_status: b.status,
          actual_revenue_vnd: actualRev,
          payment_count: revPayments.length,
          cogs_vnd: histCogs,
          allocation_count: 0,
          wastage_cost_vnd: 0,
          loss_count: 0,
          operating_cost_vnd: 0,
          operating_expense_count: 0,
          marketing_cost_vnd: 0,
          marketing_allocation_count: 0,
        };
      });
    },
    async countUncostedBatches() {
      return 0;
    },
    async countActiveBranchesMissingCoreOpex() {
      return 0;
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
    customerRepository,
    orderRepository,
    cashbookRepository,
    careReminderRepository,
    reportRepository,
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

  return { app, state, loginAs };
}

describe("Checklist UC-37 — Nhập tay đơn hàng lịch sử (API Integration)", () => {
  it("TC-143: đơn lịch sử tạo COMPLETED/PAID theo paid_date UTC+7, cộng UC-32 và không đụng FEFO/sổ quỹ", async () => {
    const { app, state, loginAs } = await buildHistoricalOrdersHarness();
    const admin = await loginAs("admin@local");

    const res = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-10",
        payment_method: "CASH",
        delivery_method: "SELF_PICKUP",
        is_walk_in: true,
        historical_cogs_vnd: 30000,
        items: [{ product_id: 1, paid_quantity: 4 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.is_historical).toBe(true);
    expect(res.body.status).toBe("COMPLETED");
    expect(res.body.payment_status).toBe("PAID");
    expect(res.body.historical_cogs_vnd).toBe(30000);
    expect(res.body.total_payable_vnd).toBe(60000);
    expect(res.body.payment.paid_at).toContain("2026-12-10");
    expect(state.batches[0].remaining_quantity).toBe(50);
    expect(state.allocations).toHaveLength(0);
    expect(state.cashbookEntries).toHaveLength(0);
    expect(state.careReminders).toHaveLength(0);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.HISTORICAL_ORDER_CREATED)).toBe(true);

    const pnl = await request(app)
      .get("/api/reports/pnl?from=2026-12-10&to=2026-12-10")
      .set("Cookie", admin);
    expect(pnl.status).toBe(200);
    const sg = pnl.body.branches.SG;
    expect(sg.actual_revenue_vnd).toBe(60000);
    expect(sg.cogs_vnd).toBe(30000);
  });

  it("TC-144: tự tính giá vốn tham chiếu khi bỏ trống và dùng đúng số nhập tay khi truyền", async () => {
    const { app, loginAs } = await buildHistoricalOrdersHarness();
    const admin = await loginAs("admin@local");

    const auto = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-12",
        payment_method: "CASH",
        is_walk_in: true,
        items: [{ product_id: 1, product_combo_id: 1, paid_quantity: 1 }],
      });
    expect(auto.status).toBe(201);
    expect(auto.body.historical_cogs_vnd).toBe(88000); // 11 * 8000

    const manual = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-12",
        payment_method: "CASH",
        is_walk_in: true,
        historical_cogs_vnd: 95000,
        items: [{ product_id: 1, product_combo_id: 1, paid_quantity: 1 }],
      });
    expect(manual.status).toBe(201);
    expect(manual.body.historical_cogs_vnd).toBe(95000);
  });

  it("TC-145: tích điểm có kiểm soát (EARN +1 và cặp EARN + REDEEM khi 4/5 tem)", async () => {
    const { app, state, loginAs } = await buildHistoricalOrdersHarness();
    const admin = await loginAs("admin@local");

    // Ca A: Khách A 2/5 + 5 hũ → 3/5
    const rA = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-15",
        payment_method: "CASH",
        customer_phone: "0901111001",
        customer_name: "Khách A",
        apply_loyalty: true,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(rA.status).toBe(201);
    expect(rA.body.loyalty).toEqual({ applied: true, stamp_count: 3, redeemed: false });
    expect(state.customers.find((c) => c.id === 10).loyalty_stamp_count).toBe(3);

    // Ca B: Khách B 4/5 + 5 hũ → 2 hũ tặng, tem về 0
    const rB = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-15",
        payment_method: "CASH",
        customer_phone: "0901111002",
        customer_name: "Khách B",
        apply_loyalty: true,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(rB.status).toBe(201);
    expect(rB.body.loyalty).toEqual({ applied: true, stamp_count: 0, redeemed: true });
    expect(rB.body.items[0].loyalty_bonus_quantity).toBe(2);
    expect(state.customers.find((c) => c.id === 11).loyalty_stamp_count).toBe(0);

    // Ca C: Khách C 2/5 + 4 hũ → không ghi sổ
    const rC = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-15",
        payment_method: "CASH",
        customer_phone: "0901111003",
        customer_name: "Khách C",
        apply_loyalty: true,
        items: [{ product_id: 1, paid_quantity: 4 }],
      });
    expect(rC.status).toBe(201);
    expect(rC.body.loyalty).toEqual({ applied: false, stamp_count: 2, redeemed: false });
  });

  it("TC-146: khách có OPENING_BALANCE bật apply_loyalty bị 409 BIZ-020, tắt thì lưu 201", async () => {
    const { app, state, loginAs } = await buildHistoricalOrdersHarness();
    const admin = await loginAs("admin@local");
    const ordersBefore = state.orders.length;

    const blocked = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-16",
        payment_method: "CASH",
        customer_phone: "0901111004",
        customer_name: "Khách D",
        apply_loyalty: true,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe("BIZ-020");
    expect(state.orders.length).toBe(ordersBefore);

    const allowed = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-16",
        payment_method: "CASH",
        customer_phone: "0901111004",
        customer_name: "Khách D",
        apply_loyalty: false,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(allowed.status).toBe(201);
    expect(allowed.body.loyalty.applied).toBe(false);
    expect(state.customers.find((c) => c.id === 13).loyalty_stamp_count).toBe(3);
  });

  it("TC-147: tự tạo khách mới theo SĐT, mặc định không tạo nhắc; bật cờ chỉ tạo khi chưa quá hạn", async () => {
    const { app, state, loginAs } = await buildHistoricalOrdersHarness();
    const admin = await loginAs("admin@local");

    // Ca A: SĐT mới INTERNAL_BIKE, không bật nhắc
    const rA = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-10",
        payment_method: "CASH",
        delivery_method: "INTERNAL_BIKE",
        customer_phone: "0901234567",
        customer_name: "Chị Lan Test",
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(rA.status).toBe(201);
    expect(rA.body.customer.created).toBe(true);
    const created = state.customers.find((c) => c.phone === "0901234567");
    expect(created.primary_branch_id).toBe(1);
    expect(created.has_prior_delivery_history).toBe(true);
    expect(state.careReminders).toHaveLength(0);

    // Ca B: đơn gần hôm nay (paid_date = hôm qua, +4 ngày = hôm nay +3 ngày >= hôm nay) bật nhắc → tạo 1 nhắc
    const rB = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: addDaysToYmd(formatLocalDateYmd(), -1),
        payment_method: "CASH",
        delivery_method: "SELF_PICKUP",
        customer_phone: "0901234568",
        customer_name: "Chị Gần",
        apply_loyalty: false,
        create_care_reminder: true,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(rB.status).toBe(201);
    expect(state.careReminders).toHaveLength(1);

    // Ca C: đơn quá cũ (2025-12-01) bật nhắc → không tạo nhắc quá hạn
    const rC = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2025-12-01",
        payment_method: "CASH",
        is_walk_in: false,
        customer_phone: "0901234569",
        customer_name: "Chị Cũ",
        apply_loyalty: false,
        create_care_reminder: true,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(rC.status).toBe(201);
    expect(state.careReminders).toHaveLength(1);
  });

  it("TC-148: hủy đơn lịch sử bắt buộc lý do, hoàn tem, loại khỏi UC-32, không hoàn FEFO/không đảo sổ quỹ", async () => {
    const { app, state, loginAs } = await buildHistoricalOrdersHarness();
    const admin = await loginAs("admin@local");

    const created = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({
        branch_id: 1,
        paid_date: "2026-12-10",
        payment_method: "CASH",
        customer_phone: "0901111001",
        customer_name: "Khách A",
        apply_loyalty: true,
        historical_cogs_vnd: 40000,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(created.status).toBe(201);
    const orderId = created.body.id;

    const noReason = await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set("Cookie", admin)
      .send({ reason: "" });
    expect(noReason.status).toBe(422);
    expect(noReason.body.code).toBe("BIZ-010");

    const cancelled = await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set("Cookie", admin)
      .send({ reason: "Nhập nhầm số hộp từ Notion" });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe("CANCELLED");
    expect(cancelled.body.restocked_quantity).toBe(0);
    expect(cancelled.body.loyalty_reverted).toBe(true);
    expect(state.customers.find((c) => c.id === 10).loyalty_stamp_count).toBe(2);
    expect(state.batches[0].remaining_quantity).toBe(50);
    expect(state.cashbookEntries).toHaveLength(0);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.ORDER_PAID_CANCELLED)).toBe(true);

    const pnl = await request(app)
      .get("/api/reports/pnl?from=2026-12-10&to=2026-12-10")
      .set("Cookie", admin);
    expect(pnl.status).toBe(200);
    expect(pnl.body.branches.SG.actual_revenue_vnd).toBe(0);
    expect(pnl.body.branches.SG.cogs_vnd).toBe(0);
  });

  it("TC-149 + 4 hướng tiêu cực: thiếu trường, vượt biên, Promise.all đúp, 401 & 403 4 vai trò", async () => {
    const { app, state, loginAs } = await buildHistoricalOrdersHarness();
    const admin = await loginAs("admin@local");
    const sale = await loginAs("sale.sg@local");
    const ops = await loginAs("bep.sg@local");
    const shipper = await loginAs("shipper.sg@local");
    const accountant = await loginAs("ketoan@local");

    const validPayload = {
      branch_id: 1,
      paid_date: "2026-12-15",
      payment_method: "CASH",
      is_walk_in: true,
      items: [{ product_id: 1, paid_quantity: 5 }],
    };

    // (1) Bỏ trống trường bắt buộc
    const missingDate = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, paid_date: "" });
    expect(missingDate.status).toBe(400);
    expect(missingDate.body.code).toBe("VAL-001");

    const missingItems = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, items: [] });
    expect(missingItems.status).toBe(400);
    expect(missingItems.body.code).toBe("VAL-001");

    const missingPhone = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, is_walk_in: false, customer_phone: "" });
    expect(missingPhone.status).toBe(400);
    expect(missingPhone.body.code).toBe("VAL-001");

    // (2) Sai kiểu / giá trị biên
    const futureDate = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, paid_date: "2099-12-25" });
    expect(futureDate.status).toBe(422);
    expect(futureDate.body.code).toBe("VAL-004");

    const badPhone = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, is_walk_in: false, customer_phone: "12345", customer_name: "Khách Sai SĐT" });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.code).toBe("VAL-002");

    const negCogs = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, historical_cogs_vnd: -1 });
    expect(negCogs.status).toBe(400);
    expect(negCogs.body.code).toBe("VAL-001");

    const note500 = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, note: "a".repeat(500) });
    expect(note500.status).toBe(201);

    const note501 = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, note: "a".repeat(501) });
    expect(note501.status).toBe(400);
    expect(note501.body.code).toBe("VAL-001");

    // (3) Gửi đúp song song Promise.all tạo 2 đơn + hủy cùng 1 đơn
    const [c1, c2] = await Promise.all([
      request(app).post("/api/orders/historical").set("Cookie", admin).send(validPayload),
      request(app).post("/api/orders/historical").set("Cookie", admin).send(validPayload),
    ]);
    expect([c1.status, c2.status]).toEqual([201, 201]);
    const orderId = c1.body.id;

    const cancelTarget = note500.body.id;
    const [d1, d2] = await Promise.all([
      request(app).post(`/api/orders/${cancelTarget}/cancel`).set("Cookie", admin).send({ reason: "Đúp 1" }),
      request(app).post(`/api/orders/${cancelTarget}/cancel`).set("Cookie", admin).send({ reason: "Đúp 2" }),
    ]);
    expect([d1.status, d2.status].sort((x, y) => x - y)).toEqual([200, 409]);
    const dupErr = d1.status === 409 ? d1 : d2;
    expect(dupErr.body.code).toBe("BIZ-007");

    // (4) 401 & 403 4 vai trò không phải ADMIN + AUTH_DENIED
    const unauth = await request(app).post("/api/orders/historical").send(validPayload);
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe("AUTH-001");

    const deniedBefore = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length;
    for (const cookie of [sale, ops, shipper, accountant]) {
      const res = await request(app).post("/api/orders/historical").set("Cookie", cookie).send(validPayload);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBe(
      deniedBefore + 4,
    );

    // Ngày tương lai & chi nhánh NOT_OPENED (TC-149 Ca B/C)
    const blRes = await request(app)
      .post("/api/orders/historical")
      .set("Cookie", admin)
      .send({ ...validPayload, branch_id: 2 });
    expect(blRes.status).toBe(409);
    expect(blRes.body.code).toBe("BIZ-003");
    expect(orderId).toBeDefined();
  });
});
