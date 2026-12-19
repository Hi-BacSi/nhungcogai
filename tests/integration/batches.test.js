import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-batches-".padEnd(36, "0");

async function buildBatchesHarness() {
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
  let nextId = 500;

  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED", deleted_at: null },
    ],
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
      },
      {
        id: 2,
        name: "Sữa chua dâu tằm (ngưng mùa)",
        shelf_life_days: 7,
        expiring_soon_days: 2,
        unit_sale_price_vnd: 11000,
        unit_ref_cost_vnd: 5500,
        status: "DISCONTINUED",
        is_loyalty_eligible: false,
      },
    ],
    batches: [],
    audits: [],
    optionsIncludeRefCostCalls: [],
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
      return { rows: state.branches, total: state.branches.length };
    },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) {
      state.audits.push({ id: nextId++, ...entry });
    },
  };

  const productRepository = {
    async listProductOptions({ includeRefCost = false } = {}) {
      state.optionsIncludeRefCostCalls.push(includeRefCost);
      return state.products
        .filter((p) => p.status === "ACTIVE")
        .map((p) => ({
          id: p.id,
          name: p.name,
          shelf_life_days: p.shelf_life_days,
          unit_sale_price_vnd: p.unit_sale_price_vnd,
          is_loyalty_eligible: p.is_loyalty_eligible,
          ...(includeRefCost ? { unit_ref_cost_vnd: p.unit_ref_cost_vnd } : {}),
          combos: [],
        }));
    },
  };

  const batchRepository = {
    async withTransaction(fn) {
      return fn({ tx: true });
    },
    async listBatches({ branchIds, isGlobal, branchId, productId, q, from, to, page = 1, limit = 20 }) {
      let data = state.batches.filter(
        (b) => b.cooked_date >= from && b.cooked_date <= to,
      );
      if (branchId != null) {
        data = data.filter((b) => b.branch_id === Number(branchId));
      } else if (!isGlobal) {
        data = data.filter((b) => (branchIds ?? []).includes(String(b.branch_id)));
      }
      if (productId != null) {
        data = data.filter((b) => b.product_id === Number(productId));
      }
      if (q) {
        data = data.filter((b) => b.batch_code.includes(q));
      }
      const total = data.length;
      const offset = (page - 1) * limit;
      return { data: data.slice(offset, offset + limit), total };
    },
    async findBranchById(id) {
      const branch = state.branches.find((b) => b.id === Number(id));
      return branch ? { ...branch } : null;
    },
    async findProductById(id) {
      const product = state.products.find((p) => p.id === Number(id));
      return product ? { ...product } : null;
    },
    async generateBatchCode(branchCode, cookedDateYmd) {
      const prefix = `${branchCode}-${cookedDateYmd.replace(/-/g, "")}-`;
      const same = state.batches.filter((b) => b.batch_code.startsWith(prefix));
      return `${prefix}${String(same.length + 1).padStart(2, "0")}`;
    },
    async insertBatch(payload) {
      const branch = state.branches.find((b) => b.id === Number(payload.branchId));
      const product = state.products.find((p) => p.id === Number(payload.productId));
      const row = {
        id: nextId++,
        branch_id: payload.branchId,
        branch_code: branch?.code ?? null,
        branch_name: branch?.name ?? null,
        product_id: payload.productId,
        product_name: product?.name ?? null,
        shelf_life_days: product?.shelf_life_days ?? null,
        created_by_user_id: payload.createdByUserId,
        created_by_name: null,
        batch_code: payload.batchCode,
        cooked_date: payload.cookedDate,
        expires_at: payload.expiresAt,
        initial_quantity: payload.initialQuantity,
        remaining_quantity: payload.remainingQuantity,
        ingredient_cost_vnd: payload.ingredientCostVnd,
        unit_actual_cost_vnd: payload.unitActualCostVnd,
        funding_source: payload.fundingSource,
        purchase_note: payload.purchaseNote,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.batches.push(row);
      return row;
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    productRepository,
    batchRepository,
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

const VALID_BODY = {
  product_id: 1,
  cooked_date: "2026-12-12",
  initial_quantity: 64,
  ingredient_cost_vnd: 250000,
  funding_source: "BRANCH_FUND",
  purchase_note: "Bách Hóa Xanh Nguyễn Đình Chiểu",
};

describe("Checklist UC-04 · API Mẻ nấu và nhập lô (Integration)", () => {
  it("BRANCH_OPS Sài Gòn tạo mẻ 64 hộp/250.000đ và ADMIN tạo mẻ 260.000đ đúng giá vốn", async () => {
    const { app, loginAs, state } = await buildBatchesHarness();
    const bep = await loginAs("bep.sg@local");
    const admin = await loginAs("admin@local");

    const resBep = await request(app).post("/api/batches").set("Cookie", bep).send(VALID_BODY);
    expect(resBep.status).toBe(201);
    expect(resBep.body.batch_code).toBe("SG-20261212-01");
    expect(resBep.body.unit_actual_cost_vnd).toBe(3906);
    expect(resBep.body.expires_at).toBe("2026-12-21T23:59:59+07:00");
    expect(resBep.body.remaining_quantity).toBe(64);
    expect(resBep.body.branch_id).toBe(1);

    const resAdmin = await request(app)
      .post("/api/batches")
      .set("Cookie", admin)
      .send({ ...VALID_BODY, branch_id: 1, ingredient_cost_vnd: 260000 });
    expect(resAdmin.status).toBe(201);
    expect(resAdmin.body.unit_actual_cost_vnd).toBe(4063);
    expect(resAdmin.body.batch_code).toBe("SG-20261212-02");

    const list = await request(app)
      .get("/api/batches?from=2026-12-01&to=2026-12-31")
      .set("Cookie", admin);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(2);
    expect(list.body.meta).toEqual({ page: 1, limit: 20, total: 2, total_pages: 1 });
    expect(state.batches).toHaveLength(2);
  });

  it("GET /api/products/options trả shelf_life_days cho mọi vai trò, unit_ref_cost_vnd chỉ cho ADMIN/BRANCH_OPS/ACCOUNTANT", async () => {
    const { app, loginAs } = await buildBatchesHarness();
    const [admin, bep, accountant, sale] = await Promise.all([
      loginAs("admin@local"),
      loginAs("bep.sg@local"),
      loginAs("ketoan@local"),
      loginAs("sale.sg@local"),
    ]);

    for (const cookie of [admin, bep, accountant]) {
      const res = await request(app).get("/api/products/options").set("Cookie", cookie);
      expect(res.status).toBe(200);
      expect(res.body.data[0].shelf_life_days).toBe(9);
      expect(res.body.data[0].unit_ref_cost_vnd).toBe(4500);
    }

    const resSale = await request(app).get("/api/products/options").set("Cookie", sale);
    expect(resSale.status).toBe(200);
    expect(resSale.body.data[0].shelf_life_days).toBe(9);
    expect(resSale.body.data[0]).not.toHaveProperty("unit_ref_cost_vnd");
  });

  it("Hướng tiêu cực 1 — thiếu trường bắt buộc trả 400 VAL-001", async () => {
    const { app, loginAs } = await buildBatchesHarness();
    const bep = await loginAs("bep.sg@local");
    const admin = await loginAs("admin@local");

    const missing = [
      { ...VALID_BODY, product_id: undefined },
      { ...VALID_BODY, cooked_date: undefined },
      { ...VALID_BODY, initial_quantity: undefined },
      { ...VALID_BODY, ingredient_cost_vnd: undefined },
    ];
    for (const body of missing) {
      const res = await request(app).post("/api/batches").set("Cookie", bep).send(body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VAL-001");
    }

    // ADMIN bắt buộc truyền branch_id (thiếu -> 400 VAL-001 từ service)
    const resNoBranch = await request(app)
      .post("/api/batches")
      .set("Cookie", admin)
      .send(VALID_BODY);
    expect(resNoBranch.status).toBe(400);
    expect(resNoBranch.body.code).toBe("VAL-001");
  });

  it("Hướng tiêu cực 2 — sai kiểu, ngày vô lý, chuỗi > 500 ký tự, biên số học", async () => {
    const { app, loginAs, state } = await buildBatchesHarness();
    const bep = await loginAs("bep.sg@local");

    const formalErrors = [
      { ...VALID_BODY, cooked_date: "2026-02-30" },
      { ...VALID_BODY, initial_quantity: "sáu mươi" },
      { ...VALID_BODY, initial_quantity: 6.5 },
      { ...VALID_BODY, purchase_note: "x".repeat(501) },
      { ...VALID_BODY, hacker: true },
    ];
    for (const body of formalErrors) {
      const res = await request(app).post("/api/batches").set("Cookie", bep).send(body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VAL-001");
    }

    const resQtyZero = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, initial_quantity: 0 });
    expect(resQtyZero.status).toBe(422);
    expect(resQtyZero.body.code).toBe("VAL-003");

    const resCostZero = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, ingredient_cost_vnd: 0 });
    expect(resCostZero.status).toBe(422);
    expect(resCostZero.body.code).toBe("VAL-003");

    const resUnitBelowOne = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, ingredient_cost_vnd: 10 });
    expect(resUnitBelowOne.status).toBe(422);
    expect(resUnitBelowOne.body.code).toBe("VAL-003");

    const resFuture = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, cooked_date: "2030-01-01" });
    expect(resFuture.status).toBe(422);
    expect(resFuture.body.code).toBe("VAL-004");

    const resBadRange = await request(app)
      .get("/api/batches?from=2026-12-31&to=2026-12-01")
      .set("Cookie", bep);
    expect(resBadRange.status).toBe(422);
    expect(resBadRange.body.code).toBe("VAL-005");

    const resTooLong = await request(app)
      .get("/api/batches?from=2024-01-01&to=2026-12-31")
      .set("Cookie", bep);
    expect(resTooLong.status).toBe(422);
    expect(resTooLong.body.code).toBe("VAL-005");

    const resBadSort = await request(app)
      .get("/api/batches?sort=unit_actual_cost_vnd")
      .set("Cookie", bep);
    expect(resBadSort.status).toBe(400);
    expect(resBadSort.body.code).toBe("VAL-001");

    const resBadFields = await request(app)
      .get("/api/batches?fields=batch_code,password_hash")
      .set("Cookie", bep);
    expect(resBadFields.status).toBe(400);
    expect(resBadFields.body.code).toBe("VAL-001");

    const resBigLimit = await request(app).get("/api/batches?limit=101").set("Cookie", bep);
    expect(resBigLimit.status).toBe(400);
    expect(resBigLimit.body.code).toBe("VAL-001");

    const admin = await loginAs("admin@local");

    // Chi nhánh không tồn tại (ADMIN toàn hệ thống đi qua được AuthZ) -> 404 APP-002
    const resNoBranch = await request(app)
      .post("/api/batches")
      .set("Cookie", admin)
      .send({ ...VALID_BODY, branch_id: 99 });
    expect(resNoBranch.status).toBe(404);
    expect(resNoBranch.body.code).toBe("APP-002");

    const resNoProduct = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, product_id: 99 });
    expect(resNoProduct.status).toBe(404);
    expect(resNoProduct.body.code).toBe("APP-002");

    const resNotOpened = await request(app)
      .post("/api/batches")
      .set("Cookie", admin)
      .send({ ...VALID_BODY, branch_id: 2 });
    expect(resNotOpened.status).toBe(409);
    expect(resNotOpened.body.code).toBe("BIZ-003");

    const resDiscontinued = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, product_id: 2 });
    expect(resDiscontinued.status).toBe(400);
    expect(resDiscontinued.body.code).toBe("VAL-001");

    expect(state.batches).toHaveLength(0);
  });

  it("Hướng tiêu cực 3 — gửi đúp 2 POST liên tiếp sinh 2 mã lô tăng dần, không va unique", async () => {
    const { app, loginAs, state } = await buildBatchesHarness();
    const bep = await loginAs("bep.sg@local");

    const [first, second] = await Promise.all([
      request(app).post("/api/batches").set("Cookie", bep).send(VALID_BODY),
      request(app).post("/api/batches").set("Cookie", bep).send(VALID_BODY),
    ]);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const codes = state.batches.map((batch) => batch.batch_code).sort();
    expect(codes).toEqual(["SG-20261212-01", "SG-20261212-02"]);
    expect(new Set(codes).size).toBe(2);
  });

  it("Hướng tiêu cực 4 — 401 khi chưa đăng nhập, 403 sai chức vụ và chéo chi nhánh kèm audit AUTH_DENIED", async () => {
    const { app, loginAs, state } = await buildBatchesHarness();

    const anonymousList = await request(app).get("/api/batches");
    expect(anonymousList.status).toBe(401);
    expect(anonymousList.body.code).toBe("AUTH-001");
    const anonymousCreate = await request(app).post("/api/batches").send(VALID_BODY);
    expect(anonymousCreate.status).toBe(401);
    expect(anonymousCreate.body.code).toBe("AUTH-001");

    const sale = await loginAs("sale.sg@local");
    const shipper = await loginAs("shipper.sg@local");
    const accountant = await loginAs("ketoan@local");
    const bep = await loginAs("bep.sg@local");

    for (const cookie of [sale, shipper]) {
      const resList = await request(app).get("/api/batches").set("Cookie", cookie);
      expect(resList.status).toBe(403);
      expect(resList.body.code).toBe("AUTH-002");
      const resCreate = await request(app)
        .post("/api/batches")
        .set("Cookie", cookie)
        .send(VALID_BODY);
      expect(resCreate.status).toBe(403);
      expect(resCreate.body.code).toBe("AUTH-002");
    }

    // Kế toán chỉ đọc: GET 200 nhưng POST 403
    const resAccList = await request(app).get("/api/batches").set("Cookie", accountant);
    expect(resAccList.status).toBe(200);
    const resAccCreate = await request(app)
      .post("/api/batches")
      .set("Cookie", accountant)
      .send(VALID_BODY);
    expect(resAccCreate.status).toBe(403);
    expect(resAccCreate.body.code).toBe("AUTH-002");

    // BRANCH_OPS SG truyền chi nhánh Bảo Lộc -> 403 AUTH-002 cho cả GET và POST
    const resCrossList = await request(app)
      .get("/api/batches?branch_id=2")
      .set("Cookie", bep);
    expect(resCrossList.status).toBe(403);
    expect(resCrossList.body.code).toBe("AUTH-002");

    const resCrossCreate = await request(app)
      .post("/api/batches")
      .set("Cookie", bep)
      .send({ ...VALID_BODY, branch_id: 2 });
    expect(resCrossCreate.status).toBe(403);
    expect(resCrossCreate.body.code).toBe("AUTH-002");

    expect(state.batches).toHaveLength(0);
    const deniedLogs = state.audits.filter(
      (entry) => entry.actionType === AUDIT_ACTIONS.AUTH_DENIED,
    );
    expect(deniedLogs.length).toBeGreaterThan(0);
    expect(
      deniedLogs.some(
        (entry) => entry.entityType === "production_batches" && entry.branchId === 2,
      ),
    ).toBe(true);
  });
});