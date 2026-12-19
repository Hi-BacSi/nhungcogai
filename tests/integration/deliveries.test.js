import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-deliveries-".padEnd(36, "0");
const DAY_MS = 86400000;

async function buildDeliveriesHarness(options = {}) {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);
  const nowMs = Date.now();
  const todayIso = new Date(nowMs).toISOString();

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
        phone: "0901000001",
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
        phone: "0901000002",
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
        phone: "0901000003",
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
        phone: "0901000004",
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
        phone: "0901000005",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.ACCOUNTANT, role_name: "Kế toán", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
        ],
      },
    ],
    [
      "6",
      {
        id: 6,
        username: "bep2.sg@local",
        full_name: "Bếp Phụ SG",
        phone: "0901000006",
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
      "7",
      {
        id: 7,
        username: "bep.bl@local",
        full_name: "Bếp BL",
        phone: "0901000007",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.BRANCH_OPS, role_name: "Vận hành BL", scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
        ],
      },
    ],
    [
      "8",
      {
        id: 8,
        username: "shipper2.sg@local",
        full_name: "Shipper Phụ SG",
        phone: "0901000008",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.SHIPPER, role_name: "Giao hàng SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextSeqId = 1000;

  function makeOrder(id, overrides) {
    return {
      id,
      order_code: `ORD-SG-20261218-${String(id).padStart(3, "0")}`,
      branch_id: 1,
      branch_code: "SG",
      customer_id: 1,
      created_by_user_id: 2,
      assigned_picker_user_id: null,
      assigned_shipper_user_id: null,
      customer_name_snapshot: "Chị Lan",
      customer_phone_snapshot: "0901234567",
      delivery_address_snapshot: "88 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM",
      delivery_scheduled_at: new Date(nowMs + 7200000).toISOString(),
      delivery_method: "INTERNAL_BIKE",
      status: "PREPARING",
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
      created_at: todayIso,
      updated_at: todayIso,
      ...overrides,
    };
  }

  function makeItem(id, orderId, paid, bonus = 0, loyalty = 0) {
    return {
      id,
      order_id: orderId,
      product_id: 1,
      product_combo_id: null,
      product_name_snapshot: "Sữa chua nếp cẩm",
      paid_quantity: paid,
      bonus_quantity: bonus,
      loyalty_bonus_quantity: loyalty,
      total_quantity: paid + bonus + loyalty,
      unit_sale_price_vnd: 9000,
      unit_ref_cost_vnd: 4500,
      line_total_vnd: paid * 9000,
      deleted_at: null,
    };
  }

  const state = {
    batches: [
      { id: 101, branch_id: 1, product_id: 1, batch_code: "SG-20261206-01", remaining_quantity: 5, initial_quantity: 64, expires_at: new Date(nowMs - 3 * DAY_MS).toISOString(), unit_actual_cost_vnd: 3906 },
      { id: 102, branch_id: 1, product_id: 1, batch_code: "SG-20261210-01", remaining_quantity: 10, initial_quantity: 64, expires_at: new Date(nowMs + 1 * DAY_MS).toISOString(), unit_actual_cost_vnd: 3969 },
      { id: 103, branch_id: 1, product_id: 1, batch_code: "SG-20261212-01", remaining_quantity: 0, initial_quantity: 50, expires_at: new Date(nowMs + 3 * DAY_MS).toISOString(), unit_actual_cost_vnd: 4000 },
      { id: 104, branch_id: 1, product_id: 1, batch_code: "SG-20261217-01", remaining_quantity: 50, initial_quantity: 64, expires_at: new Date(nowMs + 8 * DAY_MS).toISOString(), unit_actual_cost_vnd: 3906 },
      { id: 105, branch_id: 1, product_id: 1, batch_code: "SG-20261218-01", remaining_quantity: 43, initial_quantity: 64, expires_at: new Date(nowMs + 9 * DAY_MS).toISOString(), unit_actual_cost_vnd: 4063 },
      { id: 201, branch_id: 2, product_id: 1, batch_code: "BL-20261218-01", remaining_quantity: 30, initial_quantity: 30, expires_at: new Date(nowMs + 9 * DAY_MS).toISOString(), unit_actual_cost_vnd: 4000 },
    ],
    orders: [
      makeOrder(1, { status: "WAITING_PREP" }),
      makeOrder(2, { status: "PREPARING", assigned_picker_user_id: 3 }),
      makeOrder(3, { status: "PREPARING", assigned_picker_user_id: 3 }),
      makeOrder(4, { status: "PREPARING", assigned_picker_user_id: 3 }),
      makeOrder(5, { status: "PREPARING", assigned_picker_user_id: 3 }),
      makeOrder(6, { status: "PREPARING", assigned_picker_user_id: 3 }),
      makeOrder(7, { status: "PREPARING", assigned_picker_user_id: 3 }),
      makeOrder(8, { status: "PREPARING", assigned_picker_user_id: 3 }),
      makeOrder(9, { status: "DELIVERY_FAILED", assigned_picker_user_id: 3, assigned_shipper_user_id: 4 }),
      makeOrder(10, { status: "CANCELLED", assigned_picker_user_id: 3 }),
      makeOrder(11, { status: "COMPLETED", payment_status: "PAID", assigned_picker_user_id: 3, assigned_shipper_user_id: 4 }),
      makeOrder(12, { status: "READY_FOR_DELIVERY", delivery_method: "SELF_PICKUP", delivery_address_snapshot: null, assigned_picker_user_id: 3 }),
      makeOrder(13, { status: "READY_FOR_DELIVERY", delivery_method: "INTERNAL_BIKE", assigned_picker_user_id: 3, assigned_shipper_user_id: 8, customer_name_snapshot: "Khách Bí Mật", customer_phone_snapshot: "0988777666", delivery_address_snapshot: "99 Trần Hưng Đạo, Phường 2, Quận 5, TP.HCM" }),
      makeOrder(14, { order_code: "ORD-BL-20261218-014", branch_id: 2, branch_code: "BL", status: "PREPARING", assigned_picker_user_id: 7 }),
      makeOrder(15, { status: "DELIVERING", assigned_picker_user_id: 3, assigned_shipper_user_id: 4 }),
      makeOrder(16, { status: "READY_FOR_DELIVERY", assigned_picker_user_id: 3, assigned_shipper_user_id: 4 }),
    ],
    orderItems: [
      makeItem(1, 1, 5),
      makeItem(2, 2, 5),
      makeItem(3, 3, 10, 1, 0),
      makeItem(4, 4, 10, 1, 2),
      makeItem(5, 5, 20, 3, 2),
      makeItem(6, 6, 104),
      makeItem(7, 7, 60),
      makeItem(8, 8, 60),
      makeItem(9, 9, 5),
      makeItem(10, 10, 3),
      makeItem(11, 11, 5),
      makeItem(12, 12, 5),
      makeItem(13, 13, 5),
      makeItem(14, 14, 5),
      makeItem(15, 15, 5),
      makeItem(16, 16, 5),
    ],
    statusHistories: [],
    allocations: [
      { id: 901, order_item_id: 9, production_batch_id: 105, batch_code: "SG-20261218-01", expires_at: new Date(nowMs + 9 * DAY_MS).toISOString(), allocation_type: "OUTBOUND", quantity: 5, unit_actual_cost_vnd: 4063, allocated_at: todayIso },
      { id: 902, order_item_id: 10, production_batch_id: 105, batch_code: "SG-20261218-01", expires_at: new Date(nowMs + 9 * DAY_MS).toISOString(), allocation_type: "OUTBOUND", quantity: 3, unit_actual_cost_vnd: 4063, allocated_at: todayIso },
      { id: 903, order_item_id: 10, production_batch_id: 105, batch_code: "SG-20261218-01", expires_at: new Date(nowMs + 9 * DAY_MS).toISOString(), allocation_type: "RETURN_RESTOCK", quantity: 3, unit_actual_cost_vnd: 4063, allocated_at: todayIso },
    ],
    audits: [],
  };

  let txTail = Promise.resolve();
  function runSerializedTx(fn) {
    const next = txTail.then(async () => {
      const snapshot = structuredClone({
        batches: state.batches,
        orders: state.orders,
        orderItems: state.orderItems,
        statusHistories: state.statusHistories,
        allocations: state.allocations,
      });
      try {
        return await fn({ tx: true });
      } catch (err) {
        state.batches = snapshot.batches;
        state.orders = snapshot.orders;
        state.orderItems = snapshot.orderItems;
        state.statusHistories = snapshot.statusHistories;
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

  const orderRepository = {
    async findOrderDetailById(id) {
      const order = state.orders.find((o) => Number(o.id) === Number(id));
      if (!order) return null;
      const picker = order.assigned_picker_user_id ? users.get(String(order.assigned_picker_user_id)) : null;
      const shipper = order.assigned_shipper_user_id ? users.get(String(order.assigned_shipper_user_id)) : null;
      return {
        ...order,
        picker_name: picker?.full_name ?? null,
        shipper_name: shipper?.full_name ?? null,
        items: state.orderItems.filter((i) => i.order_id === order.id && !i.deleted_at),
        status_histories: state.statusHistories.filter((h) => h.order_id === order.id),
        allocations: state.allocations.filter((a) =>
          state.orderItems.some((i) => i.id === a.order_item_id && i.order_id === order.id),
        ),
        payment: null,
        loyalty_ledgers: [],
      };
    },
  };

  function getActiveBatches(branchId, productIds) {
    const now = Date.now();
    return state.batches
      .filter(
        (b) =>
          Number(b.branch_id) === Number(branchId) &&
          productIds.map(Number).includes(Number(b.product_id)) &&
          b.remaining_quantity > 0 &&
          Date.parse(b.expires_at) > now,
      )
      .sort((a, b) => {
        if (a.product_id !== b.product_id) return a.product_id - b.product_id;
        const diff = Date.parse(a.expires_at) - Date.parse(b.expires_at);
        return diff !== 0 ? diff : a.id - b.id;
      });
  }

  const deliveryRepository = {
    withTransaction: runSerializedTx,
    async findOrderByIdForUpdate(id) {
      const order = state.orders.find((o) => Number(o.id) === Number(id));
      if (!order) return null;
      const picker = order.assigned_picker_user_id ? users.get(String(order.assigned_picker_user_id)) : null;
      const shipper = order.assigned_shipper_user_id ? users.get(String(order.assigned_shipper_user_id)) : null;
      return { ...order, picker_name: picker?.full_name ?? null, shipper_name: shipper?.full_name ?? null };
    },
    async findOrderItemsByOrderId(orderId) {
      return state.orderItems.filter((i) => i.order_id === Number(orderId) && !i.deleted_at);
    },
    async listActiveShippersByBranch(branchId) {
      if (options.noShippers) return [];
      return [...users.values()]
        .filter((u) =>
          u.assignments.some(
            (a) =>
              a.role_code === ROLES.SHIPPER &&
              (a.scope_type === SCOPE_TYPES.GLOBAL || Number(a.branch_id) === Number(branchId)),
          ),
        )
        .map((u) => ({ id: u.id, full_name: u.full_name, phone: u.phone }));
    },
    async listAvailableFefoBatchesByProducts(branchId, productIds) {
      return getActiveBatches(branchId, productIds);
    },
    async lockFefoBatchesByProductsForUpdate(branchId, productIds) {
      return getActiveBatches(branchId, productIds);
    },
    async deductBatchQuantities(updates) {
      let count = 0;
      for (const { batchId, quantity } of updates) {
        const batch = state.batches.find((b) => Number(b.id) === Number(batchId));
        if (!batch || batch.remaining_quantity < quantity) continue;
        batch.remaining_quantity -= quantity;
        count += 1;
      }
      return count;
    },
    async incrementBatchQuantities(updates) {
      let count = 0;
      for (const { batchId, quantity } of updates) {
        const batch = state.batches.find((b) => Number(b.id) === Number(batchId));
        if (!batch || batch.remaining_quantity + quantity > batch.initial_quantity) continue;
        batch.remaining_quantity += quantity;
        count += 1;
      }
      return count;
    },
    async insertBatchAllocationsMulti(rows) {
      return rows.map((row) => {
        const batch = state.batches.find((b) => Number(b.id) === Number(row.productionBatchId));
        const saved = {
          id: nextSeqId++,
          order_item_id: row.orderItemId,
          production_batch_id: row.productionBatchId,
          batch_code: batch?.batch_code,
          expires_at: batch?.expires_at,
          allocation_type: row.allocationType,
          quantity: row.quantity,
          unit_actual_cost_vnd: row.unitActualCostVnd,
          allocated_at: new Date().toISOString(),
        };
        state.allocations.push(saved);
        return saved;
      });
    },
    async updateOrderRow(orderId, patch) {
      const order = state.orders.find((o) => Number(o.id) === Number(orderId));
      if (!order) return null;
      if (patch.status !== undefined) order.status = patch.status;
      if (patch.deliveryMethod !== undefined) order.delivery_method = patch.deliveryMethod;
      if (patch.assignedPickerUserId !== undefined) order.assigned_picker_user_id = patch.assignedPickerUserId;
      if (patch.assignedShipperUserId !== undefined) order.assigned_shipper_user_id = patch.assignedShipperUserId;
      order.updated_at = new Date().toISOString();
      return order;
    },
    async insertOrderStatusHistory(entry) {
      const saved = { id: nextSeqId++, ...entry, changed_at: new Date().toISOString() };
      state.statusHistories.push(saved);
      return saved;
    },
    async listAllocationsByOrderId(orderId) {
      const itemIds = state.orderItems
        .filter((i) => i.order_id === Number(orderId) && !i.deleted_at)
        .map((i) => i.id);
      return state.allocations.filter((a) => itemIds.includes(a.order_item_id));
    },
    async lockBatchesByIdsForUpdate(batchIds) {
      return state.batches.filter((b) => batchIds.map(Number).includes(Number(b.id))).sort((a, b) => a.id - b.id);
    },
    async listDeliveries({
      isGlobal, branchId, branchOpsBranchIds, shipperUserId, shipperBranchIds, statuses, paymentStatus, q, from, to, page, limit,
    }) {
      const filtered = state.orders.filter((o) => {
        if (branchId != null && Number(o.branch_id) !== Number(branchId)) return false;
        if (!isGlobal) {
          const opsOk = (branchOpsBranchIds ?? []).includes(String(o.branch_id)) && o.delivery_method === "SELF_PICKUP";
          const shipperOk =
            shipperUserId != null &&
            String(o.assigned_shipper_user_id) === String(shipperUserId) &&
            (shipperBranchIds == null || shipperBranchIds.includes(String(o.branch_id)));
          if (!opsOk && !shipperOk) return false;
        }
        if (statuses?.length > 0 && !statuses.includes(o.status)) return false;
        if (paymentStatus && o.payment_status !== paymentStatus) return false;
        if (q) {
          const needle = q.toLowerCase();
          const hit =
            o.order_code.toLowerCase().includes(needle) ||
            (o.customer_phone_snapshot || "").toLowerCase().includes(needle);
          if (!hit) return false;
        }
        const day = o.created_at.slice(0, 10);
        return day >= from && day <= to;
      });
      const offset = (page - 1) * limit;
      const rows = filtered.slice(offset, offset + limit).map((o) => {
        const items = state.orderItems.filter((i) => i.order_id === o.id && !i.deleted_at);
        const shipper = o.assigned_shipper_user_id ? users.get(String(o.assigned_shipper_user_id)) : null;
        return {
          ...o,
          shipper_name: shipper?.full_name ?? null,
          items_summary: items.map((i) => `${i.product_name_snapshot} × ${i.total_quantity}`).join(", "),
          total_quantity: items.reduce((s, i) => s + i.total_quantity, 0),
          paid_quantity: items.reduce((s, i) => s + i.paid_quantity, 0),
          bonus_quantity: items.reduce((s, i) => s + i.bonus_quantity, 0),
          loyalty_bonus_quantity: items.reduce((s, i) => s + i.loyalty_bonus_quantity, 0),
        };
      });
      return { rows, total: filtered.length };
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    orderRepository,
    deliveryRepository,
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    loginRateLimitOptions: { enabled: false },
    customerSearchRateLimitOptions: { enabled: false },
  });

  async function loginAs(username) {
    const res = await request(app).post("/api/auth/login").send({ username, password: "MatKhauTest@123" });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"];
  }

  return { app, state, loginAs };
}

describe("Checklist UC-14 · API Soạn & Giao đơn hàng (Integration)", () => {
  it("GET /api/orders/:id chỉ trả available_shippers & fefo_preview cho ADMIN/BRANCH_OPS", async () => {
    const { app, loginAs } = await buildDeliveriesHarness();
    const admin = await loginAs("admin@local");
    const bep = await loginAs("bep.sg@local");
    const sale = await loginAs("sale.sg@local");
    const keToan = await loginAs("ketoan@local");
    const shipper = await loginAs("shipper.sg@local");

    for (const cookie of [admin, bep]) {
      const res = await request(app).get("/api/orders/2").set("Cookie", cookie);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.available_shippers)).toBe(true);
      expect(res.body.fefo_preview.sufficient).toBe(true);
      expect(res.body.fefo_preview.items[0].required_quantity).toBe(5);
    }

    for (const cookie of [sale, keToan]) {
      const res = await request(app).get("/api/orders/2").set("Cookie", cookie);
      expect(res.status).toBe(200);
      expect(res.body.available_shippers).toBeUndefined();
      expect(res.body.fefo_preview).toBeUndefined();
    }

    const resShipper = await request(app).get("/api/orders/16").set("Cookie", shipper);
    expect(resShipper.status).toBe(200);
    expect(resShipper.body.available_shippers).toBeUndefined();
    expect(resShipper.body.fefo_preview).toBeUndefined();
  });

  it("Bảng phép tính tay FEFO: Ca 1 (19.845đ), Ca 2 (43.596đ), Ca 3 (51.408đ gồm 2 hũ tích điểm), Ca 4 (98.280đ)", async () => {
    const cases = [
      { orderId: 2, expectedCost: 19845, expectedRemainingSg: 98, expectedAllocQtys: [5] },
      { orderId: 3, expectedCost: 43596, expectedRemainingSg: 92, expectedAllocQtys: [10, 1] },
      { orderId: 4, expectedCost: 51408, expectedRemainingSg: 90, expectedAllocQtys: [10, 3] },
      { orderId: 5, expectedCost: 98280, expectedRemainingSg: 78, expectedAllocQtys: [10, 15] },
    ];

    for (const item of cases) {
      const { app, state, loginAs } = await buildDeliveriesHarness();
      const bep = await loginAs("bep.sg@local");
      const res = await request(app)
        .post(`/api/orders/${item.orderId}/allocate-fefo`)
        .set("Cookie", bep)
        .send({ delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("READY_FOR_DELIVERY");
      expect(res.body.allocations.map((a) => a.quantity)).toEqual(item.expectedAllocQtys);

      const outbounds = state.allocations.filter(
        (a) => a.order_item_id === item.orderId && a.allocation_type === "OUTBOUND",
      );
      const cost = outbounds.reduce((s, a) => s + a.quantity * a.unit_actual_cost_vnd, 0);
      expect(cost).toBe(item.expectedCost);

      const availableSg = state.batches
        .filter((b) => b.branch_id === 1 && Date.parse(b.expires_at) > Date.now())
        .reduce((s, b) => s + b.remaining_quantity, 0);
      expect(availableSg).toBe(item.expectedRemainingSg);
    }
  });

  it("Ca 5a: 104 hũ (> 103 khả dụng, bỏ 5 hũ quá hạn) → 409 BIZ-004, không trừ kho", async () => {
    const { app, state, loginAs } = await buildDeliveriesHarness();
    const bep = await loginAs("bep.sg@local");
    const res = await request(app)
      .post("/api/orders/6/allocate-fefo")
      .set("Cookie", bep)
      .send({ delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("BIZ-004");
    const availableSg = state.batches
      .filter((b) => b.branch_id === 1 && Date.parse(b.expires_at) > Date.now())
      .reduce((s, b) => s + b.remaining_quantity, 0);
    expect(availableSg).toBe(103);
  });

  it("Ca 5b & Hướng 3: 2 đơn 60 hũ chạy song song (Promise.all) → 1 thắng (234.990đ), 1 lỗi 409 BIZ-004, tồn còn 43, không âm kho", async () => {
    const { app, state, loginAs } = await buildDeliveriesHarness();
    const bep = await loginAs("bep.sg@local");

    const [r1, r2] = await Promise.all([
      request(app)
        .post("/api/orders/7/allocate-fefo")
        .set("Cookie", bep)
        .send({ delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 }),
      request(app)
        .post("/api/orders/8/allocate-fefo")
        .set("Cookie", bep)
        .send({ delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);
    const loser = r1.status === 409 ? r1 : r2;
    expect(["BIZ-004", "BIZ-005"]).toContain(loser.body.code);

    const winnerId = r1.status === 200 ? 7 : 8;
    const outbounds = state.allocations.filter(
      (a) => a.order_item_id === winnerId && a.allocation_type === "OUTBOUND",
    );
    expect(outbounds.reduce((s, a) => s + a.quantity * a.unit_actual_cost_vnd, 0)).toBe(234990);

    for (const b of state.batches) {
      expect(b.remaining_quantity).toBeGreaterThanOrEqual(0);
    }
    const availableSg = state.batches
      .filter((b) => b.branch_id === 1 && Date.parse(b.expires_at) > Date.now())
      .reduce((s, b) => s + b.remaining_quantity, 0);
    expect(availableSg).toBe(43);
  });

  it("Ca 6 & Hướng 3: restock 5 hũ (20.315đ, 43→48); gọi đúp lần 2 hoặc đơn CANCELLED/COMPLETED → 409 BIZ-007", async () => {
    const { app, state, loginAs } = await buildDeliveriesHarness();
    const bep = await loginAs("bep.sg@local");

    const res1 = await request(app).post("/api/orders/9/restock").set("Cookie", bep).send({});
    expect(res1.status).toBe(200);
    expect(res1.body.restocked_quantity).toBe(5);
    expect(res1.body.status).toBe("DELIVERY_FAILED");

    const batch105 = state.batches.find((b) => b.id === 105);
    expect(batch105.remaining_quantity).toBe(48);
    const restockAlloc = state.allocations.find(
      (a) => a.order_item_id === 9 && a.allocation_type === "RETURN_RESTOCK",
    );
    expect(restockAlloc.quantity * restockAlloc.unit_actual_cost_vnd).toBe(20315);

    const res2 = await request(app).post("/api/orders/9/restock").set("Cookie", bep).send({});
    expect(res2.status).toBe(409);
    expect(res2.body.code).toBe("BIZ-007");
    expect(batch105.remaining_quantity).toBe(48);

    const resCancelled = await request(app).post("/api/orders/10/restock").set("Cookie", bep).send({});
    expect(resCancelled.status).toBe(409);
    expect(resCancelled.body.code).toBe("BIZ-007");

    const resCompleted = await request(app).post("/api/orders/11/restock").set("Cookie", bep).send({});
    expect(resCompleted.status).toBe(409);
    expect(resCompleted.body.code).toBe("BIZ-007");
  });

  it("E5/TC-64: chi nhánh BL chưa có Shipper → vẫn xuất FEFO + cảnh báo BIZ-009; truyền shipper sai → 409 BIZ-009", async () => {
    const { app, loginAs } = await buildDeliveriesHarness();
    const bepBl = await loginAs("bep.bl@local");

    const bad = await request(app)
      .post("/api/orders/14/allocate-fefo")
      .set("Cookie", bepBl)
      .send({ delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 });
    expect(bad.status).toBe(409);
    expect(bad.body.code).toBe("BIZ-009");

    const ok = await request(app)
      .post("/api/orders/14/allocate-fefo")
      .set("Cookie", bepBl)
      .send({ delivery_method: "INTERNAL_BIKE" });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe("READY_FOR_DELIVERY");
    expect(ok.body.assigned_shipper_user_id).toBeNull();
    expect(ok.body.warning?.code).toBe("BIZ-009");
  });

  it("Chi nhánh đã có Shipper nhưng bỏ trống assigned_shipper_user_id → 409 BIZ-009, không xuất kho", async () => {
    const { app, state, loginAs } = await buildDeliveriesHarness();
    const bep = await loginAs("bep.sg@local");
    const before = state.batches.map((b) => b.remaining_quantity);

    const res = await request(app)
      .post("/api/orders/2/allocate-fefo")
      .set("Cookie", bep)
      .send({ delivery_method: "INTERNAL_BIKE" });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("BIZ-009");
    expect(state.orders.find((o) => o.id === 2).status).toBe("PREPARING");
    expect(state.batches.map((b) => b.remaining_quantity)).toEqual(before);
    expect(state.allocations.filter((a) => a.order_item_id === 2)).toHaveLength(0);
  });

  it("Hướng 3: 2 claim-prep song song (Promise.all) → 1 thắng 200, 1 nhận 409 BIZ-006; chính mình gọi lại → 200; allocate đúp → 409 BIZ-007", async () => {
    const { app, loginAs } = await buildDeliveriesHarness();
    const bep1 = await loginAs("bep.sg@local");
    const bep2 = await loginAs("bep2.sg@local");

    const [c1, c2] = await Promise.all([
      request(app).post("/api/orders/1/claim-prep").set("Cookie", bep1),
      request(app).post("/api/orders/1/claim-prep").set("Cookie", bep2),
    ]);
    expect([c1.status, c2.status].sort((a, b) => a - b)).toEqual([200, 409]);
    const loser = c1.status === 409 ? c1 : c2;
    expect(loser.body.code).toBe("BIZ-006");

    const winnerCookie = c1.status === 200 ? bep1 : bep2;
    const retrySelf = await request(app).post("/api/orders/1/claim-prep").set("Cookie", winnerCookie);
    expect(retrySelf.status).toBe(200);

    const alloc1 = await request(app)
      .post("/api/orders/2/allocate-fefo")
      .set("Cookie", bep1)
      .send({ delivery_method: "SELF_PICKUP" });
    expect(alloc1.status).toBe(200);

    const alloc2 = await request(app)
      .post("/api/orders/2/allocate-fefo")
      .set("Cookie", bep1)
      .send({ delivery_method: "SELF_PICKUP" });
    expect(alloc2.status).toBe(409);
    expect(alloc2.body.code).toBe("BIZ-007");
  });

  it("Hướng 1: bỏ trống trường bắt buộc → allocate-fefo 400 VAL-001, fail-delivery 422 BIZ-010", async () => {
    const { app, loginAs } = await buildDeliveriesHarness();
    const bep = await loginAs("bep.sg@local");
    const shipper = await loginAs("shipper.sg@local");

    const resAlloc = await request(app)
      .post("/api/orders/2/allocate-fefo")
      .set("Cookie", bep)
      .send({});
    expect(resAlloc.status).toBe(400);
    expect(resAlloc.body.code).toBe("VAL-001");

    const resFailEmpty = await request(app)
      .post("/api/orders/15/fail-delivery")
      .set("Cookie", shipper)
      .send({ reason: "   " });
    expect(resFailEmpty.status).toBe(422);
    expect(resFailEmpty.body.code).toBe("BIZ-010");

    const resFailMissing = await request(app)
      .post("/api/orders/15/fail-delivery")
      .set("Cookie", shipper)
      .send({});
    expect(resFailMissing.status).toBe(422);
    expect(resFailMissing.body.code).toBe("BIZ-010");
  });

  it("Hướng 2: :id rác & query rác → 400 VAL-001; from > to & > 366 ngày → 422 VAL-005", async () => {
    const { app, loginAs } = await buildDeliveriesHarness();
    const admin = await loginAs("admin@local");

    for (const badId of ["abc", "0", "-1"]) {
      const res = await request(app).post(`/api/orders/${badId}/claim-prep`).set("Cookie", admin);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VAL-001");
    }

    const badQueries = [
      "sort=password_hash",
      "limit=101",
      "from=2026-02-30",
      "status=INVALID",
      "foo=1",
    ];
    for (const qs of badQueries) {
      const res = await request(app).get(`/api/deliveries?${qs}`).set("Cookie", admin);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VAL-001");
    }

    const resReverse = await request(app)
      .get("/api/deliveries?from=2026-12-31&to=2026-12-01")
      .set("Cookie", admin);
    expect(resReverse.status).toBe(422);
    expect(resReverse.body.code).toBe("VAL-005");

    const resLong = await request(app)
      .get("/api/deliveries?from=2024-01-01&to=2026-12-31")
      .set("Cookie", admin);
    expect(resLong.status).toBe(422);
    expect(resLong.body.code).toBe("VAL-005");
  });

  it("Hướng 4: 401 AUTH-001 khi chưa đăng nhập trên đủ 6 endpoint UC-14", async () => {
    const { app } = await buildDeliveriesHarness();
    const endpoints = [
      ["get", "/api/deliveries"],
      ["post", "/api/orders/1/claim-prep"],
      ["post", "/api/orders/2/allocate-fefo"],
      ["post", "/api/orders/16/start-delivery"],
      ["post", "/api/orders/15/fail-delivery"],
      ["post", "/api/orders/9/restock"],
    ];
    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url).send({});
      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTH-001");
    }
  });

  it("Hướng 4: 403 AUTH-002 + audit AUTH_DENIED cho sai vai trò, chéo chi nhánh, không lộ PII Shipper, che PII BRANCH_OPS", async () => {
    const { app, state, loginAs } = await buildDeliveriesHarness();
    const sale = await loginAs("sale.sg@local");
    const bepSg = await loginAs("bep.sg@local");
    const bepBl = await loginAs("bep.bl@local");
    const shipperSg = await loginAs("shipper.sg@local");

    const forbidden = [
      ["get", "/api/deliveries", sale, undefined],
      ["post", "/api/orders/1/claim-prep", sale, {}],
      ["post", "/api/orders/2/allocate-fefo", sale, { delivery_method: "SELF_PICKUP" }],
      ["post", "/api/orders/9/restock", sale, {}],
      ["post", "/api/orders/16/start-delivery", bepSg, {}],
      ["post", "/api/orders/15/fail-delivery", bepSg, { reason: "x" }],
      ["post", "/api/orders/1/claim-prep", bepBl, {}],
      ["post", "/api/orders/2/allocate-fefo", bepBl, { delivery_method: "SELF_PICKUP" }],
      ["post", "/api/orders/13/start-delivery", shipperSg, {}],
    ];

    const auditsBefore = state.audits.length;
    for (const [method, url, cookie, body] of forbidden) {
      const req = request(app)[method](url).set("Cookie", cookie);
      const res = body !== undefined ? await req.send(body) : await req;
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    const deniedAudits = state.audits
      .slice(auditsBefore)
      .filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedAudits.length).toBeGreaterThanOrEqual(forbidden.length);

    const resOtherDetail = await request(app).get("/api/orders/13").set("Cookie", shipperSg);
    expect(resOtherDetail.status).toBe(403);
    expect(resOtherDetail.body.code).toBe("AUTH-002");
    const rawBody = JSON.stringify(resOtherDetail.body);
    expect(rawBody).not.toContain("Khách Bí Mật");
    expect(rawBody).not.toContain("0988777666");
    expect(rawBody).not.toContain("Trần Hưng Đạo");

    const resBepList = await request(app).get("/api/deliveries").set("Cookie", bepSg);
    expect(resBepList.status).toBe(200);
    expect(resBepList.body.data.length).toBe(1);
    expect(resBepList.body.data[0].delivery_method).toBe("SELF_PICKUP");
    expect(resBepList.body.data[0].customer_phone_snapshot).toBe("0901***567");

    const resShipperList = await request(app).get("/api/deliveries").set("Cookie", shipperSg);
    expect(resShipperList.status).toBe(200);
    expect(resShipperList.body.data.map((d) => d.id).sort((a, b) => a - b)).toEqual([15, 16]);
  });
});
