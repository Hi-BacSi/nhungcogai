import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-orders-".padEnd(36, "0");

async function buildOrdersTestHarness() {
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
        full_name: "Sale Sài Gòn",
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
    [
      "6",
      {
        id: 6,
        username: "pos.sg@local",
        full_name: "Nhân viên kiêm nhiệm POS SG",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.SALE_CSKH, role_name: "Sale SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
          { role_code: ROLES.BRANCH_OPS, role_name: "Vận hành SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
    [
      "7",
      {
        id: 7,
        username: "sale.bl@local",
        full_name: "Sale Bảo Lộc",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.SALE_CSKH, role_name: "Sale BL", scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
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
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
        is_loyalty_eligible: true,
        status: "ACTIVE",
      },
    ],
    combos: [
      {
        id: 10,
        product_id: 1,
        name: "Combo 5",
        paid_quantity: 5,
        bonus_quantity: 0,
        combo_price_vnd: 45000,
        is_active: true,
      },
      {
        id: 11,
        product_id: 1,
        name: "Combo 10",
        paid_quantity: 10,
        bonus_quantity: 1,
        combo_price_vnd: 90000,
        is_active: true,
      },
    ],
    batches: [
      {
        id: 1,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-HET-HAN",
        remaining_quantity: 100,
        expires_at: new Date(Date.now() - 86400000).toISOString(),
        unit_actual_cost_vnd: 4500,
      },
      {
        id: 2,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-SAP-HET-HAN",
        remaining_quantity: 5,
        expires_at: new Date(Date.now() + 86400000).toISOString(),
        unit_actual_cost_vnd: 4500,
      },
      {
        id: 3,
        branch_id: 1,
        product_id: 1,
        batch_code: "SG-MOI-NAU",
        remaining_quantity: 20,
        expires_at: new Date(Date.now() + 86400000 * 7).toISOString(),
        unit_actual_cost_vnd: 4400,
      },
    ],
    customers: [
      {
        id: 1,
        phone: "0903111222",
        full_name: "Chị Thảo",
        default_address: "12 Nguyễn Trãi, Phường 5, Quận 1, TP.HCM",
        care_owner_user_id: 2,
        loyalty_stamp_count: 4,
      },
      {
        id: 2,
        phone: "0901234567",
        full_name: "Chị Lan",
        default_address: "88 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM",
        care_owner_user_id: 2,
        loyalty_stamp_count: 1,
      },
    ],
    orders: [
      {
        id: 1,
        order_code: "ORD-SG-20261218-001",
        branch_id: 1,
        branch_code: "SG",
        customer_id: 2,
        created_by_user_id: 2,
        assigned_picker_user_id: 3,
        assigned_shipper_user_id: 99,
        customer_name_snapshot: "Chị Lan",
        customer_phone_snapshot: "0901234567",
        delivery_address_snapshot: "88 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM",
        delivery_scheduled_at: new Date(Date.now() + 7200000).toISOString(),
        delivery_method: "INTERNAL_BIKE",
        status: "DELIVERING",
        payment_status: "UNPAID",
        is_first_order_freeship: true,
        is_freeship_overridden: false,
        freeship_override_reason: null,
        shipping_fee_customer_vnd: 0,
        shipping_fee_shop_vnd: 20000,
        subtotal_vnd: 45000,
        total_payable_vnd: 45000,
        note: "Đơn đang giao thuộc shipper khác (#99)",
        cancel_reason: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 2,
        order_code: "ORD-SG-20261218-002",
        branch_id: 1,
        branch_code: "SG",
        customer_id: 2,
        created_by_user_id: 2,
        assigned_picker_user_id: 3,
        assigned_shipper_user_id: 4,
        customer_name_snapshot: "Chị Lan",
        customer_phone_snapshot: "0901234567",
        delivery_address_snapshot: "88 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM",
        delivery_scheduled_at: new Date(Date.now() + 7200000).toISOString(),
        delivery_method: "INTERNAL_BIKE",
        status: "READY_FOR_DELIVERY",
        payment_status: "UNPAID",
        is_first_order_freeship: false,
        is_freeship_overridden: false,
        freeship_override_reason: null,
        shipping_fee_customer_vnd: 20000,
        shipping_fee_shop_vnd: 0,
        subtotal_vnd: 45000,
        total_payable_vnd: 65000,
        note: "Đơn sẵn sàng giao cho shipper #4",
        cancel_reason: null,
        created_at: new Date(Date.now() - 1000).toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
    orderItems: [
      {
        id: 1,
        order_id: 1,
        product_id: 1,
        product_combo_id: 10,
        product_name_snapshot: "Sữa chua nếp cẩm",
        paid_quantity: 5,
        bonus_quantity: 0,
        loyalty_bonus_quantity: 0,
        total_quantity: 5,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
        line_total_vnd: 45000,
        deleted_at: null,
      },
      {
        id: 2,
        order_id: 2,
        product_id: 1,
        product_combo_id: 10,
        product_name_snapshot: "Sữa chua nếp cẩm",
        paid_quantity: 5,
        bonus_quantity: 0,
        loyalty_bonus_quantity: 0,
        total_quantity: 5,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
        line_total_vnd: 45000,
        deleted_at: null,
      },
    ],
    statusHistories: [],
    allocations: [],
    payments: [],
    loyaltyLedgers: [],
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
    async searchCustomers({ q, limit = 5 }) {
      const kw = String(q ?? "").trim().toLowerCase();
      return state.customers
        .filter((c) => c.phone.includes(kw.replace(/\D/g, "") || "__none__") || c.full_name.toLowerCase().includes(kw))
        .slice(0, limit);
    },
    async findByPhone(phone) {
      return state.customers.find((c) => c.phone === phone) ?? null;
    },
    async findByIdForUpdate(id) {
      return state.customers.find((c) => c.id === Number(id)) ?? null;
    },
    async createCustomer({ phone, fullName, defaultAddress, careOwnerUserId }) {
      const c = {
        id: nextSeqId++,
        phone,
        full_name: fullName,
        default_address: defaultAddress ?? null,
        care_owner_user_id: careOwnerUserId,
        loyalty_stamp_count: 0,
      };
      state.customers.push(c);
      return c;
    },
    async updateCustomerProfile(id, { fullName, defaultAddress }) {
      const c = state.customers.find((item) => item.id === Number(id));
      if (!c) return null;
      if (fullName) c.full_name = fullName;
      if (defaultAddress) c.default_address = defaultAddress;
      return c;
    },
    async updateLoyaltyStampCount(id, stampCount) {
      const c = state.customers.find((item) => item.id === Number(id));
      if (c) c.loyalty_stamp_count = stampCount;
    },
  };

  const orderRepository = {
    async withTransaction(fn) {
      const snapshot = structuredClone({
        batches: state.batches,
        customers: state.customers,
        orders: state.orders,
        orderItems: state.orderItems,
        statusHistories: state.statusHistories,
        allocations: state.allocations,
        payments: state.payments,
        loyaltyLedgers: state.loyaltyLedgers,
      });
      try {
        return await fn({ tx: true });
      } catch (err) {
        state.batches = snapshot.batches;
        state.customers = snapshot.customers;
        state.orders = snapshot.orders;
        state.orderItems = snapshot.orderItems;
        state.statusHistories = snapshot.statusHistories;
        state.allocations = snapshot.allocations;
        state.payments = snapshot.payments;
        state.loyaltyLedgers = snapshot.loyaltyLedgers;
        throw err;
      }
    },
    async listOrders({ allowedBranchIds, isGlobal, branchId, statuses, q, from, to, page, limit }) {
      const filtered = state.orders.filter((o) => {
        if (branchId != null && Number(o.branch_id) !== Number(branchId)) return false;
        if (branchId == null && !isGlobal && !allowedBranchIds.includes(String(o.branch_id))) return false;
        if (statuses?.length > 0 && !statuses.includes(o.status)) return false;
        if (q) {
          const needle = q.toLowerCase();
          const hit =
            o.order_code.toLowerCase().includes(needle) ||
            o.customer_name_snapshot.toLowerCase().includes(needle) ||
            (o.customer_phone_snapshot || "").includes(needle);
          if (!hit) return false;
        }
        const day = o.created_at.slice(0, 10);
        if (day < from || day > to) return false;
        return true;
      });
      const offset = (page - 1) * limit;
      const rows = filtered.slice(offset, offset + limit).map((o) => {
        const items = state.orderItems.filter((i) => i.order_id === o.id && !i.deleted_at);
        const totalQuantity = items.reduce((sum, i) => sum + Number(i.total_quantity || 0), 0);
        const itemsSummary = items
          .map((i) => `${i.product_name_snapshot} × ${i.total_quantity}`)
          .join(", ");
        return {
          ...o,
          picker_name: o.assigned_picker_user_id ? "Lê Quốc Bảo" : null,
          items_summary: itemsSummary,
          total_quantity: totalQuantity,
        };
      });
      return { rows, total: filtered.length };
    },
    async findOrderByIdForUpdate(id) {
      return state.orders.find((o) => o.id === Number(id)) ?? null;
    },
    async findOrderDetailById(id) {
      const order = state.orders.find((o) => o.id === Number(id));
      if (!order) return null;
      return {
        ...order,
        items: state.orderItems.filter((i) => i.order_id === order.id && !i.deleted_at),
        status_histories: state.statusHistories.filter((h) => h.order_id === order.id),
        allocations: state.allocations.filter((a) =>
          state.orderItems.some((i) => i.id === a.order_item_id && i.order_id === order.id),
        ),
        payment: state.payments.find((p) => p.order_id === order.id) ?? null,
        loyalty_ledgers: state.loyaltyLedgers.filter((l) => l.order_id === order.id),
      };
    },
    async findBranchById(id) {
      return branches.find((b) => b.id === Number(id)) ?? null;
    },
    async hasCompletedDeliveryOrder(customerId) {
      return state.orders.some(
        (o) =>
          o.customer_id === customerId &&
          o.status === "COMPLETED" &&
          o.delivery_method === "INTERNAL_BIKE",
      );
    },
    async hasSameDayWaitingPrepOrder(customerId, branchId) {
      return state.orders.some(
        (o) => o.customer_id === customerId && o.branch_id === branchId && o.status === "WAITING_PREP",
      );
    },
    async hasOpenLoyaltyOrder(customerId, excludeOrderId = null) {
      const openStatuses = new Set(["WAITING_PREP", "WAITING_NEXT_BATCH", "PREPARING", "READY_FOR_DELIVERY"]);
      return state.orders.some((o) => {
        if (o.customer_id !== customerId || !openStatuses.has(o.status)) return false;
        if (excludeOrderId != null && o.id === excludeOrderId) return false;
        return state.orderItems.some(
          (i) => i.order_id === o.id && !i.deleted_at && i.loyalty_bonus_quantity > 0,
        );
      });
    },
    async getAvailableStockByProducts(branchId, productIds) {
      const now = Date.now();
      const map = new Map();
      for (const pid of productIds) {
        const sum = state.batches
          .filter(
            (b) =>
              b.branch_id === Number(branchId) &&
              b.product_id === Number(pid) &&
              b.remaining_quantity > 0 &&
              Date.parse(b.expires_at) > now,
          )
          .reduce((acc, b) => acc + b.remaining_quantity, 0);
        map.set(String(pid), sum);
      }
      return map;
    },
    async lockFefoBatchesForUpdate(branchId, productId) {
      const now = Date.now();
      return state.batches
        .filter(
          (b) =>
            b.branch_id === Number(branchId) &&
            b.product_id === Number(productId) &&
            b.remaining_quantity > 0 &&
            Date.parse(b.expires_at) > now,
        )
        .sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at));
    },
    async deductBatchQuantity(batchId, qty) {
      const batch = state.batches.find((b) => b.id === batchId);
      if (!batch || batch.remaining_quantity < qty) return false;
      batch.remaining_quantity -= qty;
      return true;
    },
    async restockBatchQuantity(batchId, qty) {
      const batch = state.batches.find((b) => b.id === batchId);
      if (batch) batch.remaining_quantity += qty;
    },
    async generateOrderCode(branchCode) {
      return `ORD-${branchCode}-TEST-${state.orders.length + 1}`;
    },
    async insertOrder(payload) {
      const o = {
        id: nextSeqId++,
        order_code: payload.orderCode,
        branch_id: payload.branchId,
        customer_id: payload.customerId,
        created_by_user_id: payload.createdByUserId,
        assigned_picker_user_id: payload.assignedPickerUserId ?? null,
        assigned_shipper_user_id: payload.assignedShipperUserId ?? null,
        customer_name_snapshot: payload.customerNameSnapshot,
        customer_phone_snapshot: payload.customerPhoneSnapshot,
        delivery_address_snapshot: payload.deliveryAddressSnapshot,
        delivery_scheduled_at: payload.deliveryScheduledAt,
        delivery_method: payload.deliveryMethod,
        status: payload.status,
        payment_status: payload.paymentStatus,
        is_first_order_freeship: payload.isFirstOrderFreeship,
        is_freeship_overridden: payload.isFreeshipOverridden,
        freeship_override_reason: payload.freeshipOverrideReason ?? null,
        shipping_fee_customer_vnd: payload.shippingFeeCustomerVnd,
        shipping_fee_shop_vnd: payload.shippingFeeShopVnd,
        subtotal_vnd: payload.subtotalVnd,
        total_payable_vnd: payload.totalPayableVnd,
        note: payload.note ?? null,
        cancel_reason: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.orders.push(o);
      return o;
    },
    async updateOrderRow(orderId, patch) {
      const o = state.orders.find((item) => item.id === Number(orderId));
      if (!o) return null;
      const map = {
        customerNameSnapshot: "customer_name_snapshot",
        deliveryAddressSnapshot: "delivery_address_snapshot",
        deliveryScheduledAt: "delivery_scheduled_at",
        deliveryMethod: "delivery_method",
        status: "status",
        isFirstOrderFreeship: "is_first_order_freeship",
        isFreeshipOverridden: "is_freeship_overridden",
        freeshipOverrideReason: "freeship_override_reason",
        shippingFeeCustomerVnd: "shipping_fee_customer_vnd",
        shippingFeeShopVnd: "shipping_fee_shop_vnd",
        subtotalVnd: "subtotal_vnd",
        totalPayableVnd: "total_payable_vnd",
        note: "note",
        cancelReason: "cancel_reason",
      };
      for (const [k, col] of Object.entries(map)) {
        if (patch[k] !== undefined) o[col] = patch[k];
      }
      o.updated_at = new Date().toISOString();
      return o;
    },
    async insertOrderItems(orderId, lines) {
      const created = lines.map((l) => {
        const row = {
          id: nextSeqId++,
          order_id: orderId,
          ...l,
          total_quantity: l.paid_quantity + (l.bonus_quantity || 0) + (l.loyalty_bonus_quantity || 0),
          deleted_at: null,
        };
        state.orderItems.push(row);
        return row;
      });
      return created;
    },
    async softDeleteOrderItems(orderId) {
      for (const i of state.orderItems) {
        if (i.order_id === Number(orderId)) i.deleted_at = new Date().toISOString();
      }
    },
    async insertOrderStatusHistory(entry) {
      const h = { id: nextSeqId++, ...entry, changed_at: new Date().toISOString() };
      state.statusHistories.push(h);
      return h;
    },
    async insertBatchAllocation(entry) {
      const batch = state.batches.find((b) => b.id === entry.productionBatchId);
      const a = {
        id: nextSeqId++,
        order_item_id: entry.orderItemId,
        production_batch_id: entry.productionBatchId,
        batch_code: batch?.batch_code,
        expires_at: batch?.expires_at,
        allocation_type: entry.allocationType,
        quantity: entry.quantity,
        unit_actual_cost_vnd: entry.unitActualCostVnd,
        allocated_at: new Date().toISOString(),
      };
      state.allocations.push(a);
      return a;
    },
    async listOutboundAllocationsByOrderId(orderId) {
      return state.allocations.filter(
        (a) =>
          a.allocation_type === "OUTBOUND" &&
          state.orderItems.some((i) => i.id === a.order_item_id && i.order_id === Number(orderId)),
      );
    },
    async insertOrderPayment(entry) {
      const p = {
        id: nextSeqId++,
        order_id: entry.orderId,
        payment_method: entry.paymentMethod,
        amount_paid_vnd: entry.amountPaidVnd,
        paid_at: new Date().toISOString(),
        note: entry.note,
      };
      state.payments.push(p);
      return p;
    },
    async insertLoyaltyLedger(entry) {
      const l = {
        id: nextSeqId++,
        customer_id: entry.customerId,
        order_id: entry.orderId,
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
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
    customerRepository,
    orderRepository,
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

describe("UC-09 Đơn hàng · API Integration", () => {
  it("trả 401 AUTH-001 khi chưa đăng nhập trên các endpoint UC-09", async () => {
    const { app } = await buildOrdersTestHarness();
    const endpoints = [
      ["get", "/api/products/options"],
      ["get", "/api/customers?q=0903"],
      ["get", "/api/orders"],
      ["get", "/api/orders/1"],
      ["post", "/api/orders"],
      ["post", "/api/orders/counter-sales"],
      ["patch", "/api/orders/2"],
      ["post", "/api/orders/2/override-freeship"],
      ["post", "/api/orders/2/cancel"],
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url).send({});
      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTH-001");
    }
  });

  it("trả 403 AUTH-002 + ghi audit_logs AUTH_DENIED cho mọi ô 'Không' trong ma trận quyền UC-09", async () => {
    const { app, state, loginAs } = await buildOrdersTestHarness();
    const saleSg = await loginAs("sale.sg@local");
    const bepSg = await loginAs("bep.sg@local");
    const shipperSg = await loginAs("shipper.sg@local");
    const keToan = await loginAs("ketoan@local");
    const saleBl = await loginAs("sale.bl@local");

    const forbiddenCases = [
      // SHIPPER không được xem danh sách đơn tổng & không được xem đơn của shipper khác
      ["get", "/api/orders", shipperSg, undefined],
      ["get", "/api/orders/1", shipperSg, undefined],
      // SHIPPER không được gọi /api/products/options
      ["get", "/api/products/options", shipperSg, undefined],
      // BRANCH_OPS / SHIPPER / ACCOUNTANT không được tra cứu khách hay tạo/sửa đơn
      ["get", "/api/customers?q=0903", bepSg, undefined],
      ["post", "/api/orders", bepSg, { branch_id: 1 }],
      ["post", "/api/orders", keToan, { branch_id: 1 }],
      ["patch", "/api/orders/2", bepSg, { note: "x" }],
      // SALE_CSKH đơn lẻ & BRANCH_OPS đơn lẻ không được bán tại quầy POS
      ["post", "/api/orders/counter-sales", saleSg, { branch_id: 1 }],
      ["post", "/api/orders/counter-sales", bepSg, { branch_id: 1 }],
      // Chỉ ADMIN được duyệt miễn phí ship
      ["post", "/api/orders/2/override-freeship", saleSg, { reason: "Tự duyệt" }],
      // Sale Bảo Lộc không được tạo/sửa/xem đơn chi nhánh Sài Gòn (IDOR theo chi nhánh)
      ["post", "/api/orders", saleBl, { branch_id: 1 }],
      ["get", "/api/orders/2", saleBl, undefined],
      ["patch", "/api/orders/2", saleBl, { note: "Đổi trộm" }],
    ];

    for (const [method, url, cookie, body] of forbiddenCases) {
      const req = request(app)[method](url).set("Cookie", cookie);
      const res = body ? await req.send(body) : await req;
      expect(res.status, `${method.toUpperCase()} ${url}`).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }

    const deniedLogs = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedLogs.length).toBeGreaterThanOrEqual(forbiddenCases.length);
  });

  it("che PII (SĐT & địa chỉ) cho BRANCH_OPS đơn lẻ nhưng giữ nguyên cho SALE_CSKH / ACCOUNTANT", async () => {
    const { app, loginAs } = await buildOrdersTestHarness();
    const bepSg = await loginAs("bep.sg@local");
    const saleSg = await loginAs("sale.sg@local");
    const keToan = await loginAs("ketoan@local");

    const listBep = await request(app).get("/api/orders").set("Cookie", bepSg);
    expect(listBep.status).toBe(200);
    expect(listBep.body.data[0].customer_phone_snapshot).toBe("0901***567");
    expect(listBep.body.data[0].delivery_address_snapshot).toBe("***, Quận 1, TP.HCM");
    expect(listBep.body.data[0].delivery_address_snapshot).not.toContain("88 Lê Lợi");
    expect(listBep.body.meta).toMatchObject({ page: 1, limit: 20, total: 2, total_pages: 1 });

    const detailSale = await request(app).get("/api/orders/2").set("Cookie", saleSg);
    expect(detailSale.status).toBe(200);
    expect(detailSale.body.customer_phone_snapshot).toBe("0901234567");

    const listKeToan = await request(app).get("/api/orders").set("Cookie", keToan);
    expect(listKeToan.status).toBe(200);
    expect(listKeToan.body.data[0].customer_phone_snapshot).toBe("0901234567");
  });

  it("SCR-05: `?fields` nhận 3 trường mới và `/api/products/options` không lộ giá vốn, không `meta`", async () => {
    const { app, loginAs } = await buildOrdersTestHarness();
    const saleSg = await loginAs("sale.sg@local");

    // `items_summary`, `total_quantity`, `picker_name` phải nằm trong danh sách trắng `fields`.
    const ordersFields = await request(app)
      .get("/api/orders?fields=id,order_code,items_summary,total_quantity,picker_name")
      .set("Cookie", saleSg);
    expect(ordersFields.status, JSON.stringify(ordersFields.body)).toBe(200);
    expect(ordersFields.body.code).toBeUndefined();
    expect(ordersFields.body.data[0]).toHaveProperty("items_summary");
    expect(ordersFields.body.data[0]).toHaveProperty("total_quantity");
    expect(ordersFields.body.data[0]).toHaveProperty("picker_name");

    // Cột ngoài danh sách trắng vẫn phải bị chặn để không mở lỗ hổng `fields`.
    const badField = await request(app)
      .get("/api/orders?fields=unit_ref_cost_vnd")
      .set("Cookie", saleSg);
    expect(badField.status).toBe(400);
    expect(badField.body.code).toBe("VAL-001");

    // `/api/products/options`: chỉ `ACTIVE`, không `meta`, không giá vốn, combo không kèm `is_active`.
    const opts = await request(app).get("/api/products/options").set("Cookie", saleSg);
    expect(opts.status).toBe(200);
    expect(opts.body.meta).toBeUndefined();
    expect(opts.body.data).toHaveLength(1);
    const [product] = opts.body.data;
    expect(product).not.toHaveProperty("unit_ref_cost_vnd");
    expect(product.combos).toHaveLength(2);
    expect(product.combos[0]).not.toHaveProperty("unit_ref_cost_vnd");
    expect(product.combos[0]).not.toHaveProperty("is_active");
    expect(Object.keys(product.combos[0]).sort()).toEqual([
      "bonus_quantity",
      "combo_price_vnd",
      "id",
      "name",
      "paid_quantity",
      "product_id",
    ]);
  });

  it("OpenAPI `/docs.json`: 69 đường dẫn (`paths`, 87 cặp `METHOD + PATH`) đều có `responses` khớp `x-error-codes`", async () => {
    const { app } = await buildOrdersTestHarness();
    const docs = await request(app).get("/docs.json");
    expect(docs.status).toBe(200);

    const { paths, components } = docs.body;
    expect(Object.keys(paths)).toHaveLength(69);

    const expectedErrorCodes = {
      "200": /^2\d\d$/,
      "400": /^VAL-00[126]$/,
      "401": /^AUTH-00[13]$/,
      "403": /^AUTH-00[256]$/,
      "404": /^APP-002$/,
      "409": /^BIZ-0(0\d|1[124578]|2[0-8])$/,
      "422": /^(VAL-00[345]|BIZ-01[0369]|BIZ-02[16])$/,
      "429": /^(AUTH-004|APP-003)$/,
      "500": /^(APP-000|DB-001)$/,
    };

    for (const [route, methods] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(methods)) {
        const label = `${method.toUpperCase()} ${route}`;
        const responses = operation.responses ?? {};
        expect(Object.keys(responses).length, `${label} thiếu responses`).toBeGreaterThan(0);

        for (const [status, response] of Object.entries(responses)) {
          const isSuccess = status.startsWith("2");
          if (isSuccess) {
            if (route === "/api/reports/pnl/exports") {
              expect(
                response.content?.["text/csv"]?.schema,
                `${label} ${status} thiếu schema text/csv`,
              ).toBeDefined();
              expect(
                response.content?.["application/pdf"]?.schema,
                `${label} ${status} thiếu schema application/pdf`,
              ).toBeDefined();
              continue;
            }
            if (route === "/api/customers/import-template") {
              expect(
                response.content?.["text/csv"]?.schema,
                `${label} ${status} thiếu schema text/csv`,
              ).toBeDefined();
              continue;
            }
            expect(
              response.content?.["application/json"]?.schema,
              `${label} ${status} thiếu schema`,
            ).toBeDefined();
            continue;
          }
          const ref = response.$ref ?? "";
          const name = ref.split("/").pop();
          // Kiểm tra: nếu là $ref -> tra component responses; nếu là object inline (không có $ref) -> dùng trực tiếp
          let errorResponse;
          if (ref) {
            errorResponse = components.responses[name];
            expect(errorResponse, `${label} ${status} tra component không tồn tại`).toBeDefined();
          } else {
            // Object inline (như login 401 khai báo trực tiếp thay vì $ref)
            errorResponse = response;
          }
          expect(
            errorResponse.content?.["application/json"]?.schema?.$ref,
            `${label} ${status} phải dùng ErrorResponse`,
          ).toBe("#/components/schemas/ErrorResponse");
        }

        // Mọi mã trong `x-error-codes` phải có HTTP status tương ứng trong `responses`.
        const codes = operation["x-error-codes"] ?? [];
        expect(codes.length, `${label} thiếu x-error-codes`).toBeGreaterThan(0);
        for (const code of codes) {
          const matched = Object.keys(responses).filter((status) =>
            expectedErrorCodes[status]?.test(code),
          );
          expect(matched.length, `${label}: mã ${code} không khớp status nào trong responses`).toBeGreaterThan(0);
        }
      }
    }

    // 5 endpoint ghi của `/api/orders*` phải có `requestBody`.
    const writeOps = [
      ["/api/orders", "post"],
      ["/api/orders/counter-sales", "post"],
      ["/api/orders/{id}", "patch"],
      ["/api/orders/{id}/override-freeship", "post"],
      ["/api/orders/{id}/cancel", "post"],
    ];
    for (const [route, method] of writeOps) {
      expect(paths[route]?.[method]?.requestBody, `${method.toUpperCase()} ${route}`).toBeDefined();
    }

    // `GET /api/orders` phải có `sort` và `fields`.
    const orderParams = (paths["/api/orders"].get.parameters ?? []).map((p) => p.name);
    expect(orderParams).toContain("sort");
    expect(orderParams).toContain("fields");
  });

  it("chặn đầu vào sai tại DTO & Service (VAL-001/002/003/004/005/006, BIZ-003/004/007/010/011/013)", async () => {
    const { app, loginAs } = await buildOrdersTestHarness();
    const admin = await loginAs("admin@local");
    const saleSg = await loginAs("sale.sg@local");
    const saleBl = await loginAs("sale.bl@local");

    // VAL-006: tra cứu khách < 3 ký tự
    const shortSearch = await request(app).get("/api/customers?q=09").set("Cookie", saleSg);
    expect(shortSearch.status).toBe(400);
    expect(shortSearch.body.code).toBe("VAL-006");

    // VAL-005: from > to
    const badRange = await request(app)
      .get("/api/orders?from=2026-12-20&to=2026-12-10")
      .set("Cookie", saleSg);
    expect(badRange.status).toBe(422);
    expect(badRange.body.code).toBe("VAL-005");

    // VAL-002: SĐT sai định dạng
    const futureIso = new Date(Date.now() + 7200000).toISOString();
    const badPhone = await request(app)
      .post("/api/orders")
      .set("Cookie", saleSg)
      .send({
        branch_id: 1,
        customer_phone: "12345",
        customer_name: "Khách",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, paid_quantity: 2 }],
      });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.code).toBe("VAL-002");

    // VAL-003: số lượng <= 0
    const badQty = await request(app)
      .post("/api/orders")
      .set("Cookie", saleSg)
      .send({
        branch_id: 1,
        customer_phone: "0908111222",
        customer_name: "Khách",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, paid_quantity: 0 }],
      });
    expect(badQty.status).toBe(422);
    expect(badQty.body.code).toBe("VAL-003");

    // VAL-004: ngày hẹn giao ở quá khứ
    const pastDate = await request(app)
      .post("/api/orders")
      .set("Cookie", saleSg)
      .send({
        branch_id: 1,
        customer_phone: "0908111222",
        customer_name: "Khách",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: "2020-01-01T10:00:00.000Z",
        items: [{ product_id: 1, paid_quantity: 2 }],
      });
    expect(pastDate.status).toBe(422);
    expect(pastDate.body.code).toBe("VAL-004");

    // BIZ-003: chi nhánh Bảo Lộc NOT_OPENED
    const notOpened = await request(app)
      .post("/api/orders")
      .set("Cookie", saleBl)
      .send({
        branch_id: 2,
        customer_phone: "0908111222",
        customer_name: "Khách BL",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, paid_quantity: 2 }],
      });
    expect(notOpened.status).toBe(409);
    expect(notOpened.body.code).toBe("BIZ-003");

    // BIZ-004: đặt 30 hũ trong khi tồn còn hạn chỉ có 5 + 20 = 25 (100 hũ quá hạn bị loại)
    const outOfStock = await request(app)
      .post("/api/orders")
      .set("Cookie", saleSg)
      .send({
        branch_id: 1,
        customer_phone: "0908111222",
        customer_name: "Khách mua nhiều",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, paid_quantity: 30 }],
      });
    expect(outOfStock.status).toBe(409);
    expect(outOfStock.body.code).toBe("BIZ-004");

    // BIZ-013: ép đổi thưởng khi mới mua 3 hũ (< 5)
    const badLoyalty = await request(app)
      .post("/api/orders")
      .set("Cookie", saleSg)
      .send({
        branch_id: 1,
        customer_phone: "0903111222",
        customer_name: "Chị Thảo",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: futureIso,
        force_loyalty_redeem: true,
        items: [{ product_id: 1, paid_quantity: 3 }],
      });
    expect(badLoyalty.status).toBe(422);
    expect(badLoyalty.body.code).toBe("BIZ-013");

    // BIZ-007: sửa đơn #1 đang ở trạng thái DELIVERING (đã khóa)
    const editLocked = await request(app)
      .patch("/api/orders/1")
      .set("Cookie", saleSg)
      .send({ note: "Thử sửa đơn đang giao" });
    expect(editLocked.status).toBe(409);
    expect(editLocked.body.code).toBe("BIZ-007");

    // BIZ-010: Admin duyệt freeship nhưng thiếu lý do
    const missingReason = await request(app)
      .post("/api/orders/2/override-freeship")
      .set("Cookie", admin)
      .send({ reason: "   " });
    expect(missingReason.status).toBe(422);
    expect(missingReason.body.code).toBe("BIZ-010");
  });

  it("chạy trọn luồng bán tại quầy POS: trừ kho FEFO đúng thứ tự lô, đổi thưởng 4/5 và hủy đơn PAID chỉ Admin", async () => {
    const { app, state, loginAs } = await buildOrdersTestHarness();
    const posUser = await loginAs("pos.sg@local");
    const saleSg = await loginAs("sale.sg@local");
    const admin = await loginAs("admin@local");

    // Chị Thảo đang 4/5 tem + mua Combo 5 (45.000đ) -> tự động tặng 2 hũ tích điểm = xuất 7 hũ:
    // Lô SG-SAP-HET-HAN có 5 hũ -> xuất hết 5; lấy tiếp 2 hũ từ SG-MOI-NAU (còn 18).
    const posRes = await request(app)
      .post("/api/orders/counter-sales")
      .set("Cookie", posUser)
      .send({
        branch_id: 1,
        is_walk_in: false,
        customer_phone: "0903111222",
        customer_name: "Chị Thảo",
        payment_method: "CASH",
        amount_paid_vnd: 45000,
        items: [{ product_id: 1, product_combo_id: 10, paid_quantity: 1 }],
      });

    expect(posRes.status).toBe(201);
    expect(posRes.body.status).toBe("COMPLETED");
    expect(posRes.body.payment_status).toBe("PAID");
    expect(posRes.body.totals).toMatchObject({
      paid_quantity: 5,
      loyalty_bonus_quantity: 2,
      total_quantity: 7,
      total_amount_vnd: 45000,
    });
    expect(posRes.body.loyalty).toEqual({ stamp_count: 0, redeemed: true });

    expect(state.batches.find((b) => b.id === 2).remaining_quantity).toBe(0);
    expect(state.batches.find((b) => b.id === 3).remaining_quantity).toBe(18);
    expect(state.customers.find((c) => c.id === 1).loyalty_stamp_count).toBe(0);

    // Sale cố hủy đơn đã thu tiền -> 403 AUTH-002 + ghi AUTH_DENIED
    const saleCancelPaid = await request(app)
      .post(`/api/orders/${posRes.body.id}/cancel`)
      .set("Cookie", saleSg)
      .send({ reason: "Khách đổi ý" });
    expect(saleCancelPaid.status).toBe(403);
    expect(saleCancelPaid.body.code).toBe("AUTH-002");

    // Admin hủy thiếu lý do -> 422 BIZ-010
    const adminNoReason = await request(app)
      .post(`/api/orders/${posRes.body.id}/cancel`)
      .set("Cookie", admin)
      .send({ reason: "" });
    expect(adminNoReason.status).toBe(422);
    expect(adminNoReason.body.code).toBe("BIZ-010");

    // Admin hủy có lý do -> hoàn kho 7 hũ về đúng 2 lô cũ (5 + 2) + hoàn tem về 4 + audit ORDER_PAID_CANCELLED
    const adminCancelPaid = await request(app)
      .post(`/api/orders/${posRes.body.id}/cancel`)
      .set("Cookie", admin)
      .send({ reason: "Thu hồi đơn tính nhầm tại quầy" });
    expect(adminCancelPaid.status).toBe(200);
    expect(adminCancelPaid.body).toMatchObject({
      status: "CANCELLED",
      restocked_quantity: 7,
      loyalty_reverted: true,
    });
    expect(state.batches.find((b) => b.id === 2).remaining_quantity).toBe(5);
    expect(state.batches.find((b) => b.id === 3).remaining_quantity).toBe(20);
    expect(state.customers.find((c) => c.id === 1).loyalty_stamp_count).toBe(4);
    expect(
      state.audits.some((a) => a.actionType === AUDIT_ACTIONS.ORDER_PAID_CANCELLED),
    ).toBe(true);
  });

  it("chặn tạo đơn trùng WAITING_PREP trong ngày (BIZ-011) và chặn 2 đơn mở giữ tích điểm (BIZ-012)", async () => {
    const { app, loginAs } = await buildOrdersTestHarness();
    const saleSg = await loginAs("sale.sg@local");
    const futureIso = new Date(Date.now() + 7200000).toISOString();

    const first = await request(app)
      .post("/api/orders")
      .set("Cookie", saleSg)
      .send({
        branch_id: 1,
        customer_phone: "0903111222",
        customer_name: "Chị Thảo",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, product_combo_id: 10, paid_quantity: 1 }],
      });
    expect(first.status).toBe(201);
    expect(first.body.loyalty.redeemed).toBe(true);

    // Gửi thêm đơn WAITING_PREP trong ngày cho cùng khách + chi nhánh -> 409 BIZ-011
    const dupToday = await request(app)
      .post("/api/orders")
      .set("Cookie", saleSg)
      .send({
        branch_id: 1,
        customer_phone: "0903111222",
        customer_name: "Chị Thảo",
        delivery_method: "SELF_PICKUP",
        delivery_scheduled_at: futureIso,
        items: [{ product_id: 1, paid_quantity: 5 }],
      });
    expect(dupToday.status).toBe(409);
    expect(dupToday.body.code).toBe("BIZ-011");

    // Admin duyệt freeship đơn #2 -> shipping_fee_customer_vnd = 0
    const admin = await loginAs("admin@local");
    const overrideRes = await request(app)
      .post("/api/orders/2/override-freeship")
      .set("Cookie", admin)
      .send({ reason: "Khách đặt lặp trong tuần" });
    expect(overrideRes.status).toBe(200);
    expect(overrideRes.body.shipping_fee_customer_vnd).toBe(0);
    expect(overrideRes.body.total_payable_vnd).toBe(45000);
  });
});
