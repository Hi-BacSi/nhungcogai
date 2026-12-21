import { describe, expect, it } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  createDeliveryService,
  planFefoAllocations,
  shouldMaskCustomerPii,
} from "../../src/api/services/delivery.service.js";

const DAY_MS = 86400000;

function makeAuthUser(id, fullName, assignments) {
  return { id, username: `user${id}@local`, full_name: fullName, assignments };
}

const ADMIN = makeAuthUser(1, "Chủ Shop", [
  { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
]);
const BRANCH_OPS_SG = makeAuthUser(3, "Bếp SG", [
  { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);
const BRANCH_OPS_BL = makeAuthUser(8, "Bếp Bảo Lộc", [
  { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
]);
const SHIPPER_SG = makeAuthUser(4, "Shipper SG", [
  { role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);
const MULTI_SG = makeAuthUser(9, "Founder SG", [
  { role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
  { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
  { role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
]);

/** 5 lô giống seed SG: 1 quá hạn, 3 còn hàng (103 hũ), 1 hết hàng. */
function buildSeedBatches(nowMs = Date.now()) {
  return [
    {
      id: 101,
      branch_id: 1,
      product_id: 1,
      batch_code: "SG-20261206-01",
      remaining_quantity: 5,
      initial_quantity: 64,
      expires_at: new Date(nowMs - 3 * DAY_MS).toISOString(),
      unit_actual_cost_vnd: 3906,
    },
    {
      id: 102,
      branch_id: 1,
      product_id: 1,
      batch_code: "SG-20261210-01",
      remaining_quantity: 10,
      initial_quantity: 64,
      expires_at: new Date(nowMs + 1 * DAY_MS).toISOString(),
      unit_actual_cost_vnd: 3969,
    },
    {
      id: 103,
      branch_id: 1,
      product_id: 1,
      batch_code: "SG-20261212-01",
      remaining_quantity: 0,
      initial_quantity: 50,
      expires_at: new Date(nowMs + 3 * DAY_MS).toISOString(),
      unit_actual_cost_vnd: 4000,
    },
    {
      id: 104,
      branch_id: 1,
      product_id: 1,
      batch_code: "SG-20261217-01",
      remaining_quantity: 50,
      initial_quantity: 64,
      expires_at: new Date(nowMs + 8 * DAY_MS).toISOString(),
      unit_actual_cost_vnd: 3906,
    },
    {
      id: 105,
      branch_id: 1,
      product_id: 1,
      batch_code: "SG-20261218-01",
      remaining_quantity: 43,
      initial_quantity: 64,
      expires_at: new Date(nowMs + 9 * DAY_MS).toISOString(),
      unit_actual_cost_vnd: 4063,
    },
  ];
}

/**
 * Repository giả lập ngữ nghĩa SQL của `delivery.repository.js` trong bộ nhớ.
 * Hỗ trợ cờ `failDeduct` để giả lập race làm `deductBatchQuantities` trả thiếu dòng.
 */
function buildHarness(overrides = {}) {
  const nowMs = Date.now();
  const state = {
    orders: overrides.orders ?? [
      {
        id: 1,
        order_code: "ORD-SG-20261218-003",
        branch_id: 1,
        status: "PREPARING",
        assigned_picker_user_id: 3,
        assigned_shipper_user_id: null,
        picker_name: "Bếp SG",
        delivery_method: "INTERNAL_BIKE",
        delivery_address_snapshot: "12 Nguyễn Trãi, Q1",
      },
    ],
    items: overrides.items ?? [
      {
        id: 1,
        order_id: 1,
        product_id: 1,
        product_name_snapshot: "Sữa chua nếp cẩm",
        paid_quantity: 5,
        bonus_quantity: 0,
        loyalty_bonus_quantity: 0,
      },
    ],
    batches: overrides.batches ?? buildSeedBatches(nowMs),
    shippers: overrides.shippers ?? [
      { id: 4, full_name: "Shipper SG", phone: "0901000004" },
      { id: 9, full_name: "Founder SG", phone: "0901000009" },
    ],
    allocations: overrides.allocations ?? [],
    histories: [],
    audits: [],
    nextAllocId: 500,
    failDeduct: false,
  };

  function sortBatches(rows) {
    return [...rows].sort((a, b) => {
      if (a.product_id !== b.product_id) return a.product_id - b.product_id;
      const diff = Date.parse(a.expires_at) - Date.parse(b.expires_at);
      return diff !== 0 ? diff : a.id - b.id;
    });
  }

  const repo = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async findOrderByIdForUpdate(id) {
      return state.orders.find((o) => Number(o.id) === Number(id)) ?? null;
    },
    async findOrderItemsByOrderId(orderId) {
      return state.items.filter((i) => Number(i.order_id) === Number(orderId));
    },
    async listActiveShippersByBranch(branchId) {
      return state.shippers.filter((s) =>
        overrides.shippersByBranch
          ? overrides.shippersByBranch(branchId).some((x) => x.id === s.id)
          : true,
      );
    },
    async listAvailableFefoBatchesByProducts(branchId, productIds) {
      return sortBatches(
        state.batches.filter(
          (b) =>
            Number(b.branch_id) === Number(branchId) &&
            productIds.map(Number).includes(Number(b.product_id)) &&
            b.remaining_quantity > 0 &&
            Date.parse(b.expires_at) > Date.now(),
        ),
      );
    },
    async lockFefoBatchesByProductsForUpdate(branchId, productIds) {
      return this.listAvailableFefoBatchesByProducts(branchId, productIds);
    },
    async deductBatchQuantities(updates) {
      if (state.failDeduct) return Math.max(0, updates.length - 1);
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
        if (!batch) continue;
        batch.remaining_quantity += quantity;
        count += 1;
      }
      return count;
    },
    async insertBatchAllocationsMulti(rows) {
      const created = rows.map((row) => {
        const batch = state.batches.find((b) => Number(b.id) === Number(row.productionBatchId));
        const saved = {
          id: state.nextAllocId++,
          order_item_id: row.orderItemId,
          production_batch_id: row.productionBatchId,
          batch_code: batch?.batch_code,
          expires_at: batch?.expires_at,
          allocation_type: row.allocationType,
          quantity: row.quantity,
          unit_actual_cost_vnd: row.unitActualCostVnd,
        };
        state.allocations.push(saved);
        return saved;
      });
      return created;
    },
    async updateOrderRow(orderId, patch) {
      const order = state.orders.find((o) => Number(o.id) === Number(orderId));
      if (!order) return null;
      if (patch.status !== undefined) order.status = patch.status;
      if (patch.deliveryMethod !== undefined) order.delivery_method = patch.deliveryMethod;
      if (patch.assignedPickerUserId !== undefined) {
        order.assigned_picker_user_id = patch.assignedPickerUserId;
      }
      if (patch.assignedShipperUserId !== undefined) {
        order.assigned_shipper_user_id = patch.assignedShipperUserId;
      }
      return order;
    },
    async insertOrderStatusHistory(entry) {
      state.histories.push(entry);
      return entry;
    },
    async listAllocationsByOrderId(orderId) {
      const itemIds = state.items
        .filter((i) => Number(i.order_id) === Number(orderId))
        .map((i) => Number(i.id));
      return state.allocations.filter((a) => itemIds.includes(Number(a.order_item_id)));
    },
    async lockBatchesByIdsForUpdate(batchIds) {
      return state.batches
        .filter((b) => batchIds.map(Number).includes(Number(b.id)))
        .sort((a, b) => a.id - b.id);
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push(entry);
    },
  };

  const service = createDeliveryService({ deliveryRepository: repo, auditLogRepository });
  return { service, state, repo };
}

async function expectAppError(promise, code) {
  await expect(promise).rejects.toMatchObject({ code, isAppError: true });
}

describe("Checklist UC-14 · Nghiệp vụ Soạn, FEFO, Giao hàng & Hoàn tủ (Unit)", () => {
  describe("planFefoAllocations — bảng phép tính tay Mục 3", () => {
    it("Ca 1: Combo 5 (5 hũ) xuất 5 từ SG-20261210-01 — giá vốn 19.845 đ", () => {
      const batches = buildSeedBatches().filter(
        (b) => b.remaining_quantity > 0 && Date.parse(b.expires_at) > Date.now(),
      );
      const items = [
        { id: 1, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 5, bonus_quantity: 0, loyalty_bonus_quantity: 0 },
      ];
      const plan = planFefoAllocations(items, batches);
      expect(plan.sufficient).toBe(true);
      expect(plan.allocations).toHaveLength(1);
      expect(plan.allocations[0]).toMatchObject({ batch_code: "SG-20261210-01", quantity: 5 });
      const cost = plan.allocations.reduce(
        (sum, a) => sum + a.quantity * a.unit_actual_cost_vnd,
        0,
      );
      expect(cost).toBe(19845);
      expect(plan.batchDeductions).toEqual([{ batchId: 102, quantity: 5 }]);
    });

    it("Ca 2: Combo 10 (10+1 = 11 hũ) xuất 10 + 1 — giá vốn 43.596 đ (TC-59)", () => {
      const batches = buildSeedBatches().filter(
        (b) => b.remaining_quantity > 0 && Date.parse(b.expires_at) > Date.now(),
      );
      const items = [
        { id: 1, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 10, bonus_quantity: 1, loyalty_bonus_quantity: 0 },
      ];
      const plan = planFefoAllocations(items, batches);
      expect(plan.sufficient).toBe(true);
      expect(plan.batchDeductions).toEqual([
        { batchId: 102, quantity: 10 },
        { batchId: 104, quantity: 1 },
      ]);
      const cost = plan.allocations.reduce(
        (sum, a) => sum + a.quantity * a.unit_actual_cost_vnd,
        0,
      );
      expect(cost).toBe(43596);
    });

    it("Ca 3: Combo 10 + Thẻ tích điểm (10+1+2 = 13 hũ) xuất 10 + 3 — 51.408 đ, gồm 2 hũ tích điểm (TC-60a)", () => {
      const batches = buildSeedBatches().filter(
        (b) => b.remaining_quantity > 0 && Date.parse(b.expires_at) > Date.now(),
      );
      const items = [
        { id: 1, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 10, bonus_quantity: 1, loyalty_bonus_quantity: 2 },
      ];
      const plan = planFefoAllocations(items, batches);
      expect(plan.sufficient).toBe(true);
      expect(plan.batchDeductions).toEqual([
        { batchId: 102, quantity: 10 },
        { batchId: 104, quantity: 3 },
      ]);
      const cost = plan.allocations.reduce(
        (sum, a) => sum + a.quantity * a.unit_actual_cost_vnd,
        0,
      );
      expect(cost).toBe(51408);
    });

    it("Ca 4: Combo 20 + Thẻ tích điểm (20+3+2 = 25 hũ) xuất 10 + 15 — 98.280 đ", () => {
      const batches = buildSeedBatches().filter(
        (b) => b.remaining_quantity > 0 && Date.parse(b.expires_at) > Date.now(),
      );
      const items = [
        { id: 1, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 20, bonus_quantity: 3, loyalty_bonus_quantity: 2 },
      ];
      const plan = planFefoAllocations(items, batches);
      expect(plan.sufficient).toBe(true);
      expect(plan.batchDeductions).toEqual([
        { batchId: 102, quantity: 10 },
        { batchId: 104, quantity: 15 },
      ]);
      const cost = plan.allocations.reduce(
        (sum, a) => sum + a.quantity * a.unit_actual_cost_vnd,
        0,
      );
      expect(cost).toBe(98280);
    });

    it("Ca 5a: đơn 104 hũ (> 103 khả dụng, bỏ lô quá hạn 5 hũ) → sufficient=false", () => {
      const batches = buildSeedBatches().filter(
        (b) => b.remaining_quantity > 0 && Date.parse(b.expires_at) > Date.now(),
      );
      const items = [
        { id: 1, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 104, bonus_quantity: 0, loyalty_bonus_quantity: 0 },
      ];
      const plan = planFefoAllocations(items, batches);
      expect(plan.sufficient).toBe(false);
    });

    it("Ca 5b: đơn 60 hũ xuất 10 từ SG-20261210-01 + 50 từ SG-20261217-01 — 234.990 đ", () => {
      const batches = buildSeedBatches().filter(
        (b) => b.remaining_quantity > 0 && Date.parse(b.expires_at) > Date.now(),
      );
      const items = [
        { id: 1, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 60, bonus_quantity: 0, loyalty_bonus_quantity: 0 },
      ];
      const plan = planFefoAllocations(items, batches);
      expect(plan.sufficient).toBe(true);
      const cost = plan.allocations.reduce(
        (sum, a) => sum + a.quantity * a.unit_actual_cost_vnd,
        0,
      );
      expect(cost).toBe(234990);
      expect(plan.batchDeductions).toEqual([
        { batchId: 102, quantity: 10 },
        { batchId: 104, quantity: 50 },
      ]);
    });
  });

  describe("claimPrep — chống soạn trùng (E1 / TC-56)", () => {
    it("người khác đã nhận soạn → 409 BIZ-006", async () => {
      const { service, state } = buildHarness();
      state.orders[0].assigned_picker_user_id = 99;
      state.orders[0].picker_name = "Người khác";
      await expectAppError(
        service.claimPrep({ authUser: BRANCH_OPS_SG, orderId: 1 }),
        "BIZ-006",
      );
    });

    it("chính người soạn gọi lại → 200 idempotent, không tạo thêm lịch sử", async () => {
      const { service, state } = buildHarness();
      const res = await service.claimPrep({ authUser: BRANCH_OPS_SG, orderId: 1 });
      expect(res.status).toBe("PREPARING");
      expect(res.assigned_picker_user_id).toBe(3);
      expect(state.histories).toHaveLength(0);
    });

    it("đơn WAITING_PREP → PREPARING và ghi lịch sử", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "WAITING_PREP";
      state.orders[0].assigned_picker_user_id = null;
      const res = await service.claimPrep({ authUser: BRANCH_OPS_SG, orderId: 1 });
      expect(res.status).toBe("PREPARING");
      expect(state.orders[0].assigned_picker_user_id).toBe(3);
      expect(state.histories).toHaveLength(1);
    });

    it("trạng thái COMPLETED/CANCELLED → 409 BIZ-007", async () => {
      for (const status of ["COMPLETED", "CANCELLED"]) {
        const { service, state } = buildHarness();
        state.orders[0].status = status;
        await expectAppError(
          service.claimPrep({ authUser: BRANCH_OPS_SG, orderId: 1 }),
          "BIZ-007",
        );
      }
    });

    it("BRANCH_OPS chéo chi nhánh → 403 AUTH-002 + ghi audit AUTH_DENIED", async () => {
      const { service, state } = buildHarness();
      await expectAppError(
        service.claimPrep({ authUser: BRANCH_OPS_BL, orderId: 1 }),
        "AUTH-002",
      );
      expect(state.audits[0]?.actionType).toBe(AUDIT_ACTIONS.AUTH_DENIED);
    });
  });

  describe("allocateFefo — xuất kho FEFO, chống âm kho, Shipper", () => {
    it("thiếu tồn khả dụng (104 hũ) → 409 BIZ-004, không trừ lô nào", async () => {
      const { service, state } = buildHarness({
        items: [
          { id: 1, order_id: 1, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 104, bonus_quantity: 0, loyalty_bonus_quantity: 0 },
        ],
      });
      const before = state.batches.map((b) => b.remaining_quantity);
      await expectAppError(
        service.allocateFefo({
          authUser: BRANCH_OPS_SG,
          orderId: 1,
          payload: { delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 },
        }),
        "BIZ-004",
      );
      expect(state.batches.map((b) => b.remaining_quantity)).toEqual(before);
      expect(state.allocations).toHaveLength(0);
    });

    it("race làm deductBatchQuantities trả thiếu dòng → 409 BIZ-005", async () => {
      const { state, repo } = buildHarness();
      state.failDeduct = true;
      // Tạo lại service với repo có failDeduct luôn true.
      const service2 = createDeliveryService({ deliveryRepository: repo });
      await expectAppError(
        service2.allocateFefo({
          authUser: BRANCH_OPS_SG,
          orderId: 1,
          payload: { delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 },
        }),
        "BIZ-005",
      );
      expect(state.allocations).toHaveLength(0);
    });

    it("Ca 1 qua service: 5 hũ → READY_FOR_DELIVERY, stock 103→98, 19.845 đ, audit INVENTORY_ALLOCATED", async () => {
      const { service, state } = buildHarness();
      const res = await service.allocateFefo({
        authUser: BRANCH_OPS_SG,
        orderId: 1,
        payload: { delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 4 },
      });
      expect(res.status).toBe("READY_FOR_DELIVERY");
      expect(res.assigned_shipper_user_id).toBe(4);
      expect(res.allocations).toEqual([
        { batch_id: 102, batch_code: "SG-20261210-01", quantity: 5, allocation_type: "OUTBOUND" },
      ]);
      const stock = state.batches.reduce((sum, b) => sum + b.remaining_quantity, 0);
      expect(stock).toBe(103);
      const outbounds = state.allocations.filter((a) => a.allocation_type === "OUTBOUND");
      const cost = outbounds.reduce((s, a) => s + a.quantity * a.unit_actual_cost_vnd, 0);
      expect(cost).toBe(19845);
      expect(state.audits[0]?.actionType).toBe(AUDIT_ACTIONS.INVENTORY_ALLOCATED);
    });

    it("chi nhánh chưa có Shipper: vẫn xuất kho, gán null + cảnh báo BIZ-009 (E5/TC-64)", async () => {
      const { service, state } = buildHarness({ shippers: [] });
      const res = await service.allocateFefo({
        authUser: BRANCH_OPS_SG,
        orderId: 1,
        payload: { delivery_method: "INTERNAL_BIKE" },
      });
      expect(res.status).toBe("READY_FOR_DELIVERY");
      expect(res.assigned_shipper_user_id).toBeNull();
      expect(res.warning?.code).toBe("BIZ-009");
      expect(state.orders[0].status).toBe("READY_FOR_DELIVERY");
    });

    it("truyền assigned_shipper_user_id không hợp lệ → 409 BIZ-009", async () => {
      const { service } = buildHarness();
      await expectAppError(
        service.allocateFefo({
          authUser: BRANCH_OPS_SG,
          orderId: 1,
          payload: { delivery_method: "INTERNAL_BIKE", assigned_shipper_user_id: 777 },
        }),
        "BIZ-009",
      );
    });

    it("chi nhánh đã có Shipper nhưng bỏ trống assigned_shipper_user_id → 409 BIZ-009", async () => {
      const { service, state } = buildHarness();
      const before = state.batches.map((b) => b.remaining_quantity);
      await expectAppError(
        service.allocateFefo({
          authUser: BRANCH_OPS_SG,
          orderId: 1,
          payload: { delivery_method: "INTERNAL_BIKE" },
        }),
        "BIZ-009",
      );
      expect(state.orders[0].status).toBe("PREPARING");
      expect(state.allocations).toHaveLength(0);
      expect(state.batches.map((b) => b.remaining_quantity)).toEqual(before);
    });

    it("người gọi kiêm SHIPPER bỏ trống shipper → tự gán chính mình", async () => {
      const { service } = buildHarness();
      const res = await service.allocateFefo({
        authUser: MULTI_SG,
        orderId: 1,
        payload: { delivery_method: "INTERNAL_BIKE" },
      });
      expect(res.assigned_shipper_user_id).toBe(9);
    });

    it("SELF_PICKUP → assigned_shipper_user_id null", async () => {
      const { service } = buildHarness();
      const res = await service.allocateFefo({
        authUser: BRANCH_OPS_SG,
        orderId: 1,
        payload: { delivery_method: "SELF_PICKUP", assigned_shipper_user_id: 4 },
      });
      expect(res.assigned_shipper_user_id).toBeNull();
    });

    it("BRANCH_OPS chéo chi nhánh → 403 AUTH-002 + audit", async () => {
      const { service, state } = buildHarness();
      await expectAppError(
        service.allocateFefo({
          authUser: BRANCH_OPS_BL,
          orderId: 1,
          payload: { delivery_method: "SELF_PICKUP" },
        }),
        "AUTH-002",
      );
      expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED)).toBe(true);
    });

    it("đơn không ở PREPARING → 409 BIZ-007", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "READY_FOR_DELIVERY";
      await expectAppError(
        service.allocateFefo({
          authUser: BRANCH_OPS_SG,
          orderId: 1,
          payload: { delivery_method: "SELF_PICKUP" },
        }),
        "BIZ-007",
      );
    });
  });

  describe("startDelivery & failDelivery — quyền Shipper & trạng thái", () => {
    it("BRANCH_OPS đơn lẻ gọi start-delivery đơn INTERNAL_BIKE → 403 AUTH-002 (E9/TC-61)", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "READY_FOR_DELIVERY";
      state.orders[0].assigned_shipper_user_id = 4;
      await expectAppError(
        service.startDelivery({ authUser: BRANCH_OPS_SG, orderId: 1 }),
        "AUTH-002",
      );
      expect(state.audits[0]?.actionType).toBe(AUDIT_ACTIONS.AUTH_DENIED);
    });

    it("Shipper không được phân công gọi start-delivery → 403 AUTH-002 (TC-58)", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "READY_FOR_DELIVERY";
      state.orders[0].assigned_shipper_user_id = 9;
      await expectAppError(
        service.startDelivery({ authUser: SHIPPER_SG, orderId: 1 }),
        "AUTH-002",
      );
    });

    it("Shipper chính chủ gọi start-delivery → READY_FOR_DELIVERY → DELIVERING", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "READY_FOR_DELIVERY";
      state.orders[0].assigned_shipper_user_id = 4;
      const res = await service.startDelivery({ authUser: SHIPPER_SG, orderId: 1 });
      expect(res.status).toBe("DELIVERING");
      expect(state.histories[0]).toMatchObject({
        fromStatus: "READY_FOR_DELIVERY",
        toStatus: "DELIVERING",
      });
    });

    it("start-delivery đơn COMPLETED → 409 BIZ-007 (E7)", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "COMPLETED";
      state.orders[0].assigned_shipper_user_id = 4;
      await expectAppError(
        service.startDelivery({ authUser: ADMIN, orderId: 1 }),
        "BIZ-007",
      );
    });

    it("fail-delivery thiếu lý do → 422 BIZ-010, không đổi trạng thái", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "DELIVERING";
      state.orders[0].assigned_shipper_user_id = 4;
      await expectAppError(
        service.failDelivery({ authUser: SHIPPER_SG, orderId: 1, payload: { reason: "   " } }),
        "BIZ-010",
      );
      expect(state.orders[0].status).toBe("DELIVERING");
    });

    it("fail-delivery từ DELIVERING → DELIVERY_FAILED, không đổi tồn kho", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "DELIVERING";
      state.orders[0].assigned_shipper_user_id = 4;
      const before = state.batches.reduce((s, b) => s + b.remaining_quantity, 0);
      const res = await service.failDelivery({
        authUser: SHIPPER_SG,
        orderId: 1,
        payload: { reason: "Khách không nghe máy" },
      });
      expect(res.status).toBe("DELIVERY_FAILED");
      expect(state.batches.reduce((s, b) => s + b.remaining_quantity, 0)).toBe(before);
      expect(state.histories[0].reason).toBe("Khách không nghe máy");
    });

    it("fail-delivery từ READY_FOR_DELIVERY → 409 BIZ-007", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "READY_FOR_DELIVERY";
      state.orders[0].assigned_shipper_user_id = 4;
      await expectAppError(
        service.failDelivery({ authUser: SHIPPER_SG, orderId: 1, payload: { reason: "abc" } }),
        "BIZ-007",
      );
    });

    it("fail-delivery đơn COMPLETED → 409 BIZ-007 (E7)", async () => {
      const { service, state } = buildHarness();
      state.orders[0].status = "COMPLETED";
      state.orders[0].assigned_shipper_user_id = 4;
      await expectAppError(
        service.failDelivery({ authUser: ADMIN, orderId: 1, payload: { reason: "abc" } }),
        "BIZ-007",
      );
    });
  });

  describe("restock — nhập hoàn tủ, chống hoàn trùng, lô quá hạn", () => {
    function failedHarness() {
      return buildHarness({
        orders: [
          {
            id: 5,
            order_code: "ORD-SG-20261218-005",
            branch_id: 1,
            status: "DELIVERY_FAILED",
            assigned_picker_user_id: 3,
            assigned_shipper_user_id: 4,
            picker_name: "Bếp SG",
            delivery_method: "INTERNAL_BIKE",
            delivery_address_snapshot: "12 Nguyễn Trãi, Q1",
          },
        ],
        items: [
          { id: 5, order_id: 5, product_id: 1, product_name_snapshot: "Sữa chua nếp cẩm", paid_quantity: 5, bonus_quantity: 0, loyalty_bonus_quantity: 0 },
        ],
        batches: [
          {
            id: 105,
            branch_id: 1,
            product_id: 1,
            batch_code: "SG-20261218-01",
            remaining_quantity: 43,
            initial_quantity: 64,
            expires_at: new Date(Date.now() + 9 * DAY_MS).toISOString(),
            unit_actual_cost_vnd: 4063,
          },
        ],
        allocations: [
          {
            id: 1,
            order_item_id: 5,
            production_batch_id: 105,
            batch_code: "SG-20261218-01",
            expires_at: new Date(Date.now() + 9 * DAY_MS).toISOString(),
            allocation_type: "OUTBOUND",
            quantity: 5,
            unit_actual_cost_vnd: 4063,
          },
        ],
      });
    }

    it("Ca 6: hoàn 5 hũ vào SG-20261218-01 (43→48), 20.315 đ, ghi RETURN_RESTOCK + audit INVENTORY_RETURNED", async () => {
      const { service, state } = failedHarness();
      const res = await service.restock({ authUser: BRANCH_OPS_SG, orderId: 5, payload: {} });
      expect(res.restocked_quantity).toBe(5);
      expect(res.status).toBe("DELIVERY_FAILED");
      expect(res.allocations).toEqual([
        { batch_id: 105, quantity: 5, allocation_type: "RETURN_RESTOCK" },
      ]);
      expect(state.batches[0].remaining_quantity).toBe(48);
      const restocks = state.allocations.filter((a) => a.allocation_type === "RETURN_RESTOCK");
      const value = restocks.reduce((s, a) => s + a.quantity * a.unit_actual_cost_vnd, 0);
      expect(value).toBe(20315);
      expect(state.audits[0]?.actionType).toBe(AUDIT_ACTIONS.INVENTORY_RETURNED);
    });

    it("gọi restock lần 2 → 409 BIZ-007, không cộng kho thêm", async () => {
      const { service, state } = failedHarness();
      await service.restock({ authUser: BRANCH_OPS_SG, orderId: 5, payload: {} });
      await expectAppError(
        service.restock({ authUser: BRANCH_OPS_SG, orderId: 5, payload: {} }),
        "BIZ-007",
      );
      expect(state.batches[0].remaining_quantity).toBe(48);
    });

    it("lô đã quá hạn khi hoàn → 409 BIZ-007 kèm BATCH_EXPIRED_USE_UC07, không cộng kho", async () => {
      const { service, state } = failedHarness();
      state.batches[0].expires_at = new Date(Date.now() - DAY_MS).toISOString();
      await expect(service.restock({ authUser: BRANCH_OPS_SG, orderId: 5, payload: {} })).rejects.toMatchObject({
        code: "BIZ-007",
        details: [expect.objectContaining({ issue: "BATCH_EXPIRED_USE_UC07" })],
      });
      expect(state.batches[0].remaining_quantity).toBe(43);
    });

    it("đơn không ở DELIVERY_FAILED (COMPLETED/CANCELLED/DELIVERING) → 409 BIZ-007 (E7)", async () => {
      for (const status of ["COMPLETED", "CANCELLED", "DELIVERING"]) {
        const { service, state } = failedHarness();
        state.orders[0].status = status;
        await expectAppError(
          service.restock({ authUser: BRANCH_OPS_SG, orderId: 5, payload: {} }),
          "BIZ-007",
        );
      }
    });

    it("SHIPPER / SALE_CSKH gọi restock → 403 AUTH-002 + audit AUTH_DENIED", async () => {
      const SALE_SG = makeAuthUser(2, "Sale SG", [
        { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
      ]);
      for (const authUser of [SHIPPER_SG, SALE_SG]) {
        const { service, state } = failedHarness();
        await expectAppError(
          service.restock({ authUser, orderId: 5, payload: {} }),
          "AUTH-002",
        );
        expect(state.audits[0]?.actionType).toBe(AUDIT_ACTIONS.AUTH_DENIED);
      }
    });

    it("BRANCH_OPS chéo chi nhánh gọi restock → 403 AUTH-002", async () => {
      const { service } = failedHarness();
      await expectAppError(
        service.restock({ authUser: BRANCH_OPS_BL, orderId: 5, payload: {} }),
        "AUTH-002",
      );
    });
  });

  describe("shouldMaskCustomerPii — che PII BRANCH_OPS đơn lẻ", () => {
    it("chỉ BRANCH_OPS đơn lẻ mới bị che; kiêm nhiệm hoặc vai trò khác không che", () => {
      expect(shouldMaskCustomerPii(BRANCH_OPS_SG)).toBe(true);
      expect(shouldMaskCustomerPii(MULTI_SG)).toBe(false);
      expect(shouldMaskCustomerPii(ADMIN)).toBe(false);
      expect(shouldMaskCustomerPii(SHIPPER_SG)).toBe(false);
    });

    it("TD-018: xét theo branch_id dòng khi kiêm nhiệm chéo chi nhánh (BRANCH_OPS SG + SALE_CSKH BL)", () => {
      const multiCrossBranch = makeAuthUser(20, "Bếp SG kiêm Sale BL", [
        { role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 2 },
      ]);
      expect(shouldMaskCustomerPii(multiCrossBranch, 1)).toBe(true);
      expect(shouldMaskCustomerPii(multiCrossBranch, 2)).toBe(false);
    });
  });
});
