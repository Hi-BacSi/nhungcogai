import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-customer-tags-".padEnd(40, "0");

async function buildTagHarness() {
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
  let nextId = 100;

  const state = {
    branches: [
      { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE", deleted_at: null },
      { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED", deleted_at: null },
    ],
    tags: [
      { id: 1, name: "Khách VIP", is_active: true, created_by_user_id: null },
      { id: 2, name: "Khách quen", is_active: true, created_by_user_id: null },
      { id: 3, name: "Bạn founder", is_active: true, created_by_user_id: null },
      { id: 4, name: "Khách sỉ / Đặt tiệc", is_active: true, created_by_user_id: null },
      { id: 5, name: "Thích ít ngọt", is_active: true, created_by_user_id: null },
      { id: 6, name: "Giao giờ hành chính", is_active: true, created_by_user_id: null },
      { id: 7, name: "Giao cuối tuần", is_active: true, created_by_user_id: null },
      { id: 8, name: "Khách văn phòng", is_active: true, created_by_user_id: null },
    ],
    customers: [
      {
        id: 10,
        phone: "0908111222",
        full_name: "Chị Lan",
        default_address: "1 Lê Lợi",
        primary_branch_id: 1,
        care_owner_user_id: 2,
        source_channel: "ZALO",
        tags: ["Khách VIP", "Thích ít ngọt"],
        note: null,
        has_prior_delivery_history: false,
        is_anonymized: false,
        care_status: "ACTIVE",
        loyalty_stamp_count: 0,
      },
      {
        id: 11,
        phone: "0908111333",
        full_name: "Anh Minh",
        default_address: "2 Lê Lợi",
        primary_branch_id: 1,
        care_owner_user_id: 2,
        source_channel: "FACEBOOK",
        tags: ["Khách VIP", "Khách quen"],
        note: null,
        has_prior_delivery_history: false,
        is_anonymized: false,
        care_status: "ACTIVE",
        loyalty_stamp_count: 0,
      },
    ],
    audits: [],
    failNextUniqueTag: false,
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

  const branchRepository = {
    async listBranches() { return { rows: state.branches, total: state.branches.length }; },
  };

  const auditLogRepository = {
    async recordAuditLog(entry) { state.audits.push({ id: nextId++, ...entry }); },
  };

  const customerRepository = {
    async withTransaction(fn) { return fn({ tx: true }); },
    async findByIdForUpdate(id) { return state.customers.find((c) => c.id === Number(id)) ?? null; },
    async findCustomerById(id) { return state.customers.find((c) => c.id === Number(id)) ?? null; },
    async findByPhone(phone) { return state.customers.find((c) => c.phone === phone) ?? null; },
    async updateCustomerFull(id, patch) {
      const c = state.customers.find((x) => x.id === Number(id));
      if (!c) return null;
      if (patch.tags !== undefined) c.tags = patch.tags;
      if (patch.note !== undefined) c.note = patch.note;
      return { ...c };
    },
    async listActiveBranches() { return state.branches.filter((b) => b.status === "ACTIVE"); },
    async findActiveUsersByUsernames(usernames) {
      const set = new Set(usernames.map((u) => u.toLowerCase()));
      return [...users.values()].filter((u) => set.has(u.username.toLowerCase()));
    },
    async findCustomersByPhones(phones) {
      const set = new Set(phones);
      return state.customers.filter((c) => set.has(c.phone));
    },
    async bulkInsertCustomers(rows) { return rows.map((r) => ({ id: nextId++, ...r })); },
    async bulkFillEmptyCustomers() {},
    async bulkInsertOpeningLoyaltyLedgers() { return []; },
  };

  const customerTagRepository = {
    async withTransaction(fn) { return fn({ tx: true }); },
    async listTags({ isActive = null } = {}) {
      return state.tags
        .filter((t) => isActive === null || t.is_active === isActive)
        .slice()
        .sort((a, b) => {
          if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
          const cmp = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
          return cmp !== 0 ? cmp : a.id - b.id;
        });
    },
    async listAll() { return this.listTags({}); },
    async findById(id) {
      const t = state.tags.find((x) => Number(x.id) === Number(id));
      return t ? { ...t } : null;
    },
    async findByIdForUpdate(id) {
      const t = state.tags.find((x) => Number(x.id) === Number(id));
      return t ? { ...t } : null;
    },
    async findByNormalizedName(lower) {
      return state.tags.find((t) => t.name.trim().toLowerCase() === lower) ?? null;
    },
    async createTag({ name, createdByUserId }) {
      if (state.failNextUniqueTag) {
        state.failNextUniqueTag = false;
        const err = new Error("duplicate key");
        err.code = "23505";
        err.constraint = "uq_customer_tags_name_active";
        throw err;
      }
      const row = { id: nextId++, name, is_active: true, created_by_user_id: createdByUserId };
      state.tags.push(row);
      return row;
    },
    async updateTag(id, { name, isActive }) {
      const cur = state.tags.find((t) => Number(t.id) === Number(id));
      if (!cur) return null;
      if (name !== undefined) cur.name = name;
      if (isActive !== undefined) cur.is_active = Boolean(isActive);
      return { ...cur };
    },
    async renameTagOnCustomers(oldName, newName) {
      let count = 0;
      for (const c of state.customers) {
        if (c.is_anonymized || !c.tags.includes(oldName)) continue;
        const seen = new Set();
        const next = [];
        for (const t of c.tags) {
          const mapped = t === oldName ? newName : t;
          if (!seen.has(mapped)) { seen.add(mapped); next.push(mapped); }
        }
        c.tags = next;
        count++;
      }
      return count;
    },
  };

  const app = createApp({
    authRepository,
    branchRepository,
    auditLogRepository,
    customerRepository,
    customerTagRepository,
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

describe("UC-35 /api/customer-tags — Danh mục nhãn khách dùng chung", () => {
  it("phân quyền & xác thực: 401 chưa đăng nhập; Sale/Sale GET 200; Sale POST/PATCH 403; 3 vai trò khác GET/POST/PATCH 403 + AUTH_DENIED", async () => {
    const { app, state, loginAs } = await buildTagHarness();
    const admin = await loginAs("admin@local");
    const sale = await loginAs("sale.sg@local");
    const bep = await loginAs("bep.sg@local");
    const shipper = await loginAs("shipper.sg@local");
    const ketoan = await loginAs("ketoan@local");

    const unauth = await request(app).get("/api/customer-tags");
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe("AUTH-001");

    const saleGet = await request(app).get("/api/customer-tags").set("Cookie", sale);
    expect(saleGet.status).toBe(200);
    expect(saleGet.body.data).toHaveLength(8);

    const salePost = await request(app).post("/api/customer-tags").set("Cookie", sale).send({ name: "Nhãn Sale" });
    expect(salePost.status).toBe(403);
    expect(salePost.body.code).toBe("AUTH-002");

    const salePatch = await request(app).patch("/api/customer-tags/1").set("Cookie", sale).send({ is_active: false });
    expect(salePatch.status).toBe(403);
    expect(salePatch.body.code).toBe("AUTH-002");

    for (const cookie of [bep, shipper, ketoan]) {
      const rGet = await request(app).get("/api/customer-tags").set("Cookie", cookie);
      expect(rGet.status).toBe(403);
      const rPost = await request(app).post("/api/customer-tags").set("Cookie", cookie).send({ name: "X" });
      expect(rPost.status).toBe(403);
      const rPatch = await request(app).patch("/api/customer-tags/1").set("Cookie", cookie).send({ is_active: false });
      expect(rPatch.status).toBe(403);
    }
    expect(state.audits.filter((a) => a.actionType === AUDIT_ACTIONS.AUTH_DENIED).length).toBe(11);

    const adminGet = await request(app).get("/api/customer-tags?is_active=true").set("Cookie", admin);
    expect(adminGet.status).toBe(200);
  });

  it("tạo nhãn: 201 + 400 VAL-001 (rỗng/>50) + 409 BIZ-018 (hoa/thường/khoảng trắng/NFC kể cả Ngưng dùng) + bắt 23505", async () => {
    const { app, state, loginAs } = await buildTagHarness();
    const admin = await loginAs("admin@local");

    const empty = await request(app).post("/api/customer-tags").set("Cookie", admin).send({ name: "   " });
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe("VAL-001");

    const tooLong = await request(app).post("/api/customer-tags").set("Cookie", admin).send({ name: "a".repeat(51) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.code).toBe("VAL-001");

    const nfdDup = await request(app).post("/api/customer-tags").set("Cookie", admin)
      .send({ name: "  kha\u0301ch   VIP  ".normalize("NFD") });
    expect(nfdDup.status).toBe(409);
    expect(nfdDup.body.code).toBe("BIZ-018");

    // Tạo nhãn mới rồi tắt Ngưng dùng, sau đó tạo lại trùng tên vẫn 409 BIZ-018
    const created = await request(app).post("/api/customer-tags").set("Cookie", admin).send({ name: "  Khách   Thân Thiết " });
    expect(created.status).toBe(201);
    expect(created.body.tag.name).toBe("Khách Thân Thiết");
    expect(state.audits.some((a) => a.actionType === AUDIT_ACTIONS.CUSTOMER_TAG_CREATED)).toBe(true);

    const off = await request(app).patch(`/api/customer-tags/${created.body.tag.id}`).set("Cookie", admin).send({ is_active: false });
    expect(off.status).toBe(200);
    expect(off.body.tag.is_active).toBe(false);

    const dupInactive = await request(app).post("/api/customer-tags").set("Cookie", admin).send({ name: "khách thân thiết" });
    expect(dupInactive.status).toBe(409);
    expect(dupInactive.body.code).toBe("BIZ-018");

    // Mô phỏng race condition PG unique 23505 → 409 BIZ-018
    state.failNextUniqueTag = true;
    const race = await request(app).post("/api/customer-tags").set("Cookie", admin).send({ name: "Nhãn Race" });
    expect(race.status).toBe(409);
    expect(race.body.code).toBe("BIZ-018");
  });

  it("Promise.all gửi đúp song song tạo cùng 1 tên nhãn → đúng 1×201 + 1×409 BIZ-018", async () => {
    const { app, loginAs } = await buildTagHarness();
    const admin = await loginAs("admin@local");
    const [r1, r2] = await Promise.all([
      request(app).post("/api/customer-tags").set("Cookie", admin).send({ name: "Nhãn Song Song" }),
      request(app).post("/api/customer-tags").set("Cookie", admin).send({ name: "Nhãn Song Song" }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it("PATCH đổi tên đồng bộ customers.tags + updated_customers_count; 404 APP-002; chỉnh Ngưng dùng vẫn lọc được; thứ tự trả về", async () => {
    const { app, state, loginAs } = await buildTagHarness();
    const admin = await loginAs("admin@local");

    const notFound = await request(app).patch("/api/customer-tags/999").set("Cookie", admin).send({ is_active: false });
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe("APP-002");

    const emptyPatch = await request(app).patch("/api/customer-tags/1").set("Cookie", admin).send({});
    expect(emptyPatch.status).toBe(400);
    expect(emptyPatch.body.code).toBe("VAL-001");

    const renamed = await request(app).patch("/api/customer-tags/1").set("Cookie", admin).send({ name: "Khách VIP Mới" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.tag.name).toBe("Khách VIP Mới");
    expect(renamed.body.updated_customers_count).toBe(2);
    expect(state.customers.find((c) => c.id === 10).tags).toEqual(["Khách VIP Mới", "Thích ít ngọt"]);

    // Tắt Ngưng dùng nhãn vừa đổi tên → khách cũ vẫn giữ nhãn và vẫn lọc được
    const off = await request(app).patch("/api/customer-tags/1").set("Cookie", admin).send({ is_active: false });
    expect(off.status).toBe(200);
    expect(off.body.tag.is_active).toBe(false);
    expect(state.customers.find((c) => c.id === 10).tags).toEqual(["Khách VIP Mới", "Thích ít ngọt"]);

    // Thứ tự GET: is_active DESC, LOWER(name) ASC, id ASC (nhóm true đứng trước, nhóm false đứng cuối)
    const listed = await request(app).get("/api/customer-tags").set("Cookie", admin);
    expect(listed.status).toBe(200);
    expect(listed.body.data[0].is_active).toBe(true);
    expect(listed.body.data[0].name).toBe("Bạn founder");
    expect(listed.body.data.at(-1).is_active).toBe(false);
    expect(listed.body.data.at(-1).name).toBe("Khách VIP Mới");

    // PATCH khách cũ: giữ nguyên nhãn Ngưng dùng → 200; gắn nhãn Ngưng dùng cho khách không có → 400 VAL-001
    const keep = await request(app).patch("/api/customers/10").set("Cookie", admin)
      .send({ tags: ["Khách VIP Mới", "Thích ít ngọt"] });
    expect(keep.status).toBe(200);

    state.customers.push({
      id: 12, phone: "0908111444", full_name: "Khách Chưa Có", default_address: null,
      primary_branch_id: 1, care_owner_user_id: 2, source_channel: "ZALO", tags: ["Thích ít ngọt"],
      note: null, has_prior_delivery_history: false, is_anonymized: false, care_status: "ACTIVE", loyalty_stamp_count: 0,
    });
    const forbiddenAdd = await request(app).patch("/api/customers/12").set("Cookie", admin)
      .send({ tags: ["Thích ít ngọt", "Khách VIP Mới"] });
    expect(forbiddenAdd.status).toBe(400);
    expect(forbiddenAdd.body.code).toBe("VAL-001");

    const tooMany = await request(app).patch("/api/customers/12").set("Cookie", admin)
      .send({ tags: ["A", "B", "C", "D", "E", "F"] });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.code).toBe("VAL-001");
  });

  it("UC-36 import CSV: nhãn không tồn tại/ngưng dùng → báo lỗi dòng TAG_NOT_FOUND/TAG_INACTIVE (không tạo nhãn rác); COMMIT không dòng hợp lệ → 422 BIZ-019", async () => {
    const { app, state, loginAs } = await buildTagHarness();
    const admin = await loginAs("admin@local");
    const tagsCountBefore = state.tags.length;

    await request(app).patch("/api/customer-tags/2").set("Cookie", admin).send({ is_active: false });

    const preview = await request(app).post("/api/customers/imports").set("Cookie", admin).send({
      mode: "PREVIEW",
      rows: [
        { phone: "0908777001", full_name: "Khách Lạ Nhãn", tags: "Nhãn Lạ" },
        { phone: "0908777002", full_name: "Khách Dùng Nhãn Tắt", tags: "Khách quen" },
      ],
    });
    expect(preview.status).toBe(200);
    expect(preview.body.summary.failed).toBe(2);
    expect(preview.body.results[0].issues).toContainEqual({ field: "tags", issue: "TAG_NOT_FOUND" });
    expect(preview.body.results[1].issues).toContainEqual({ field: "tags", issue: "TAG_INACTIVE" });

    const commitFail = await request(app).post("/api/customers/imports").set("Cookie", admin).send({
      mode: "COMMIT",
      rows: [{ phone: "0908777003", full_name: "Khách Lỗi", tags: "Nhãn Lạ" }],
    });
    expect(commitFail.status).toBe(422);
    expect(commitFail.body.code).toBe("BIZ-019");
    expect(state.tags.length).toBe(tagsCountBefore);
  });
});
