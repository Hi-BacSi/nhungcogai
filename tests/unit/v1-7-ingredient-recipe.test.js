import { describe, expect, it, vi } from "vitest";

import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { createBatchService } from "../../src/api/services/batch.service.js";
import { createIngredientService } from "../../src/api/services/ingredient.service.js";
import { createRecipeService } from "../../src/api/services/recipe.service.js";

const ADMIN = { id: 1, full_name: "Chủ Shop", assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }] };
const BRANCH_OPS_SG = { id: 3, full_name: "Bếp SG", assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] };
const ACCOUNTANT_SG = { id: 5, full_name: "Kế toán SG", assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] };
const SALE_SG = { id: 2, full_name: "Sale SG", assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] };
const SHIPPER_SG = { id: 4, full_name: "Shipper SG", assignments: [{ role_code: ROLES.SHIPPER, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] };

const BRANCH_SG = { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" };
const PRODUCT = { id: 1, name: "Sữa chua nếp cẩm", shelf_life_days: 9, unit_ref_cost_vnd: 4500, status: "ACTIVE" };

const INGREDIENTS = [
  { id: 5, code: "HU_DUNG", name: "Hũ đựng", unit: "hũ" },
  { id: 4, code: "SUA_TUOI", name: "Sữa tươi", unit: "hộp" },
  { id: 3, code: "SUA_DAC", name: "Sữa đặc", unit: "hộp" },
  { id: 6, code: "NEP_CAM", name: "Nếp cẩm", unit: "kg" },
  { id: 1, code: "DUONG", name: "Đường", unit: "kg" },
  { id: 2, code: "MUOI", name: "Muối", unit: "kg" },
];

const RECIPE_63 = {
  id: 9,
  name: "Mẻ chuẩn 63 hũ",
  standard_output_quantity: 63,
  items: [
    { ingredient_id: 5, ingredient_name: "Hũ đựng", unit: "hũ", quantity_per_batch: 63 },
    { ingredient_id: 4, ingredient_name: "Sữa tươi", unit: "hộp", quantity_per_batch: 2 },
    { ingredient_id: 3, ingredient_name: "Sữa đặc", unit: "hộp", quantity_per_batch: 2 },
    { ingredient_id: 6, ingredient_name: "Nếp cẩm", unit: "kg", quantity_per_batch: 0.5 },
    { ingredient_id: 1, ingredient_name: "Đường", unit: "kg", quantity_per_batch: 0.8 },
    { ingredient_id: 2, ingredient_name: "Muối", unit: "kg", quantity_per_batch: 0.02 },
  ],
};

function makeBatchHarness({ receipts, recipe = RECIPE_63 } = {}) {
  const state = {
    batches: [],
    snapshots: [],
    movements: [],
    cashbook: [],
    recipes: recipe ? [recipe] : [],
    receipts: (receipts ?? []).map((r) => ({ ...r })),
  };
  const repo = {
    async withTransaction(fn) { return fn({ tx: true }); },
    async findBranchById(id) { return Number(id) === 1 ? BRANCH_SG : null; },
    async findProductById(id) { return Number(id) === 1 ? PRODUCT : null; },
    async findActiveRecipe() {
      return state.recipes.find((r) => r && r.branch_id !== 2) ?? null;
    },
    async findReceiptsForUpdateByIngredients({ branchId, ingredientIds }) {
      return state.receipts
        .filter((r) => r.branch_id === branchId && ingredientIds.includes(r.ingredient_id) && r.remaining_quantity > 0)
        .sort((a, b) => a.ingredient_id - b.ingredient_id || a.received_date.localeCompare(b.received_date) || a.id - b.id);
    },
    async getOnHandByIngredients(branchId, ids) {
      const map = new Map();
      for (const id of ids) {
        map.set(id, state.receipts
          .filter((r) => r.branch_id === branchId && r.ingredient_id === id && r.remaining_quantity > 0)
          .reduce((s, r) => s + r.remaining_quantity, 0));
      }
      return map;
    },
    async updateReceiptRemainingBatch(updates) {
      for (const u of updates) {
        const row = state.receipts.find((r) => r.id === u.id);
        if (row) row.remaining_quantity = u.remainingQuantity;
      }
    },
    async insertBatchIngredients(rows) { state.snapshots.push(...rows); return rows.map((r, i) => ({ id: i + 1, ...r })); },
    async insertStockMovements(rows) { state.movements.push(...rows); return rows; },
    async generateBatchCode(branchCode, ymd) { return `${branchCode}-${ymd.replace(/-/g, "")}-01`; },
    async insertBatch(payload) {
      const row = {
        id: state.batches.length + 1, branch_id: payload.branchId, product_id: payload.productId,
        batch_code: payload.batchCode, cooked_date: payload.cookedDate, expires_at: payload.expiresAt,
        initial_quantity: payload.initialQuantity, remaining_quantity: payload.remainingQuantity,
        ingredient_cost_vnd: payload.ingredientCostVnd, unit_actual_cost_vnd: payload.unitActualCostVnd,
        funding_source: payload.fundingSource, recipe_id: payload.recipeId, ingredient_cost_source: payload.ingredientCostSource,
      };
      state.batches.push(row);
      return row;
    },
  };
  const cashbookRepository = { async insertCashbookEntry(entry) { state.cashbook.push(entry); return entry; } };
  const service = createBatchService({ batchRepository: repo, cashbookRepository });
  return { service, state };
}

describe("Checklist v1.7 — Kho nguyên liệu & Định mức", () => {
  describe("Tầng Unit — tính tay FIFO nhiều lô & phân quyền nghiệp vụ", () => {
    it("nấu mẻ 126 hũ (tỷ lệ 2) trừ đúng 3 hộp Lô 1 + 1 hộp Lô 2, sữa tươi 42.000 đồng, không ghi thêm cashbook", async () => {
      const receipts = [
        { id: 14, branch_id: 1, ingredient_id: 4, receipt_code: "PN-SUA-01", received_date: "2026-12-01", remaining_quantity: 3, unit_cost_vnd: 10000 },
        { id: 15, branch_id: 1, ingredient_id: 4, receipt_code: "PN-SUA-02", received_date: "2026-12-05", remaining_quantity: 5, unit_cost_vnd: 12000 },
        { id: 11, branch_id: 1, ingredient_id: 5, receipt_code: "PN-HU-01", received_date: "2026-12-01", remaining_quantity: 200, unit_cost_vnd: 1000 },
        { id: 12, branch_id: 1, ingredient_id: 3, receipt_code: "PN-SD-01", received_date: "2026-12-01", remaining_quantity: 10, unit_cost_vnd: 10000 },
        { id: 13, branch_id: 1, ingredient_id: 6, receipt_code: "PN-NEP-01", received_date: "2026-12-01", remaining_quantity: 2, unit_cost_vnd: 40000 },
        { id: 16, branch_id: 1, ingredient_id: 1, receipt_code: "PN-DUONG-01", received_date: "2026-12-01", remaining_quantity: 5, unit_cost_vnd: 20000 },
        { id: 17, branch_id: 1, ingredient_id: 2, receipt_code: "PN-MUOI-01", received_date: "2026-12-01", remaining_quantity: 1, unit_cost_vnd: 50000 },
      ];
      const { service, state } = makeBatchHarness({ receipts });
      const created = await service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: { product_id: 1, cooked_date: "2026-12-20", initial_quantity: 126, ingredient_cost_source: "RECIPE" },
      });

      const suaTakes = state.snapshots.filter((s) => s.ingredientId === 4);
      expect(suaTakes).toEqual([
        expect.objectContaining({ ingredientReceiptId: 14, quantityUsed: 3, unitCostVnd: 10000, totalCostVnd: 30000 }),
        expect.objectContaining({ ingredientReceiptId: 15, quantityUsed: 1, unitCostVnd: 12000, totalCostVnd: 12000 }),
      ]);
      expect(suaTakes.reduce((s, x) => s + x.totalCostVnd, 0)).toBe(42000);
      expect(state.receipts.find((r) => r.id === 14).remaining_quantity).toBe(0);
      expect(state.receipts.find((r) => r.id === 15).remaining_quantity).toBe(4);
      // Tổng mẻ: sữa tươi 42.000 + hũ 126.000 + sữa đặc 40.000 + nếp cẩm 40.000 + đường 32.000 + muối 2.000
      expect(created.ingredient_cost_vnd).toBe(282000);
      expect(created.unit_actual_cost_vnd).toBe(Math.round(282000 / 126));
      expect(created.funding_source).toBe("INGREDIENT_STOCK");
      expect(created.ingredient_cost_source).toBe("RECIPE");
      expect(state.cashbook).toHaveLength(0);
      expect(state.movements).toHaveLength(7);
      expect(state.movements.every((m) => m.movementType === "ISSUE_BATCH" && m.quantityDelta < 0 && m.productionBatchId === state.batches[0].id)).toBe(true);
    });

    it("mẻ 64 hũ nhân tỷ lệ 64/63 đúng cho preview và lượng xuất thực tế", async () => {
      const receipts = [
        { id: 14, branch_id: 1, ingredient_id: 4, receipt_code: "PN-SUA-01", received_date: "2026-12-01", remaining_quantity: 3, unit_cost_vnd: 10000 },
        { id: 15, branch_id: 1, ingredient_id: 4, receipt_code: "PN-SUA-02", received_date: "2026-12-05", remaining_quantity: 5, unit_cost_vnd: 12000 },
        { id: 11, branch_id: 1, ingredient_id: 5, receipt_code: "PN-HU-01", received_date: "2026-12-01", remaining_quantity: 100, unit_cost_vnd: 1000 },
        { id: 12, branch_id: 1, ingredient_id: 3, receipt_code: "PN-SD-01", received_date: "2026-12-01", remaining_quantity: 10, unit_cost_vnd: 10000 },
        { id: 13, branch_id: 1, ingredient_id: 6, receipt_code: "PN-NEP-01", received_date: "2026-12-01", remaining_quantity: 2, unit_cost_vnd: 40000 },
        { id: 16, branch_id: 1, ingredient_id: 1, receipt_code: "PN-DUONG-01", received_date: "2026-12-01", remaining_quantity: 5, unit_cost_vnd: 20000 },
        { id: 17, branch_id: 1, ingredient_id: 2, receipt_code: "PN-MUOI-01", received_date: "2026-12-01", remaining_quantity: 1, unit_cost_vnd: 50000 },
      ];
      const { service, state } = makeBatchHarness({ receipts });
      const preview = await service.recipePreview({
        authUser: BRANCH_OPS_SG,
        payload: { product_id: 1, branch_id: 1, initial_quantity: 64 },
      });
      expect(preview.standard_output_quantity).toBe(63);
      expect(preview.ratio).toBeCloseTo(1.0159, 4);
      expect(preview.lines.find((l) => l.ingredient_id === 5).quantity).toBe(64);
      expect(preview.lines.find((l) => l.ingredient_id === 4).quantity).toBeCloseTo(2.032, 3);
      expect(preview.lines.find((l) => l.ingredient_id === 1).quantity).toBeCloseTo(0.813, 3);

      const created = await service.createBatch({
        authUser: BRANCH_OPS_SG,
        payload: { product_id: 1, cooked_date: "2026-12-20", initial_quantity: 64, ingredient_cost_source: "RECIPE" },
      });
      expect(created.ingredient_cost_source).toBe("RECIPE");
      // 64/63: hũ 64*1000=64.000; sữa tươi 2.032*10000=20.320; sữa đặc 2.032*10000=20.320;
      // nếp cẩm 0.508*40000=20.320; đường 0.813*20000=16.260; muối 0.02*50000=1.000 → 142.220
      expect(created.ingredient_cost_vnd).toBe(142220);
      expect(created.unit_actual_cost_vnd).toBe(Math.round(142220 / 64));
      expect(state.cashbook).toHaveLength(0);
    });

    it("thiếu 1 nguyên liệu chặn toàn bộ với BIZ-024 và không trừ bất kỳ lô nào", async () => {
      const receipts = [
        { id: 14, branch_id: 1, ingredient_id: 4, receipt_code: "PN-SUA-01", received_date: "2026-12-01", remaining_quantity: 3, unit_cost_vnd: 10000 },
        { id: 11, branch_id: 1, ingredient_id: 5, receipt_code: "PN-HU-01", received_date: "2026-12-01", remaining_quantity: 126, unit_cost_vnd: 1000 },
      ];
      const { service, state } = makeBatchHarness({ receipts });
      await expect(
        service.createBatch({
          authUser: BRANCH_OPS_SG,
          payload: { product_id: 1, cooked_date: "2026-12-20", initial_quantity: 126, ingredient_cost_source: "RECIPE" },
        }),
      ).rejects.toMatchObject({ code: "BIZ-024" });
      expect(state.batches).toHaveLength(0);
      expect(state.receipts.find((r) => r.id === 14).remaining_quantity).toBe(3);
      expect(state.receipts.find((r) => r.id === 11).remaining_quantity).toBe(126);
      expect(state.snapshots).toHaveLength(0);
      expect(state.cashbook).toHaveLength(0);
    });

    it("BRANCH_OPS bị chặn tạo/sửa định mức; SALE_CSKH & SHIPPER bị chặn kho và định mức", async () => {
      const audits = [];
      const repo = {
        withTransaction: vi.fn(async (fn) => fn({ tx: true })),
        findRecipeById: vi.fn(async () => ({ id: 9, branch_id: 1, items: [] })),
        findBranchById: vi.fn(async () => BRANCH_SG),
        findProductById: vi.fn(async () => PRODUCT),
        findIngredientsByIds: vi.fn(async () => INGREDIENTS),
        insertRecipe: vi.fn(async () => 99),
        insertRecipeItems: vi.fn(async () => {}),
        updateRecipe: vi.fn(async () => 9),
      };
      const recipeService = createRecipeService({
        recipeRepository: repo,
        auditLogRepository: { recordAuditLog: vi.fn(async (e) => audits.push(e)) },
      });
      await expect(
        recipeService.createRecipe({ authUser: BRANCH_OPS_SG, payload: { branch_id: 1, product_id: 1, name: "Mẻ", items: [{ ingredient_id: 1, quantity_per_batch: 1 }] } }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      await expect(
        recipeService.updateRecipe({ authUser: BRANCH_OPS_SG, recipeId: 9, payload: { name: "Sửa" } }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      for (const user of [SALE_SG, SHIPPER_SG]) {
        await expect(recipeService.listRecipes({ authUser: user, query: {} })).rejects.toMatchObject({ code: "AUTH-002" });
      }
      expect(audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBeGreaterThanOrEqual(4);

      const ingredientService = createIngredientService({
        ingredientRepository: {
          withTransaction: vi.fn(async (fn) => fn({ tx: true })),
          findBranchById: vi.fn(async () => BRANCH_SG),
          findIngredientById: vi.fn(async () => ({ id: 1, is_active: true })),
          countReceiptPrefix: vi.fn(async () => 0),
          insertReceipt: vi.fn(async () => 101),
          findReceiptById: vi.fn(async () => ({ id: 101, receipt_code: "PN-SG-20261224-01" })),
          insertMovements: vi.fn(async (r) => r),
        },
        auditLogRepository: { recordAuditLog: vi.fn(async (e) => audits.push(e)) },
        cashbookRepository: { insertCashbookEntry: vi.fn(async () => ({ id: 1 })) },
      });
      for (const user of [SALE_SG, SHIPPER_SG, ACCOUNTANT_SG]) {
        await expect(
          ingredientService.createReceipt({
            authUser: user,
            payload: { ingredient_id: 1, received_date: "2026-12-24", quantity_received: 1, unit_cost_vnd: 10000 },
          }),
        ).rejects.toMatchObject({ code: "AUTH-002" });
      }
      await expect(
        ingredientService.createReceipt({
          authUser: BRANCH_OPS_SG,
          payload: { branch_id: 2, ingredient_id: 1, received_date: "2026-12-24", quantity_received: 1, unit_cost_vnd: 10000 },
        }),
      ).rejects.toMatchObject({ code: "AUTH-002" });
      expect(ADMIN.id).toBe(1);
    });
  });
});
