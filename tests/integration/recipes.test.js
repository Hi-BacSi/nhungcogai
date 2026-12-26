import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-recipes-".padEnd(40, "0");

async function buildRecipesHarness() {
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
  let nextId = 700;
  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "ACTIVE", deleted_at: null },
    ],
    products: [{ id: 1, name: "Sữa chua nếp cẩm" }],
    ingredients: [
      { id: 1, code: "DUONG", name: "Đường", unit: "kg", is_active: true, deleted_at: null },
      { id: 2, code: "MUOI", name: "Muối", unit: "kg", is_active: true, deleted_at: null },
      { id: 3, code: "SUA_DAC", name: "Sữa đặc", unit: "hộp", is_active: true, deleted_at: null },
      { id: 4, code: "SUA_TUOI", name: "Sữa tươi", unit: "hộp", is_active: true, deleted_at: null },
      { id: 5, code: "HU_DUNG", name: "Hũ đựng", unit: "hũ", is_active: true, deleted_at: null },
      { id: 6, code: "NEP_CAM", name: "Nếp cẩm", unit: "kg", is_active: true, deleted_at: null },
    ],
    recipes: [
      {
        id: 400, branch_id: 2, branch_code: "BL", branch_name: "Bảo Lộc",
        product_id: 1, product_name: "Sữa chua nếp cẩm", created_by_user_id: 1,
        created_by_name: "Chủ Shop", name: "Mẻ Bảo Lộc", standard_output_quantity: 63,
        is_active: true, items: [{ ingredient_id: 1, ingredient_code: "DUONG", ingredient_name: "Đường", unit: "kg", quantity_per_batch: 0.8 }],
      },
    ],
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
  const productRepository = {
    async listOptions() { return state.products; },
  };
  const ingredientRepository = {
    async listIngredients() { return { data: state.ingredients, total: state.ingredients.length }; },
  };

  function enrichRecipe(recipe) {
    const branch = state.branches.find((b) => b.id === recipe.branch_id);
    return {
      ...recipe,
      branch_name: branch?.name ?? "",
      branch_code: branch?.code ?? "",
      product_name: state.products.find((p) => p.id === recipe.product_id)?.name ?? "",
      items: recipe.items.map((it) => {
        const ing = state.ingredients.find((i) => i.id === it.ingredient_id);
        return { ...it, ingredient_name: ing?.name, unit: ing?.unit };
      }),
    };
  }

  const recipeRepository = {
    async withTransaction(fn) { return fn({ tx: true }); },
    async findBranchById(id) { return state.branches.find((b) => b.id === Number(id) && !b.deleted_at) ?? null; },
    async findProductById(id) { return state.products.find((p) => p.id === Number(id)) ?? null; },
    async findIngredientsByIds(ids) { return state.ingredients.filter((i) => ids.includes(i.id)); },
    async listRecipes({ branchId, isGlobal, branchIds, productId, isActive, page = 1, limit = 20 }) {
      let rows = [...state.recipes];
      if (branchId != null) rows = rows.filter((r) => r.branch_id === Number(branchId));
      else if (!isGlobal) rows = rows.filter((r) => (branchIds ?? []).map(Number).includes(r.branch_id));
      if (productId != null) rows = rows.filter((r) => r.product_id === Number(productId));
      if (isActive != null) rows = rows.filter((r) => r.is_active === isActive);
      const start = (page - 1) * limit;
      return { data: rows.slice(start, start + limit).map(enrichRecipe), total: rows.length };
    },
    async findRecipeById(id) {
      const found = state.recipes.find((r) => r.id === Number(id));
      return found ? enrichRecipe(found) : null;
    },
    async insertRecipe(row) {
      const dup = state.recipes.find((r) => r.branch_id === row.branchId && r.product_id === row.productId && r.is_active);
      if (dup) throw Object.assign(new Error("duplicate"), { code: "23505" });
      const id = nextId++;
      state.recipes.push({
        id, branch_id: row.branchId, product_id: row.productId, created_by_user_id: row.createdByUserId,
        name: row.name, standard_output_quantity: row.standardOutputQuantity, is_active: true, items: [],
      });
      return id;
    },
    async insertRecipeItems(recipeId, items) {
      const row = state.recipes.find((r) => r.id === recipeId);
      row.items = items.map((it) => ({ ingredient_id: it.ingredientId, quantity_per_batch: it.quantityPerBatch }));
    },
    async softDeleteRecipeItems(recipeId) {
      const row = state.recipes.find((r) => r.id === recipeId);
      row.items = [];
    },
    async updateRecipe(id, patch) {
      const row = state.recipes.find((r) => r.id === Number(id));
      Object.assign(row, patch);
      return row.id;
    },
  };

  const app = createApp({
    authRepository, branchRepository, auditLogRepository,
    productRepository, ingredientRepository, recipeRepository,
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

const SG_63_ITEMS = [
  { ingredient_id: 5, quantity_per_batch: 63 },
  { ingredient_id: 4, quantity_per_batch: 2 },
  { ingredient_id: 3, quantity_per_batch: 2 },
  { ingredient_id: 6, quantity_per_batch: 0.5 },
  { ingredient_id: 1, quantity_per_batch: 0.8 },
  { ingredient_id: 2, quantity_per_batch: 0.02 },
];

describe("UC-39 /api/recipes — integration", () => {
  it("TC-153: ADMIN tạo định mức SG 63 hũ 6 nguyên liệu → GET trả đủ 6 dòng", async () => {
    const { app, loginAs, state } = await buildRecipesHarness();
    const admin = await loginAs("admin@local");
    const created = await request(app).post("/api/recipes").set("Cookie", admin).send({
      branch_id: 1, product_id: 1, name: "Mẻ chuẩn 63 hũ", standard_output_quantity: 63, items: SG_63_ITEMS,
    });
    expect(created.status).toBe(201);
    expect(created.body.items).toHaveLength(6);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.RECIPE_CREATED)).toBe(true);

    const list = await request(app).get("/api/recipes?branch_id=1&product_id=1").set("Cookie", admin);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].items).toHaveLength(6);
    expect(list.body.meta.total).toBe(1);
  });

  it("TC-154: ADMIN sửa đường 0.8→0.7 → RECIPE_UPDATED; mẻ cũ không bị đổi snapshot", async () => {
    const { app, loginAs, state } = await buildRecipesHarness();
    const admin = await loginAs("admin@local");
    const created = await request(app).post("/api/recipes").set("Cookie", admin).send({
      branch_id: 1, product_id: 1, name: "Mẻ chuẩn 63 hũ", items: SG_63_ITEMS,
    });
    const id = created.body.id;
    const nextItems = SG_63_ITEMS.map((it) => (it.ingredient_id === 1 ? { ...it, quantity_per_batch: 0.7 } : it));
    const patched = await request(app).patch(`/api/recipes/${id}`).set("Cookie", admin).send({ items: nextItems });
    expect(patched.status).toBe(200);
    expect(patched.body.items.find((it) => it.ingredient_id === 1).quantity_per_batch).toBe(0.7);
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.RECIPE_UPDATED)).toBe(true);

    const detail = await request(app).get(`/api/recipes/${id}`).set("Cookie", admin);
    expect(detail.status).toBe(200);
    expect(detail.body.recipe.name).toBe("Mẻ chuẩn 63 hũ");
    expect(detail.body.items.find((it) => it.ingredient_id === 1).quantity_per_batch).toBe(0.7);
  });

  it("TC-155: BRANCH_OPS/ACCOUNTANT chỉ xem CN mình, không sửa; SALE/SHIPPER 403 AUTH-002 + AUTH_DENIED", async () => {
    const { app, loginAs, state } = await buildRecipesHarness();
    expect((await request(app).get("/api/recipes")).status).toBe(401);

    const bep = await loginAs("bep.sg@local");
    const bepList = await request(app).get("/api/recipes").set("Cookie", bep);
    expect(bepList.status).toBe(200);
    expect(bepList.body.data.every((r) => r.branch_id === 1)).toBe(true);
    const bepCross = await request(app).get("/api/recipes/400").set("Cookie", bep);
    expect(bepCross.status).toBe(403);
    expect(bepCross.body.code).toBe("AUTH-002");
    const bepWrite = await request(app).post("/api/recipes").set("Cookie", bep).send({
      branch_id: 1, product_id: 1, name: "X", items: [{ ingredient_id: 1, quantity_per_batch: 1 }],
    });
    expect(bepWrite.status).toBe(403);

    const ketoan = await loginAs("ketoan@local");
    const ktList = await request(app).get("/api/recipes?branch_id=1").set("Cookie", ketoan);
    expect(ktList.status).toBe(200);
    const ktPatch = await request(app).patch("/api/recipes/400").set("Cookie", ketoan).send({ name: "Sửa" });
    expect(ktPatch.status).toBe(403);

    for (const username of ["sale.sg@local", "shipper.sg@local"]) {
      const cookie = await loginAs(username);
      const res = await request(app).get("/api/recipes").set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBeGreaterThanOrEqual(5);
  });

  it("validate: thiếu trường → 400 VAL-001; chuẩn/lượng <= 0 → 422 VAL-003; trùng định mức active → 409 BIZ-025", async () => {
    const { app, loginAs } = await buildRecipesHarness();
    const admin = await loginAs("admin@local");

    const missing = await request(app).post("/api/recipes").set("Cookie", admin).send({ branch_id: 1 });
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe("VAL-001");

    const badQty = await request(app).post("/api/recipes").set("Cookie", admin).send({
      branch_id: 1, product_id: 1, name: "X", items: [{ ingredient_id: 1, quantity_per_batch: 0 }],
    });
    expect(badQty.status).toBe(422);
    expect(badQty.body.code).toBe("VAL-003");

    const dup = await request(app).post("/api/recipes").set("Cookie", admin).send({
      branch_id: 2, product_id: 1, name: "Trùng BL", items: [{ ingredient_id: 1, quantity_per_batch: 1 }],
    });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe("BIZ-025");
  });
});
