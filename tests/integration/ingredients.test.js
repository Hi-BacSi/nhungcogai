import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-ingredients-".padEnd(40, "0");

async function buildIngredientsHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);
  const users = new Map([
    ["1", { id: 1, username: "admin@local", full_name: "Chủ Shop", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.ADMIN, role_name: "Chủ shop", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null }] }],
    ["2", { id: 2, username: "sale.sg@local", full_name: "Sale SG", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.SALE_CSKH, role_name: "Sale SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["3", { id: 3, username: "bep.sg@local", full_name: "Bếp SG", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.BRANCH_OPS, role_name: "Vận hành SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["4", { id: 4, username: "shipper.sg@local", full_name: "Shipper SG", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.SHIPPER, role_name: "Giao hàng SG", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
    ["5", { id: 5, username: "ketoan@local", full_name: "Kế toán SG", password_hash: passwordHash, is_active: true, failed_login_attempts: 0, locked_until_at: null, assignments: [{ role_code: ROLES.ACCOUNTANT, role_name: "Kế toán", scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }] }],
  ]);
  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 500;
  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED", deleted_at: null },
    ],
    ingredients: [
      { id: 1, code: "DUONG", name: "Đường", unit: "kg", is_active: true, deleted_at: null },
    ],
    receipts: [],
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

  const ingredientRepository = {
    async withTransaction(fn) { return fn({ tx: true }); },
    async findBranchById(id) { return state.branches.find((b) => b.id === Number(id)) ?? null; },
    async listIngredients({ q, isActive, page = 1, limit = 20 }) {
      let rows = state.ingredients.filter((i) => !i.deleted_at);
      if (isActive != null) rows = rows.filter((i) => i.is_active === isActive);
      if (q) rows = rows.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));
      const start = (page - 1) * limit;
      return { data: rows.slice(start, start + limit), total: rows.length };
    },
    async findIngredientById(id) { return state.ingredients.find((i) => i.id === Number(id) && !i.deleted_at) ?? null; },
    async insertIngredient({ code, name, unit }) {
      const row = { id: nextId++, code, name, unit, is_active: true, created_at: new Date().toISOString() };
      state.ingredients.push(row);
      return row;
    },
    async updateIngredient(id, patch) {
      const row = state.ingredients.find((i) => i.id === Number(id));
      Object.assign(row, patch);
      return row;
    },
    async listReceipts({ branchId, isGlobal, branchIds, page = 1, limit = 20 }) {
      let rows = [...state.receipts];
      if (branchId != null) rows = rows.filter((r) => r.branch_id === Number(branchId));
      else if (!isGlobal) rows = rows.filter((r) => (branchIds ?? []).map(Number).includes(r.branch_id));
      const start = (page - 1) * limit;
      return { data: rows.slice(start, start + limit), total: rows.length };
    },
    async countReceiptPrefix() { return state.receipts.length; },
    async insertReceipt(row) {
      const id = nextId++;
      state.receipts.unshift({
        id, branch_id: row.branchId, branch_code: "SG", branch_name: "Sài Gòn",
        ingredient_id: row.ingredientId, ingredient_code: "DUONG", ingredient_name: "Đường", unit: "kg",
        created_by_user_id: row.createdByUserId, created_by_name: "Bếp SG",
        receipt_code: row.receiptCode, received_date: row.receivedDate,
        quantity_received: row.quantityReceived, remaining_quantity: row.quantityReceived,
        unit_cost_vnd: row.unitCostVnd, total_cost_vnd: row.totalCostVnd,
        funding_source: row.fundingSource, payment_channel: row.paymentChannel,
        note: row.note ?? null, created_at: new Date().toISOString(),
      });
      return id;
    },
    async findReceiptById(id) { return state.receipts.find((r) => r.id === Number(id)) ?? null; },
    async findReceiptsForUpdate({ branchId, ingredientId, receiptId }, _client) {
      return state.receipts
        .filter((r) => r.branch_id === branchId && r.ingredient_id === ingredientId && r.remaining_quantity > 0 && (receiptId == null || r.id === receiptId))
        .sort((a, b) => a.received_date.localeCompare(b.received_date) || a.id - b.id);
    },
    async findLatestUnitCost() { return state.receipts[0]?.unit_cost_vnd ?? null; },
    async updateReceiptRemainingBatch(updates) {
      for (const u of updates) {
        const row = state.receipts.find((r) => r.id === u.id);
        if (row) row.remaining_quantity = u.remainingQuantity;
      }
    },
    async insertMovements(rows) {
      const inserted = rows.map((r) => ({ id: nextId++, ...r }));
      state.movements.push(...inserted);
      return inserted;
    },
    async listStockRows({ branchId, isGlobal, branchIds, ingredientId }) {
      let bIds = state.branches.map((b) => b.id);
      if (branchId != null) bIds = [Number(branchId)];
      else if (!isGlobal) bIds = (branchIds ?? []).map(Number);
      const rows = [];
      for (const bid of bIds) {
        for (const ing of state.ingredients.filter((i) => !ingredientId || i.id === Number(ingredientId))) {
          const lots = state.receipts.filter((r) => r.branch_id === bid && r.ingredient_id === ing.id && r.remaining_quantity > 0);
          rows.push({
            branch_id: bid, branch_code: state.branches.find((b) => b.id === bid)?.code ?? "SG",
            branch_name: state.branches.find((b) => b.id === bid)?.name ?? "Sài Gòn",
            ingredient_id: ing.id, ingredient_code: ing.code, ingredient_name: ing.name, unit: ing.unit,
            on_hand: lots.reduce((s, r) => s + r.remaining_quantity, 0), lots,
          });
        }
      }
      return rows;
    },
    async listActiveLots() { return []; },
  };

  const app = createApp({
    authRepository, branchRepository, auditLogRepository, cashbookRepository, ingredientRepository,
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

const VALID_RECEIPT = {
  ingredient_id: 1,
  received_date: "2026-12-24",
  quantity_received: 5,
  unit_cost_vnd: 25000,
  funding_source: "BRANCH_FUND",
  payment_channel: "CASH",
};

describe("UC-38 /api/ingredients & /api/ingredient-stock — integration", () => {
  it("TC-150: BRANCH_OPS SG nhập 5 kg đường từ BRANCH_FUND → tồn 5, 1 dòng cashbook INGREDIENT_RECEIPT, audit", async () => {
    const { app, loginAs, state } = await buildIngredientsHarness();
    const bep = await loginAs("bep.sg@local");
    const res = await request(app).post("/api/ingredient-receipts").set("Cookie", bep).send(VALID_RECEIPT);
    expect(res.status).toBe(201);
    expect(res.body.quantity_received).toBe(5);
    expect(res.body.total_cost_vnd).toBe(125000);
    expect(state.cashbook).toHaveLength(1);
    expect(state.cashbook[0]).toMatchObject({
      branchId: 1, direction: "OUT", sourceType: "INGREDIENT_RECEIPT", amountVnd: 125000,
    });
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.INGREDIENT_RECEIPT_RECORDED)).toBe(true);

    const stock = await request(app).get("/api/ingredient-stock").set("Cookie", bep);
    expect(stock.status).toBe(200);
    expect(stock.body.data[0].on_hand).toBe(5);
  });

  it("TC-151: nhập 2 lô giá khác nhau và kiểm kê giảm trừ lô cũ trước (FIFO)", async () => {
    const { app, loginAs, state } = await buildIngredientsHarness();
    const bep = await loginAs("bep.sg@local");
    await request(app).post("/api/ingredient-receipts").set("Cookie", bep).send({ ...VALID_RECEIPT, quantity_received: 2, unit_cost_vnd: 20000, received_date: "2026-12-22" });
    await request(app).post("/api/ingredient-receipts").set("Cookie", bep).send({ ...VALID_RECEIPT, quantity_received: 5, unit_cost_vnd: 25000, received_date: "2026-12-23" });

    const adj = await request(app).post("/api/ingredient-stock/adjustments").set("Cookie", bep).send({
      branch_id: 1, ingredient_id: 1, actual_quantity: 4, reason: "Hao hụt đong đếm",
    });
    expect(adj.status).toBe(201);
    expect(adj.body.delta).toBe(-3);
    expect(state.receipts.find((r) => r.received_date === "2026-12-22").remaining_quantity).toBe(0);
    expect(state.receipts.find((r) => r.received_date === "2026-12-23").remaining_quantity).toBe(4);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.INGREDIENT_STOCK_ADJUSTED)).toBe(true);
  });

  it("TC-152: 401 khi chưa đăng nhập; SALE/SHIPPER/ACCOUNTANT ghi → 403 AUTH-002 + AUTH_DENIED; cross-branch BRANCH_OPS → 403", async () => {
    const { app, loginAs, state } = await buildIngredientsHarness();
    expect((await request(app).get("/api/ingredient-stock")).status).toBe(401);
    expect((await request(app).post("/api/ingredient-receipts").send(VALID_RECEIPT)).status).toBe(401);

    for (const username of ["sale.sg@local", "shipper.sg@local", "ketoan@local"]) {
      const cookie = await loginAs(username);
      const res = await request(app).post("/api/ingredient-receipts").set("Cookie", cookie).send(VALID_RECEIPT);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    const bep = await loginAs("bep.sg@local");
    const cross = await request(app).post("/api/ingredient-receipts").set("Cookie", bep).send({ ...VALID_RECEIPT, branch_id: 2 });
    expect(cross.status).toBe(403);
    expect(cross.body.code).toBe("AUTH-002");
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBeGreaterThanOrEqual(4);
  });

  it("validate: thiếu trường/ngày tương lai/số lượng <= 0 → 400/422", async () => {
    const { app, loginAs } = await buildIngredientsHarness();
    const bep = await loginAs("bep.sg@local");
    const missing = await request(app).post("/api/ingredient-receipts").set("Cookie", bep).send({ ingredient_id: 1 });
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe("VAL-001");

    const future = await request(app).post("/api/ingredient-receipts").set("Cookie", bep).send({ ...VALID_RECEIPT, received_date: "2099-01-01" });
    expect(future.status).toBe(422);
    expect(future.body.code).toBe("VAL-004");

    const badQty = await request(app).post("/api/ingredient-receipts").set("Cookie", bep).send({ ...VALID_RECEIPT, quantity_received: 0 });
    expect(badQty.status).toBe(422);
    expect(badQty.body.code).toBe("VAL-003");
  });
});
