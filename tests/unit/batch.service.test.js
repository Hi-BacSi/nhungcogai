import { describe, expect, it } from "vitest";

import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import {
  addDaysToYmd,
  computeExpiresAtIso,
  createBatchService,
  formatLocalDateYmd,
  normalizeDateRange,
} from "../../src/api/services/batch.service.js";

const PRODUCT = {
  id: 1,
  name: "Sữa chua nếp cẩm",
  shelf_life_days: 9,
  unit_ref_cost_vnd: 4500,
  status: "ACTIVE",
};

const BRANCH_SG = { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" };
const BRANCH_BL = { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED" };

function makeAuthUser(id, roleCode, scopeType = SCOPE_TYPES.GLOBAL, branchId = null) {
  return {
    id,
    username: `user${id}@local`,
    full_name: `User ${id}`,
    assignments: [{ role_code: roleCode, scope_type: scopeType, branch_id: branchId }],
  };
}

const BRANCH_OPS_SG = makeAuthUser(3, ROLES.BRANCH_OPS, SCOPE_TYPES.BRANCH, 1);
const ADMIN = makeAuthUser(1, ROLES.ADMIN);
const ACCOUNTANT = makeAuthUser(5, ROLES.ACCOUNTANT);

function createMemoryBatchRepo(overrides = {}) {
  const state = {
    batches: [],
    branches: [BRANCH_SG, BRANCH_BL],
    products: [PRODUCT],
  };

  const repo = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async listBatches() {
      return { data: state.batches, total: state.batches.length };
    },
    async findBranchById(id) {
      return state.branches.find((branch) => branch.id === Number(id)) ?? null;
    },
    async findProductById(id) {
      return state.products.find((product) => product.id === Number(id)) ?? null;
    },
    async generateBatchCode(branchCode, cookedDateYmd) {
      const prefix = `${branchCode}-${cookedDateYmd.replace(/-/g, "")}-`;
      const same = state.batches.filter((batch) => batch.batch_code.startsWith(prefix));
      return `${prefix}${String(same.length + 1).padStart(2, "0")}`;
    },
    async insertBatch(payload) {
      const row = {
        id: state.batches.length + 100,
        branch_id: payload.branchId,
        product_id: payload.productId,
        created_by_user_id: payload.createdByUserId,
        batch_code: payload.batchCode,
        cooked_date: payload.cookedDate,
        expires_at: payload.expiresAt,
        initial_quantity: payload.initialQuantity,
        remaining_quantity: payload.remainingQuantity,
        ingredient_cost_vnd: payload.ingredientCostVnd,
        unit_actual_cost_vnd: payload.unitActualCostVnd,
        funding_source: payload.fundingSource,
        purchase_note: payload.purchaseNote,
        recipe_id: payload.recipeId ?? null,
        ingredient_cost_source: payload.ingredientCostSource ?? "MANUAL",
        ingredients: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.batches.push(row);
      return row;
    },
    ...overrides,
  };

  return { repo, state };
}

function buildService(overrides) {
  const { repo, state } = createMemoryBatchRepo(overrides);
  return { service: createBatchService({ batchRepository: repo }), state };
}

function basePayload(overrides = {}) {
  return {
    product_id: 1,
    cooked_date: "2026-12-12",
    initial_quantity: 64,
    ingredient_cost_vnd: 250000,
    funding_source: "BRANCH_FUND",
    purchase_note: "Bách Hóa Xanh Nguyễn Đình Chiểu",
    ...overrides,
  };
}

async function expectAppError(promise, code) {
  await expect(promise).rejects.toMatchObject({ code, isAppError: true });
}

describe("Checklist UC-04 · Nghiệp vụ mẻ nấu và nhập lô (Unit)", () => {
  it("tính giá vốn 250.000 ÷ 64 = 3.906 đ/hộp và hạn dùng 21/12/2026 23:59:59+07:00", async () => {
    const { service, state } = buildService();
    const created = await service.createBatch({
      authUser: BRANCH_OPS_SG,
      payload: basePayload(),
    });

    expect(created.unit_actual_cost_vnd).toBe(3906);
    expect(created.expires_at).toBe("2026-12-21T23:59:59+07:00");
    expect(created.batch_code).toBe("SG-20261212-01");
    expect(created.remaining_quantity).toBe(64);
    expect(created.branch_name).toBe("Sài Gòn");
    expect(created.product_name).toBe("Sữa chua nếp cẩm");
    expect(state.batches).toHaveLength(1);
  });

  it("tính giá vốn 260.000 ÷ 64 = 4.063 đ/hộp và cộng dồn mã lô -02 khi gửi lần hai", async () => {
    const { service, state } = buildService();
    await service.createBatch({ authUser: BRANCH_OPS_SG, payload: basePayload() });
    const second = await service.createBatch({
      authUser: BRANCH_OPS_SG,
      payload: basePayload({ ingredient_cost_vnd: 260000 }),
    });

    expect(second.unit_actual_cost_vnd).toBe(4063);
    expect(second.batch_code).toBe("SG-20261212-02");
    expect(state.batches).toHaveLength(2);
  });

  it("trả VAL-003 khi số lượng hoặc chi phí nguyên liệu ≤ 0", async () => {
    const { service } = buildService();
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ initial_quantity: 0 }),
      }),
      "VAL-003",
    );
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ ingredient_cost_vnd: 0 }),
      }),
      "VAL-003",
    );
  });

  it("trả VAL-003 khi giá vốn thực tế làm tròn xuống dưới 1 đồng/hộp (10 đ ÷ 64)", async () => {
    const { service, state } = buildService();
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ ingredient_cost_vnd: 10 }),
      }),
      "VAL-003",
    );
    expect(state.batches).toHaveLength(0);
  });

  it("trả VAL-004 khi ngày nấu nằm trong tương lai theo giờ Việt Nam", async () => {
    const { service } = buildService();
    const tomorrow = addDaysToYmd(formatLocalDateYmd(), 1);
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ cooked_date: tomorrow }),
      }),
      "VAL-004",
    );
  });

  it("trả BIZ-003 khi chi nhánh chưa khai trương và APP-002 khi không tồn tại", async () => {
    const { service } = buildService();
    await expectAppError(
      service.createBatch({
        authUser: ADMIN,
        payload: basePayload({ branch_id: 2 }),
      }),
      "BIZ-003",
    );
    await expectAppError(
      service.createBatch({
        authUser: ADMIN,
        payload: basePayload({ branch_id: 99 }),
      }),
      "APP-002",
    );
  });

  it("trả 400 VAL-001 khi sản phẩm đã Ngưng bán và APP-002 khi sản phẩm không tồn tại", async () => {
    const { service } = buildService({
      async findProductById(id) {
        if (Number(id) === 1) return { ...PRODUCT, status: "DISCONTINUED" };
        return null;
      },
    });
    await expectAppError(
      service.createBatch({ authUser: BRANCH_OPS_SG, payload: basePayload() }),
      "VAL-001",
    );
    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ product_id: 77 }),
      }),
      "APP-002",
    );
  });

  it("khóa cứng chi nhánh BRANCH_OPS và chặn ADMIN thiếu branch_id, ACCOUNTANT tạo mẻ", async () => {
    const { service, state } = buildService();

    const created = await service.createBatch({
      authUser: BRANCH_OPS_SG,
      payload: basePayload(),
    });
    expect(created.branch_id).toBe(1);

    await expectAppError(
      service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: basePayload({ branch_id: 2 }),
      }),
      "AUTH-002",
    );
    await expectAppError(
      service.createBatch({ authUser: ADMIN, payload: basePayload() }),
      "VAL-001",
    );
    await expectAppError(
      service.createBatch({ authUser: ACCOUNTANT, payload: basePayload({ branch_id: 1 }) }),
      "AUTH-002",
    );
    expect(state.batches).toHaveLength(1);
  });

  it("VALID: from > to hoặc khoảng quá 366 ngày trả VAL-005", () => {
    expect(() => normalizeDateRange("2026-12-20", "2026-12-10")).toThrowError(
      expect.objectContaining({ code: "VAL-005" }),
    );
    expect(() => normalizeDateRange("2025-01-01", "2026-12-31")).toThrowError(
      expect.objectContaining({ code: "VAL-005" }),
    );
    expect(normalizeDateRange("2026-12-01", "2026-12-31")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("listBatches lọc theo fields và chặn BRANCH_OPS xem chi nhánh khác", async () => {
    const { service } = buildService({
      async listBatches() {
        return {
          data: [
            {
              id: 1,
              batch_code: "SG-20261212-01",
              branch_name: "Sài Gòn",
              product_name: "Sữa chua nếp cẩm",
              cooked_date: "2026-12-12",
              expires_at: "2026-12-21T23:59:59+07:00",
              initial_quantity: 64,
              remaining_quantity: 64,
              ingredient_cost_vnd: 250000,
              unit_actual_cost_vnd: 3906,
              funding_source: "BRANCH_FUND",
              purchase_note: null,
              branch_id: 1,
            },
          ],
          total: 1,
        };
      },
    });

    const scoped = await service.listBatches({
      authUser: BRANCH_OPS_SG,
      query: { from: "2026-12-01", to: "2026-12-31", fields: ["batch_code"] },
    });
    expect(scoped.data).toEqual([{ batch_code: "SG-20261212-01" }]);
    expect(scoped.meta).toEqual({ page: 1, limit: 20, total: 1, total_pages: 1 });

    await expectAppError(
      service.listBatches({
        authUser: BRANCH_OPS_SG,
        query: { branchId: 2, from: "2026-12-01", to: "2026-12-31" },
      }),
      "AUTH-002",
    );
  });

  it("helper ngày giờ: expires_at luôn rơi đúng 23:59:59+07:00 và cộng ngày không lệch múi giờ", () => {
    expect(computeExpiresAtIso("2026-12-12", 9)).toBe("2026-12-21T23:59:59+07:00");
    expect(addDaysToYmd("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDaysToYmd("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("RECIPE preview nhân tỷ lệ 64/63 và báo đủ/thiếu tồn theo overrides", async () => {
    const recipeItems = [
      { ingredient_id: 5, ingredient_name: "Hũ đựng", unit: "hũ", quantity_per_batch: 63 },
      { ingredient_id: 1, ingredient_name: "Đường", unit: "kg", quantity_per_batch: 0.8 },
    ];
    const receipts = [
      { id: 1, branch_id: 1, ingredient_id: 5, receipt_code: "PN-1", received_date: "2026-12-01", remaining_quantity: 100, unit_cost_vnd: 1000 },
      { id: 2, branch_id: 1, ingredient_id: 5, receipt_code: "PN-2", received_date: "2026-12-10", remaining_quantity: 20, unit_cost_vnd: 1200 },
      { id: 3, branch_id: 1, ingredient_id: 1, receipt_code: "PN-3", received_date: "2026-12-05", remaining_quantity: 0.5, unit_cost_vnd: 25000 },
    ];
    const { service } = buildService({
      async findActiveRecipe(branchId, productId) {
        if (branchId === 1 && productId === 1) {
          return { id: 9, name: "Mẻ SG 63", standard_output_quantity: 63, items: recipeItems };
        }
        return null;
      },
      async getOnHandByIngredients(branchId, ids) {
        const map = new Map();
        for (const id of ids) {
          map.set(id, receipts.filter((r) => r.branch_id === branchId && r.ingredient_id === id).reduce((s, r) => s + r.remaining_quantity, 0));
        }
        return map;
      },
    });
    const preview = await service.recipePreview({
      authUser: BRANCH_OPS_SG,
      payload: { product_id: 1, branch_id: 1, initial_quantity: 64 },
    });
    expect(preview.recipe_id).toBe(9);
    expect(preview.standard_output_quantity).toBe(63);
    expect(preview.ratio).toBeCloseTo(1.0159, 4);
    const hu = preview.lines.find((l) => l.ingredient_id === 5);
    expect(hu.quantity).toBe(64);
    expect(hu.on_hand).toBe(120);
    expect(hu.sufficient).toBe(true);
    const duong = preview.lines.find((l) => l.ingredient_id === 1);
    expect(duong.quantity).toBeCloseTo(0.813, 3);
    expect(duong.on_hand).toBe(0.5);
    expect(duong.sufficient).toBe(false);
  });

  it("RECIPE trừ FIFO lô cũ trước, ghi snapshot + ISSUE_BATCH, không ghi cashbook và không bị E4", async () => {
    const recipeItems = [
      { ingredient_id: 1, ingredient_name: "Đường", unit: "kg", quantity_per_batch: 0.8 },
    ];
    const receipts = [
      { id: 10, ingredient_id: 1, receipt_code: "PN-01", received_date: "2026-12-01", remaining_quantity: 0.5, unit_cost_vnd: 20000 },
      { id: 11, ingredient_id: 1, receipt_code: "PN-02", received_date: "2026-12-10", remaining_quantity: 2, unit_cost_vnd: 26000 },
    ];
    const cashbookCalls = [];
    const baseRepo = createMemoryBatchRepo().repo;
    const wrapped = createBatchService({
      batchRepository: {
        ...baseRepo,
        async findActiveRecipe() {
          return { id: 9, name: "Mẻ SG 63", standard_output_quantity: 63, items: recipeItems };
        },
        async findReceiptsForUpdateByIngredients({ ingredientIds }) {
          return receipts.filter((r) => ingredientIds.includes(r.ingredient_id) && r.remaining_quantity > 0);
        },
        async updateReceiptRemainingBatch(updates) {
          for (const u of updates) {
            const row = receipts.find((r) => r.id === u.id);
            if (row) row.remaining_quantity = u.remainingQuantity;
          }
        },
        async insertBatchIngredients(rows) {
          return rows.map((r, idx) => ({ id: idx + 1, ...r }));
        },
        async insertStockMovements(rows) {
          return rows;
        },
      },
      cashbookRepository: {
        async insertCashbookEntry(entry) {
          cashbookCalls.push(entry);
          return entry;
        },
      },
    });

    const created = await wrapped.createBatch({
      authUser: BRANCH_OPS_SG,
      payload: {
        product_id: 1,
        cooked_date: "2026-12-12",
        initial_quantity: 64,
        ingredient_cost_source: "RECIPE",
      },
    });
    // 0.5 * 20000 = 10000 + 0.313 * 26000 = 8138 => 18138 / 64 = 283
    expect(created.ingredient_cost_source).toBe("RECIPE");
    expect(created.funding_source).toBe("INGREDIENT_STOCK");
    expect(created.ingredient_cost_vnd).toBe(18138);
    expect(created.unit_actual_cost_vnd).toBe(283);
    expect(cashbookCalls).toHaveLength(0);
    expect(receipts[0].remaining_quantity).toBe(0);
    expect(receipts[1].remaining_quantity).toBeCloseTo(1.687, 3);
  });

  it("RECIPE thiếu tồn bất kỳ nguyên liệu nào → ném BIZ-024 kèm chi tiết thiếu", async () => {
    const wrapped = createBatchService({
      batchRepository: {
        ...createMemoryBatchRepo().repo,
        async withTransaction(fn) { return fn({ tx: true }); },
        async findBranchById(id) { return id === 1 ? BRANCH_SG : null; },
        async findProductById(id) { return id === 1 ? PRODUCT : null; },
        async findActiveRecipe() {
          return { id: 9, standard_output_quantity: 63, items: [{ ingredient_id: 1, ingredient_name: "Đường", quantity_per_batch: 0.8 }] };
        },
        async findReceiptsForUpdateByIngredients() {
          return [{ id: 10, ingredient_id: 1, receipt_code: "PN-01", received_date: "2026-12-01", remaining_quantity: 0.2, unit_cost_vnd: 20000 }];
        },
      },
    });
    await expectAppError(
      wrapped.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: { product_id: 1, cooked_date: "2026-12-12", initial_quantity: 64, ingredient_cost_source: "RECIPE" },
      }),
      "BIZ-024",
    );
  });

  it("RECIPE chặn ingredient_id trùng lặp trong ingredient_usage → ném BIZ-026", async () => {
    const wrapped = createBatchService({
      batchRepository: {
        ...createMemoryBatchRepo().repo,
        async withTransaction(fn) { return fn({ tx: true }); },
        async findBranchById(id) { return id === 1 ? BRANCH_SG : null; },
        async findProductById(id) { return id === 1 ? PRODUCT : null; },
        async findActiveRecipe() {
          return { id: 9, standard_output_quantity: 63, items: [{ ingredient_id: 1, ingredient_name: "Đường", quantity_per_batch: 0.8 }] };
        },
      },
    });
    await expectAppError(
      wrapped.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: {
          product_id: 1, cooked_date: "2026-12-12", initial_quantity: 64, ingredient_cost_source: "RECIPE",
          ingredient_usage: [{ ingredient_id: 1, quantity: 0.5 }, { ingredient_id: 1, quantity: 0.3 }],
        },
      }),
      "BIZ-026",
    );
  });

  it("RECIPE không có định mức active → ném BIZ-026", async () => {
    const wrapped = createBatchService({
      batchRepository: {
        ...createMemoryBatchRepo().repo,
        async withTransaction(fn) { return fn({ tx: true }); },
        async findBranchById(id) { return id === 1 ? BRANCH_SG : null; },
        async findProductById(id) { return id === 1 ? PRODUCT : null; },
        async findActiveRecipe() { return null; },
      },
    });
    await expectAppError(
      wrapped.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: { product_id: 1, cooked_date: "2026-12-12", initial_quantity: 64, ingredient_cost_source: "RECIPE" },
      }),
      "BIZ-026",
    );
  });
});