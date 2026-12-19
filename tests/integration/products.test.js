import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-products-".padEnd(36, "0");

async function buildProductsHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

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
          { role_code: ROLES.ACCOUNTANT, role_name: "Kế toán", scope_type: SCOPE_TYPES.GLOBAL, branch_id: null },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;
  let nextId = 100;

  const state = {
    products: [
      {
        id: 1,
        name: "Sữa chua nếp cẩm",
        shelf_life_days: 9,
        expiring_soon_days: 2,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
        status: "ACTIVE",
        is_loyalty_eligible: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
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
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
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
      const s = {
        id: nextSessionId++,
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      sessions.set(String(s.id), s);
      return s;
    },
    async findSessionById(id) {
      return sessions.get(String(id)) ?? null;
    },
    async findSessionByTokenHash(h) {
      return [...sessions.values()].find((s) => s.token_hash === h) ?? null;
    },
    async rotateSessionToken() {
      return true;
    },
    async revokeSessionById() {},
  };

  const branchRepository = {
    async listBranches() {
      return { rows: [{ id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" }], total: 1 };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextId++, ...entry });
    },
  };

  const productRepository = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async listProducts({ q, status, page = 1, limit = 20 }) {
      const filtered = state.products.filter((p) => {
        if (status && p.status !== status) return false;
        if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
        return true;
      });
      const offset = (page - 1) * limit;
      const data = filtered.slice(offset, offset + limit).map((p) => ({
        ...p,
        combos: state.combos.filter((c) => c.product_id === p.id),
      }));
      return { data, total: filtered.length };
    },
    async findProductById(id) {
      const p = state.products.find((item) => item.id === Number(id));
      if (!p) return null;
      return { ...p, combos: state.combos.filter((c) => c.product_id === p.id) };
    },
    async insertProduct(data) {
      if (state.products.some((p) => p.name.toLowerCase() === data.name.toLowerCase())) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_products_name_active";
        throw err;
      }
      const row = {
        id: nextId++,
        shelf_life_days: data.shelf_life_days,
        expiring_soon_days: data.expiring_soon_days ?? Math.min(2, data.shelf_life_days),
        unit_sale_price_vnd: data.unit_sale_price_vnd,
        unit_ref_cost_vnd: data.unit_ref_cost_vnd,
        status: "ACTIVE",
        is_loyalty_eligible: data.is_loyalty_eligible ?? false,
        name: data.name,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.products.push(row);
      return row;
    },
    async updateProduct(id, patch) {
      const p = state.products.find((item) => item.id === Number(id));
      if (!p) return null;
      if (
        patch.name &&
        state.products.some(
          (item) => item.id !== p.id && item.name.toLowerCase() === patch.name.toLowerCase(),
        )
      ) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_products_name_active";
        throw err;
      }
      Object.assign(p, patch, { updated_at: new Date().toISOString() });
      return { ...p };
    },
    async updateProductStatus(id, status) {
      const p = state.products.find((item) => item.id === Number(id));
      if (!p) return null;
      p.status = status;
      return { id: p.id, status: p.status };
    },
    async findComboById(id) {
      return state.combos.find((c) => c.id === Number(id)) ?? null;
    },
    async insertCombo(data) {
      if (state.combos.some((c) => c.product_id === data.product_id && c.name.toLowerCase() === data.name.toLowerCase())) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_product_combos_product_name_active";
        throw err;
      }
      if (state.combos.some((c) => c.product_id === data.product_id && c.paid_quantity === data.paid_quantity)) {
        const err = new Error("duplicate");
        err.code = "23505";
        err.constraint = "uq_product_combos_product_paid_active";
        throw err;
      }
      const row = {
        id: nextId++,
        product_id: data.product_id,
        name: data.name,
        paid_quantity: data.paid_quantity,
        bonus_quantity: data.bonus_quantity,
        combo_price_vnd: data.combo_price_vnd,
        is_active: data.is_active ?? true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.combos.push(row);
      return row;
    },
    async updateCombo(id, patch) {
      const c = state.combos.find((item) => item.id === Number(id));
      if (!c) return null;
      Object.assign(c, patch, { updated_at: new Date().toISOString() });
      return { ...c };
    },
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
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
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

describe("UC-02 Sản phẩm & Combo · API Integration", () => {
  it("trả 401 AUTH-001 khi chưa đăng nhập", async () => {
    const { app } = await buildProductsHarness();
    const requests = [
      ["get", "/api/products"],
      ["post", "/api/products"],
      ["patch", "/api/products/1"],
      ["patch", "/api/products/1/status"],
      ["post", "/api/products/1/combos"],
      ["patch", "/api/combos/10"],
    ];
    for (const [method, path] of requests) {
      const res = await request(app)[method](path);
      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTH-001");
    }
  });

  it("trả 403 AUTH-002 khi sai chức vụ (BRANCH_OPS/SHIPPER xem; SALE/ACCOUNTANT ghi)", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const [bep, shipper, sale, accountant] = await Promise.all([
      loginAs("bep.sg@local"),
      loginAs("shipper.sg@local"),
      loginAs("sale.sg@local"),
      loginAs("ketoan@local"),
    ]);

    // BRANCH_OPS & SHIPPER không được xem danh mục
    for (const cookie of [bep, shipper]) {
      const res = await request(app).get("/api/products").set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }

    // SALE_CSKH & ACCOUNTANT chỉ đọc — bị chặn ở mọi endpoint ghi
    const writeRequests = [
      ["post", "/api/products", { name: "Tên mới", shelf_life_days: 9, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 4500 }],
      ["patch", "/api/products/1", { unit_ref_cost_vnd: 4000 }],
      ["patch", "/api/products/1/status", { status: "DISCONTINUED" }],
      ["post", "/api/products/1/combos", { name: "Combo 10", paid_quantity: 10, bonus_quantity: 1, combo_price_vnd: 90000 }],
      ["patch", "/api/combos/10", { bonus_quantity: 1 }],
    ];
    for (const cookie of [sale, accountant]) {
      for (const [method, path, body] of writeRequests) {
        const req = request(app)[method](path).set("Cookie", cookie);
        const res = body ? await req.send(body) : await req;
        expect(res.status).toBe(403);
        expect(res.body.code).toBe("AUTH-002");
      }
    }
  });

  it("SALE_CSKH xem GET /api/products không nhận unit_ref_cost_vnd; ACCOUNTANT/ADMIN thấy giá vốn", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const sale = await loginAs("sale.sg@local");
    const accountant = await loginAs("ketoan@local");
    const admin = await loginAs("admin@local");

    const resSale = await request(app).get("/api/products").set("Cookie", sale);
    expect(resSale.status).toBe(200);
    expect(resSale.body.data[0]).not.toHaveProperty("unit_ref_cost_vnd");
    expect(resSale.body.data[0].unit_sale_price_vnd).toBe(9000);
    expect(resSale.body.data[0].combos[0].name).toBe("Combo 5");

    const resAccountant = await request(app).get("/api/products").set("Cookie", accountant);
    expect(resAccountant.status).toBe(200);
    expect(resAccountant.body.data[0].unit_ref_cost_vnd).toBe(4500);

    const resAdmin = await request(app).get("/api/products").set("Cookie", admin);
    expect(resAdmin.status).toBe(200);
    expect(resAdmin.body.data[0].unit_ref_cost_vnd).toBe(4500);
  });

  it("trả 400 VAL-001 khi thiếu trường, sai kiểu hoặc gửi trường lạ (.strict())", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const resMissing = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send({ name: "SP thiếu giá" });
    expect(resMissing.status).toBe(400);
    expect(resMissing.body.code).toBe("VAL-001");

    const resUnknownField = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send({
        name: "SP lạ trường",
        shelf_life_days: 9,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
        hacker: true,
      });
    expect(resUnknownField.status).toBe(400);
    expect(resUnknownField.body.code).toBe("VAL-001");

    const resBadQuery = await request(app)
      .get("/api/products?status=UNKNOWN")
      .set("Cookie", admin);
    expect(resBadQuery.status).toBe(400);
    expect(resBadQuery.body.code).toBe("VAL-001");

    const resEmptyPatch = await request(app)
      .patch("/api/products/1")
      .set("Cookie", admin)
      .send({});
    expect(resEmptyPatch.status).toBe(400);
    expect(resEmptyPatch.body.code).toBe("VAL-001");
  });

  it("trả 422 VAL-003 khi giá bán/giá vốn/hạn ≤ 0 hoặc bonus_quantity < 0", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const badProducts = [
      { name: "SP A", shelf_life_days: 9, unit_sale_price_vnd: 0, unit_ref_cost_vnd: 4500 },
      { name: "SP B", shelf_life_days: 9, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: -100 },
      { name: "SP C", shelf_life_days: 0, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 4500 },
    ];
    for (const body of badProducts) {
      const res = await request(app).post("/api/products").set("Cookie", admin).send(body);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe("VAL-003");
    }

    const resBadCombo = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send({ name: "Combo lỗi", paid_quantity: 10, bonus_quantity: -1, combo_price_vnd: 90000 });
    expect(resBadCombo.status).toBe(422);
    expect(resBadCombo.body.code).toBe("VAL-003");
  });

  it("trả 409 BIZ-001 khi trùng tên sản phẩm hoặc trùng combo", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const resDupProduct = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send({
        name: "sữa chua nếp cẩm",
        shelf_life_days: 9,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
      });
    expect(resDupProduct.status).toBe(409);
    expect(resDupProduct.body.code).toBe("BIZ-001");

    const resDupCombo = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send({ name: "Combo 5", paid_quantity: 10, bonus_quantity: 0, combo_price_vnd: 90000 });
    expect(resDupCombo.status).toBe(409);
    expect(resDupCombo.body.code).toBe("BIZ-001");
  });

  it("trả 404 APP-002 khi :id không tồn tại", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const resPatch = await request(app)
      .patch("/api/products/999")
      .set("Cookie", admin)
      .send({ unit_ref_cost_vnd: 4000 });
    expect(resPatch.status).toBe(404);
    expect(resPatch.body.code).toBe("APP-002");

    const resCombo = await request(app)
      .patch("/api/combos/999")
      .set("Cookie", admin)
      .send({ bonus_quantity: 1 });
    expect(resCombo.status).toBe(404);
    expect(resCombo.body.code).toBe("APP-002");
  });

  it("happy path: tạo, sửa, đổi trạng thái, tạo/sửa combo và ghi audit_logs", async () => {
    const { app, loginAs, state } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const created = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send({
        name: "Sữa chua dâu",
        shelf_life_days: 7,
        unit_sale_price_vnd: 10000,
        unit_ref_cost_vnd: 5000,
      });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("Sữa chua dâu");
    const productId = created.body.id;

    const updated = await request(app)
      .patch(`/api/products/${productId}`)
      .set("Cookie", admin)
      .send({ unit_ref_cost_vnd: 4000 });
    expect(updated.status).toBe(200);
    expect(updated.body.unit_ref_cost_vnd).toBe(4000);

    const statusRes = await request(app)
      .patch(`/api/products/${productId}/status`)
      .set("Cookie", admin)
      .send({ status: "DISCONTINUED" });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({ id: productId, status: "DISCONTINUED" });

    const combo = await request(app)
      .post(`/api/products/${productId}/combos`)
      .set("Cookie", admin)
      .send({ name: "Combo 10", paid_quantity: 10, bonus_quantity: 1, combo_price_vnd: 90000 });
    expect(combo.status).toBe(201);
    expect(combo.body.name).toBe("Combo 10");

    const updatedCombo = await request(app)
      .patch(`/api/combos/${combo.body.id}`)
      .set("Cookie", admin)
      .send({ bonus_quantity: 2 });
    expect(updatedCombo.status).toBe(200);
    expect(updatedCombo.body.bonus_quantity).toBe(2);

    const auditTypes = state.audits.map((a) => a.actionType);
    expect(auditTypes).toContain(AUDIT_ACTIONS.PRODUCT_PRICE_CHANGED);
    expect(auditTypes).toContain(AUDIT_ACTIONS.COMBO_CHANGED);
    const priceAudit = state.audits.find(
      (a) => a.actionType === AUDIT_ACTIONS.PRODUCT_PRICE_CHANGED && a.beforeValue,
    );
    expect(priceAudit.beforeValue.unit_ref_cost_vnd).toBe(5000);
    expect(priceAudit.afterValue.unit_ref_cost_vnd).toBe(4000);
  });
});

