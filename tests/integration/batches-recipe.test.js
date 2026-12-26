import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-batches-recipe-".padEnd(40, "0");

async function buildRecipeBatchHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);
  const users = new Map([
    ["1", { id: 1, username: "admin@local", full_name: "Chủ Shop", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.ADMIN, scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }] }],
    ["2", { id: 2, username: "sale.sg@local", full_name: "Sale SG", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["3", { id: 3, username: "bep.sg@local", full_name: "Bếp SG", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["5", { id: 5, username: "ketoan@local", full_name: "Kế toán SG", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.ACCOUNTANT, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
  ]);
  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 900;

  const state = {
    branches: [{ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null }],
    products: [{ id: 1, name: "Sữa chua nếp cẩm", shelf_life_days: 9, unit_ref_cost_vnd: 4500, status: "ACTIVE" }],
    recipes: {
      1: {
        id: 9, branch_id: 1, product_id: 1, name: "Mẻ chuẩn 63 hũ", standard_output_quantity: 63, is_active: true,
        items: [
          { ingredient_id: 1, ingredient_code: "DUONG", ingredient_name: "Đường", unit: "kg", quantity_per_batch: 0.8 },
          { ingredient_id: 5, ingredient_code: "HU_DUNG", ingredient_name: "Hũ đựng", unit: "hũ", quantity_per_batch: 63 },
        ],
      },
    },
    receipts: [
      { id: 10, branch_id: 1, ingredient_id: 1, receipt_code: "PN-01", received_date: "2026-12-01", created_at: "2026-12-01T01:00:00Z", remaining_quantity: 0.5, unit_cost_vnd: 20000 },
      { id: 11, branch_id: 1, ingredient_id: 1, receipt_code: "PN-02", received_date: "2026-12-10", created_at: "2026-12-10T01:00:00Z", remaining_quantity: 2, unit_cost_vnd: 26000 },
      { id: 20, branch_id: 1, ingredient_id: 5, receipt_code: "PN-03", received_date: "2026-12-01", created_at: "2026-12-01T01:00:00Z", remaining_quantity: 63, unit_cost_vnd: 1000 },
      { id: 21, branch_id: 1, ingredient_id: 5, receipt_code: "PN-04", received_date: "2026-12-15", created_at: "2026-12-15T01:00:00Z", remaining_quantity: 100, unit_cost_vnd: 1200 },
    ],
    batches: [],
    batchIngredients: [],
    movements: [],
    cashbook: [],
    audits: [],
  };

  const authRepository = {
    async findUserByUsername(username) { return [...users.values()].find((u) => u.username === username) ?? null; },
    async findUserById(id) { return users.get(String(id)) ?? null; },
    async findActiveAssignmentsByUserId(id) { return users.get(String(id))?.assignments ?? []; },
    async resetFailedLogin() {},
    async incrementFailedLogin() {},
    async createSession({ userId, tokenHash, expiresAt }) {
      const s = { id: nextSessionId++, user_id: userId, token_hash: tokenHash, expires_at: expiresAt, revoked_at: null, created_at: new Date() };
      sessions.set(String(s.id), s);
      return s;
    },
    async findSessionById(id) { return sessions.get(String(id)) ?? null; },
    async findSessionByTokenHash(h) { return [...sessions.values()].find((s) => s.token_hash === h) ?? null; },
    async rotateSessionToken() { return true; },
    async revokeSessionById() {},
  };
  const branchRepository = { async listBranches() { return { rows: state.branches, total: state.branches.length }; } };
  const auditLogRepository = { async recordAuditLog(entry) { state.audits.push({ id: nextId++, ...entry }); } };
  const cashbookRepository = {
    async insertCashbookEntry(entry) {
      const row = { id: nextId++, ...entry };
      state.cashbook.push(row);
      return row;
    },
  };
  const productRepository = {
    async listProductOptions() {
      return state.products.map((p) => ({
        id: p.id, name: p.name, shelf_life_days: p.shelf_life_days,
        unit_sale_price_vnd: 9000, is_loyalty_eligible: true, combos: [],
      }));
    },
  };

  const batchRepository = {
    async withTransaction(fn) {
      // Simulated rollback snapshot for state.
      const snapshot = JSON.stringify({
        receipts: state.receipts, batches: state.batches,
        batchIngredients: state.batchIngredients, movements: state.movements, cashbook: state.cashbook,
      });
      try {
        return await fn({ tx: true });
      } catch (err) {
        const restored = JSON.parse(snapshot);
        state.receipts = restored.receipts;
        state.batches = restored.batches;
        state.batchIngredients = restored.batchIngredients;
        state.movements = restored.movements;
        state.cashbook = restored.cashbook;
        throw err;
      }
    },
    async listBatches({ from, to }) {
      const data = state.batches.filter((b) => b.cooked_date >= from && b.cooked_date <= to);
      return { data, total: data.length };
    },
    async findBranchById(id) { return state.branches.find((b) => b.id === Number(id)) ?? null; },
    async findProductById(id) { return state.products.find((p) => p.id === Number(id)) ?? null; },
    async generateBatchCode(branchCode, cookedDateYmd) {
      const prefix = `${branchCode}-${cookedDateYmd.replace(/-/g, "")}-`;
      return `${prefix}${String(state.batches.filter((b) => b.batch_code.startsWith(prefix)).length + 1).padStart(2, "0")}`;
    },
    async insertBatch(payload) {
      const row = {
        id: nextId++,
        branch_id: payload.branchId, branch_code: "SG", branch_name: "Sài Gòn",
        product_id: payload.productId, product_name: "Sữa chua nếp cẩm", shelf_life_days: 9,
        created_by_user_id: payload.createdByUserId, created_by_name: "Bếp SG",
        batch_code: payload.batchCode, cooked_date: payload.cookedDate, expires_at: payload.expiresAt,
        initial_quantity: payload.initialQuantity, remaining_quantity: payload.remainingQuantity,
        ingredient_cost_vnd: payload.ingredientCostVnd, unit_actual_cost_vnd: payload.unitActualCostVnd,
        funding_source: payload.fundingSource, purchase_note: payload.purchaseNote,
        recipe_id: payload.recipeId ?? null, ingredient_cost_source: payload.ingredientCostSource ?? "MANUAL",
        ingredients: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      };
      state.batches.push(row);
      return row;
    },
    async findActiveRecipe(branchId, productId, { recipeId } = {}) {
      const r = Object.values(state.recipes).find(
        (it) => Number(it.branch_id) === Number(branchId) && Number(it.product_id) === Number(productId) && it.is_active && (recipeId == null || Number(it.id) === Number(recipeId)),
      );
      return r ?? null;
    },
    async getOnHandByIngredients(branchId, ids) {
      const map = new Map();
      for (const id of ids) {
        map.set(Number(id), state.receipts.filter((r) => r.branch_id === branchId && r.ingredient_id === id && r.remaining_quantity > 0).reduce((s, r) => s + r.remaining_quantity, 0));
      }
      return map;
    },
    async findReceiptsForUpdateByIngredients({ branchId, ingredientIds }) {
      return state.receipts
        .filter((r) => r.branch_id === branchId && ingredientIds.includes(r.ingredient_id) && r.remaining_quantity > 0)
        .sort((a, b) => a.ingredient_id - b.ingredient_id || a.received_date.localeCompare(b.received_date) || a.id - b.id)
        .map((r) => ({ ...r }));
    },
    async updateReceiptRemainingBatch(updates) {
      for (const u of updates) {
        const row = state.receipts.find((r) => r.id === u.id);
        if (row) row.remaining_quantity = u.remainingQuantity;
      }
    },
    async insertBatchIngredients(rows) {
      const inserted = rows.map((r) => ({ id: nextId++, ...r }));
      state.batchIngredients.push(...inserted);
      return inserted;
    },
    async insertStockMovements(rows) {
      const inserted = rows.map((r) => ({ id: nextId++, ...r }));
      state.movements.push(...inserted);
      return inserted;
    },
  };

  const app = createApp({
    authRepository, branchRepository, auditLogRepository, productRepository, batchRepository,
    cashbookRepository,
    jwtSecret: TEST_JWT_SECRET, passwordRounds: 4,
    loginRateLimitOptions: { enabled: false }, customerSearchRateLimitOptions: { enabled: false },
  });
  async function loginAs(username) {
    const res = await request(app).post("/api/auth/login").send({ username, password: "MatKhauTest@123" });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"];
  }
  return { app, loginAs, state };
}

describe("Chặng 4 · UC-04 RECIPE FIFO + preview", () => {
  it("POST /api/batches/recipe-preview trả tỷ lệ 64/63 và trạng thái đủ/thiếu tồn", async () => {
    const { app, loginAs } = await buildRecipeBatchHarness();
    const bep = await loginAs("bep.sg@local");
    const res = await request(app).post("/api/batches/recipe-preview").set("Cookie", bep)
      .send({ product_id: 1, initial_quantity: 64 });
    expect(res.status).toBe(200);
    expect(res.body.recipe_id).toBe(9);
    expect(res.body.standard_output_quantity).toBe(63);
    expect(res.body.ratio).toBeCloseTo(1.0159, 4);
    const hu = res.body.lines.find((l) => l.ingredient_id === 5);
    expect(hu.quantity).toBe(64);
    expect(hu.on_hand).toBe(163);
    expect(hu.sufficient).toBe(true);
    const duong = res.body.lines.find((l) => l.ingredient_id === 1);
    expect(duong.quantity).toBeCloseTo(0.813, 3);
    expect(duong.on_hand).toBe(2.5);
    // 0.813 > 2.5? no -> sufficient true. Let's verify shortage below.
    expect(duong.sufficient).toBe(true);
  });

  it("Tạo mẻ RECIPE 64 hộp trừ FIFO lô cũ trước, ghi snapshot + ISSUE_BATCH, không ghi cashbook", async () => {
    const { app, loginAs, state } = await buildRecipeBatchHarness();
    const bep = await loginAs("bep.sg@local");
    const res = await request(app).post("/api/batches").set("Cookie", bep).send({
      product_id: 1, cooked_date: "2026-12-20", initial_quantity: 64, ingredient_cost_source: "RECIPE",
    });
    expect(res.status).toBe(201);
    expect(res.body.ingredient_cost_source).toBe("RECIPE");
    expect(res.body.funding_source).toBe("INGREDIENT_STOCK");
    // Đường: 0.5 kg * 20.000 = 10.000 + 0.313 kg * 26.000 = 8.138 -> 18.138
    // Hũ: 63 * 1.000 = 63.000 + 1 * 1.200 = 1.200 -> 64.200
    expect(res.body.ingredient_cost_vnd).toBe(18138 + 64200);
    expect(res.body.unit_actual_cost_vnd).toBe(Math.round((18138 + 64200) / 64));
    expect(state.cashbook).toHaveLength(0);
    expect(state.receipts.find((r) => r.id === 10).remaining_quantity).toBe(0);
    expect(state.receipts.find((r) => r.id === 11).remaining_quantity).toBeCloseTo(1.687, 3);
    expect(state.receipts.find((r) => r.id === 20).remaining_quantity).toBe(0);
    expect(state.receipts.find((r) => r.id === 21).remaining_quantity).toBe(99);
    expect(state.batchIngredients).toHaveLength(4);
    expect(state.movements).toHaveLength(4);
    expect(state.movements.every((m) => m.movementType === "ISSUE_BATCH" && m.quantityDelta < 0)).toBe(true);
    expect(res.body.ingredients).toHaveLength(4);
  });

  it("Thiếu tồn 1 nguyên liệu → 409 BIZ-024, rollback toàn bộ không tạo lô/trừ kho", async () => {
    const { app, loginAs, state } = await buildRecipeBatchHarness();
    // Giảm hũ xuống không đủ 64
    state.receipts.find((r) => r.id === 20).remaining_quantity = 10;
    state.receipts.find((r) => r.id === 21).remaining_quantity = 20;
    const bep = await loginAs("bep.sg@local");
    const res = await request(app).post("/api/batches").set("Cookie", bep).send({
      product_id: 1, cooked_date: "2026-12-20", initial_quantity: 64, ingredient_cost_source: "RECIPE",
    });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("BIZ-024");
    expect(state.batches).toHaveLength(0);
    expect(state.batchIngredients).toHaveLength(0);
    expect(state.movements).toHaveLength(0);
    expect(state.cashbook).toHaveLength(0);
    expect(state.receipts.find((r) => r.id === 10).remaining_quantity).toBe(0.5);
  });

  it("Chưa có định mức active → 422 BIZ-026; MANUAL cũ vẫn ghi cashbook bình thường", async () => {
    const { app, loginAs, state } = await buildRecipeBatchHarness();
    state.recipes = {};
    const bep = await loginAs("bep.sg@local");
    const recipeRes = await request(app).post("/api/batches").set("Cookie", bep).send({
      product_id: 1, cooked_date: "2026-12-20", initial_quantity: 64, ingredient_cost_source: "RECIPE",
    });
    expect(recipeRes.status).toBe(422);
    expect(recipeRes.body.code).toBe("BIZ-026");

    const manualRes = await request(app).post("/api/batches").set("Cookie", bep).send({
      product_id: 1, cooked_date: "2026-12-20", initial_quantity: 64, ingredient_cost_vnd: 250000,
    });
    expect(manualRes.status).toBe(201);
    expect(manualRes.body.ingredient_cost_source).toBe("MANUAL");
    expect(manualRes.body.unit_actual_cost_vnd).toBe(3906);
    expect(state.cashbook).toHaveLength(1);
    expect(state.cashbook[0].sourceType).toBe("BATCH_INGREDIENT");
  });
});