describe("Checklist UC-02 — Kiểm thử tiêu cực 4 hướng (người kiểm thử khó tính)", () => {
  it("Hướng 1: bỏ trống từng trường bắt buộc khi tạo sản phẩm → 400 VAL-001", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const base = {
      name: "Sản phẩm bỏ trống",
      shelf_life_days: 9,
      unit_sale_price_vnd: 9000,
      unit_ref_cost_vnd: 4500,
    };
    const requiredKeys = ["name", "shelf_life_days", "unit_sale_price_vnd", "unit_ref_cost_vnd"];
    for (const key of requiredKeys) {
      const body = { ...base };
      delete body[key];
      const res = await request(app).post("/api/products").set("Cookie", admin).send(body);
      expect(res.status, `thiếu ${key}`).toBe(400);
      expect(res.body.code, `thiếu ${key}`).toBe("VAL-001");
    }

    const emptyBody = await request(app).post("/api/products").set("Cookie", admin).send({});
    expect(emptyBody.status).toBe(400);
    expect(emptyBody.body.code).toBe("VAL-001");
  });

  it("Hướng 1: bỏ trống trường bắt buộc khi tạo combo, đổi trạng thái hoặc sửa combo → 400 VAL-001", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const comboBase = {
      name: "Combo thiếu trường",
      paid_quantity: 10,
      bonus_quantity: 0,
      combo_price_vnd: 90000,
    };
    for (const key of ["name", "paid_quantity", "bonus_quantity", "combo_price_vnd"]) {
      const body = { ...comboBase };
      delete body[key];
      const res = await request(app)
        .post("/api/products/1/combos")
        .set("Cookie", admin)
        .send(body);
      expect(res.status, `combo thiếu ${key}`).toBe(400);
      expect(res.body.code, `combo thiếu ${key}`).toBe("VAL-001");
    }

    const emptyStatus = await request(app)
      .patch("/api/products/1/status")
      .set("Cookie", admin)
      .send({});
    expect(emptyStatus.status).toBe(400);
    expect(emptyStatus.body.code).toBe("VAL-001");

    const emptyComboPatch = await request(app)
      .patch("/api/combos/10")
      .set("Cookie", admin)
      .send({});
    expect(emptyComboPatch.status).toBe(400);
    expect(emptyComboPatch.body.code).toBe("VAL-001");
  });

  it("Hướng 2: nhập chữ vào ô số hoặc số thập phân vào cột VND → 400 VAL-001", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const badCases = [
      {
        label: "giá bán là chữ",
        body: {
          name: "SP chữ",
          shelf_life_days: 9,
          unit_sale_price_vnd: "chín nghìn",
          unit_ref_cost_vnd: 4500,
        },
      },
      {
        label: "hạn dùng là chuỗi số",
        body: {
          name: "SP chuỗi",
          shelf_life_days: "9",
          unit_sale_price_vnd: 9000,
          unit_ref_cost_vnd: 4500,
        },
      },
      {
        label: "giá vốn số thập phân",
        body: {
          name: "SP thập phân",
          shelf_life_days: 9,
          unit_sale_price_vnd: 9000,
          unit_ref_cost_vnd: 4500.5,
        },
      },
    ];
    for (const item of badCases) {
      const res = await request(app).post("/api/products").set("Cookie", admin).send(item.body);
      expect(res.status, item.label).toBe(400);
      expect(res.body.code, item.label).toBe("VAL-001");
    }

    const badCombo = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send({ name: "Combo chữ", paid_quantity: "năm", bonus_quantity: 0, combo_price_vnd: 45000 });
    expect(badCombo.status).toBe(400);
    expect(badCombo.body.code).toBe("VAL-001");

    const badStatusEnum = await request(app)
      .patch("/api/products/1/status")
      .set("Cookie", admin)
      .send({ status: "DELETED" });
    expect(badStatusEnum.status).toBe(400);
    expect(badStatusEnum.body.code).toBe("VAL-001");
  });

  it("Hướng 2: giá trị biên vô lý (expiring_soon > shelf_life, giá 0, số hộp âm) → 422 VAL-003", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const badExpiring = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send({
        name: "SP cảnh báo vượt hạn",
        shelf_life_days: 9,
        expiring_soon_days: 10,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
      });
    expect(badExpiring.status).toBe(422);
    expect(badExpiring.body.code).toBe("VAL-003");

    const badComboPrice = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send({ name: "Combo giá 0", paid_quantity: 10, bonus_quantity: 0, combo_price_vnd: 0 });
    expect(badComboPrice.status).toBe(422);
    expect(badComboPrice.body.code).toBe("VAL-003");

    const badPaidQty = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send({ name: "Combo âm", paid_quantity: -5, bonus_quantity: 0, combo_price_vnd: 45000 });
    expect(badPaidQty.status).toBe(422);
    expect(badPaidQty.body.code).toBe("VAL-003");
  });

  it("Hướng 2: chuỗi dài 500 ký tự ở tên hoặc từ khóa tìm kiếm → 400 VAL-001", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");
    const longName = "A".repeat(500);

    const longProduct = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send({
        name: longName,
        shelf_life_days: 9,
        unit_sale_price_vnd: 9000,
        unit_ref_cost_vnd: 4500,
      });
    expect(longProduct.status).toBe(400);
    expect(longProduct.body.code).toBe("VAL-001");

    const longCombo = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send({ name: longName, paid_quantity: 10, bonus_quantity: 0, combo_price_vnd: 45000 });
    expect(longCombo.status).toBe(400);
    expect(longCombo.body.code).toBe("VAL-001");

    const longQuery = await request(app)
      .get(`/api/products?q=${encodeURIComponent(longName)}`)
      .set("Cookie", admin);
    expect(longQuery.status).toBe(400);
    expect(longQuery.body.code).toBe("VAL-001");
  });

  it("Hướng 2: :id rác trên URL và tham số query ngoài danh sách trắng → 400 VAL-001", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const badIds = [
      ["patch", "/api/products/abc", { unit_ref_cost_vnd: 4000 }],
      ["patch", "/api/products/0", { unit_ref_cost_vnd: 4000 }],
      ["patch", "/api/products/-1", { unit_ref_cost_vnd: 4000 }],
      ["patch", "/api/products/abc/status", { status: "DISCONTINUED" }],
      ["patch", "/api/combos/abc", { bonus_quantity: 1 }],
    ];
    for (const [method, url, body] of badIds) {
      const res = await request(app)[method](url).set("Cookie", admin).send(body);
      expect(res.status, `${method.toUpperCase()} ${url}`).toBe(400);
      expect(res.body.code, `${method.toUpperCase()} ${url}`).toBe("VAL-001");
    }

    const badQueries = [
      "/api/products?page=0",
      "/api/products?limit=101",
      "/api/products?sort=hacker:asc",
      "/api/products?fields=password_hash",
    ];
    for (const url of badQueries) {
      const res = await request(app).get(url).set("Cookie", admin);
      expect(res.status, url).toBe(400);
      expect(res.body.code, url).toBe("VAL-001");
    }
  });

  it("Hướng 3: gửi cùng 1 yêu cầu tạo sản phẩm 2 lần liên tiếp → lần 1 201, lần 2 409 BIZ-001 và chỉ có 1 bản ghi", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");
    const payload = {
      name: "Sữa chua chống trùng",
      shelf_life_days: 9,
      unit_sale_price_vnd: 9000,
      unit_ref_cost_vnd: 4500,
    };

    const first = await request(app).post("/api/products").set("Cookie", admin).send(payload);
    expect(first.status).toBe(201);

    const second = await request(app).post("/api/products").set("Cookie", admin).send(payload);
    expect(second.status).toBe(409);
    expect(second.body.code).toBe("BIZ-001");

    const list = await request(app)
      .get(`/api/products?q=${encodeURIComponent(payload.name)}`)
      .set("Cookie", admin);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
  });

  it("Hướng 3: gửi cùng 1 yêu cầu tạo combo 2 lần liên tiếp và trùng mốc paid_quantity → 409 BIZ-001", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");
    const comboPayload = {
      name: "Combo 10 chống trùng",
      paid_quantity: 10,
      bonus_quantity: 1,
      combo_price_vnd: 90000,
    };

    const first = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send(comboPayload);
    expect(first.status).toBe(201);

    const second = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send(comboPayload);
    expect(second.status).toBe(409);
    expect(second.body.code).toBe("BIZ-001");

    const sameThreshold = await request(app)
      .post("/api/products/1/combos")
      .set("Cookie", admin)
      .send({ name: "Combo tên khác cùng mốc", paid_quantity: 5, bonus_quantity: 0, combo_price_vnd: 45000 });
    expect(sameThreshold.status).toBe(409);
    expect(sameThreshold.body.code).toBe("BIZ-001");
  });

  it("Hướng 4: SALE_CSKH xin fields có unit_ref_cost_vnd vẫn không nhận được giá vốn", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const sale = await loginAs("sale.sg@local");

    const res = await request(app)
      .get("/api/products?fields=id,name,unit_ref_cost_vnd")
      .set("Cookie", sale);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).not.toHaveProperty("unit_ref_cost_vnd");
    expect(res.body.data[0]).toEqual({ id: 1, name: "Sữa chua nếp cẩm" });
  });

  it("Hướng 4: SALE_CSKH sắp xếp theo unit_ref_cost_vnd bị chặn 403 AUTH-002 và ghi audit AUTH_DENIED; ADMIN/ACCOUNTANT vẫn 200", async () => {
    const { app, loginAs, state } = await buildProductsHarness();
    const [sale, admin, accountant] = await Promise.all([
      loginAs("sale.sg@local"),
      loginAs("admin@local"),
      loginAs("ketoan@local"),
    ]);

    for (const url of [
      "/api/products?sort=unit_ref_cost_vnd:desc",
      "/api/products?sort=-unit_ref_cost_vnd",
    ]) {
      const res = await request(app).get(url).set("Cookie", sale);
      expect(res.status, url).toBe(403);
      expect(res.body.code, url).toBe("AUTH-002");
    }

    const deniedLogs = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedLogs.length).toBeGreaterThanOrEqual(2);

    const resAdmin = await request(app)
      .get("/api/products?sort=unit_ref_cost_vnd:desc")
      .set("Cookie", admin);
    expect(resAdmin.status).toBe(200);

    const resAccountant = await request(app)
      .get("/api/products?sort=unit_ref_cost_vnd:desc")
      .set("Cookie", accountant);
    expect(resAccountant.status).toBe(200);
  });

  it("Hướng 4: BRANCH_OPS và SHIPPER gọi cả 6 endpoint UC-02 đều 403 AUTH-002 và ghi audit AUTH_DENIED", async () => {
    const { app, loginAs, state } = await buildProductsHarness();
    const [bep, shipper] = await Promise.all([
      loginAs("bep.sg@local"),
      loginAs("shipper.sg@local"),
    ]);

    const calls = [
      ["get", "/api/products", undefined],
      ["post", "/api/products", { name: "SP trộm", shelf_life_days: 9, unit_sale_price_vnd: 9000, unit_ref_cost_vnd: 4500 }],
      ["patch", "/api/products/1", { unit_ref_cost_vnd: 1 }],
      ["patch", "/api/products/1/status", { status: "DISCONTINUED" }],
      ["post", "/api/products/1/combos", { name: "Combo trộm", paid_quantity: 10, bonus_quantity: 0, combo_price_vnd: 90000 }],
      ["patch", "/api/combos/10", { bonus_quantity: 2 }],
    ];

    let expectedDenied = 0;
    for (const cookie of [bep, shipper]) {
      for (const [method, url, body] of calls) {
        const req = request(app)[method](url).set("Cookie", cookie);
        const res = body ? await req.send(body) : await req;
        expect(res.status, `${method.toUpperCase()} ${url}`).toBe(403);
        expect(res.body.code).toBe("AUTH-002");
        expectedDenied += 1;
      }
    }

    const deniedLogs = state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedLogs.length).toBeGreaterThanOrEqual(expectedDenied);
  });

  it("Hướng 4: đổi :id trên URL sang sản phẩm/combo không tồn tại → 404 APP-002", async () => {
    const { app, loginAs } = await buildProductsHarness();
    const admin = await loginAs("admin@local");

    const statusNotFound = await request(app)
      .patch("/api/products/999999/status")
      .set("Cookie", admin)
      .send({ status: "DISCONTINUED" });
    expect(statusNotFound.status).toBe(404);
    expect(statusNotFound.body.code).toBe("APP-002");

    const comboNotFound = await request(app)
      .post("/api/products/999999/combos")
      .set("Cookie", admin)
      .send({ name: "Combo mồ côi", paid_quantity: 10, bonus_quantity: 0, combo_price_vnd: 45000 });
    expect(comboNotFound.status).toBe(404);
    expect(comboNotFound.body.code).toBe("APP-002");
  });
});
