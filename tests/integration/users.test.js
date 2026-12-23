import { describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { AUDIT_ACTIONS } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";

const TEST_JWT_SECRET = "test-key-orders-".padEnd(36, "0");

function extractCookiePairs(setCookieHeaders = []) {
  return setCookieHeaders.map((raw) => raw.split(";")[0]).join("; ");
}

async function buildUsersAppHarness() {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const branches = [
    { id: 1, code: "SG", name: "Sài Gòn", status: "ACTIVE" },
    { id: 2, code: "BL", name: "Bảo Lộc", status: "NOT_OPENED" },
  ];
  const roles = [
    { id: 1, code: "ADMIN", name: "Chủ shop (Admin)", is_single_branch_required: false, is_global_scope_required: true },
    { id: 2, code: "SALE_CSKH", name: "Sale & CSKH", is_single_branch_required: false, is_global_scope_required: false },
    { id: 3, code: "BRANCH_OPS", name: "Vận hành chi nhánh (Bếp & Kho)", is_single_branch_required: true, is_global_scope_required: false },
    { id: 4, code: "SHIPPER", name: "Giao hàng (Shipper nội bộ)", is_single_branch_required: false, is_global_scope_required: false },
    { id: 5, code: "ACCOUNTANT", name: "Kế toán", is_single_branch_required: false, is_global_scope_required: true },
  ];

  const users = new Map();
  const sessions = new Map();
  const auditLogs = [];
  let nextUserId = 10;
  let nextSessionId = 1;

  function makeAssignments(roleCode, branchId = null) {
    const role = roles.find((r) => r.code === roleCode);
    const branch = branchId ? branches.find((b) => b.id === branchId) : null;
    return [{
      role_code: role.code,
      role_name: role.name,
      scope_type: roleCode === "ADMIN" || roleCode === "ACCOUNTANT" ? "GLOBAL" : "BRANCH",
      branch_id: roleCode === "ADMIN" || roleCode === "ACCOUNTANT" ? null : branchId,
      branch_code: branch?.code ?? null,
      branch_name: branch?.name ?? null,
    }];
  }

  function seedUser({ id, username, full_name, phone, is_active = true, assignments }) {
    users.set(String(id), {
      id,
      username,
      full_name,
      phone: phone ?? null,
      password_hash: passwordHash,
      is_active,
      failed_login_attempts: 0,
      locked_until_at: null,
      assignments,
      created_at: "2026-12-23T00:00:00.000Z",
      updated_at: "2026-12-23T00:00:00.000Z",
    });
  }

  seedUser({ id: 1, username: "admin@nhungcogai.local", full_name: "Admin Chính", phone: "0901000001", assignments: makeAssignments("ADMIN") });
  seedUser({ id: 2, username: "sale.sg@nhungcogai.local", full_name: "Sale SG", phone: "0901000002", assignments: makeAssignments("SALE_CSKH", 1) });
  seedUser({ id: 3, username: "bep.sg@nhungcogai.local", full_name: "Bếp SG", phone: "0901000003", assignments: makeAssignments("BRANCH_OPS", 1) });
  seedUser({ id: 4, username: "shipper.sg@nhungcogai.local", full_name: "Shipper SG", phone: "0901000004", assignments: makeAssignments("SHIPPER", 1) });
  seedUser({ id: 5, username: "ketoan@nhungcogai.local", full_name: "Kế toán", phone: "0901000005", assignments: makeAssignments("ACCOUNTANT") });

  // Xếp hàng transaction tuần tự mô phỏng khóa FOR UPDATE / xung đột đồng thời trên PostgreSQL thật.
  let txQueue = Promise.resolve();
  function enqueueTx(fn) {
    const run = txQueue.then(() => fn());
    txQueue = run.catch(() => undefined);
    return run;
  }

  const userRepository = {
    withTransaction: (fn) => enqueueTx(() => fn({ tx: true })),
    listRoles: async () => roles,
    findBranchesByIds: async (ids) => branches.filter((b) => ids.includes(b.id)),
    findUserById: async (id) => {
      const u = users.get(String(id));
      if (!u) return null;
      const activeCount = [...sessions.values()].filter((s) => s.user_id === u.id && !s.revoked_at).length;
      return {
        id: u.id,
        username: u.username,
        full_name: u.full_name,
        phone: u.phone,
        is_active: u.is_active,
        locked_until_at: u.locked_until_at,
        active_sessions_count: activeCount,
        assignments: u.assignments.map((a) => ({ ...a })),
        created_at: u.created_at,
        updated_at: u.updated_at,
      };
    },
    findUserConflict: async ({ username, phone, excludeUserId }) => {
      for (const u of users.values()) {
        if (excludeUserId != null && String(u.id) === String(excludeUserId)) continue;
        if (u.username.toLowerCase() === String(username).toLowerCase()) return { id: u.id };
        if (phone && u.phone === phone) return { id: u.id };
      }
      return null;
    },
    countActiveAdminsExcluding: async (excludeId) => {
      let cnt = 0;
      for (const u of users.values()) {
        if (String(u.id) === String(excludeId) || !u.is_active) continue;
        if ((u.assignments ?? []).some((a) => a.role_code === "ADMIN")) cnt += 1;
      }
      return cnt;
    },
    insertUser: async ({ username, fullName, phone, passwordHash: pHash, isActive }) => {
      const id = nextUserId++;
      users.set(String(id), {
        id,
        username,
        full_name: fullName,
        phone,
        password_hash: pHash,
        is_active: isActive,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      return id;
    },
    updateUser: async (id, { fullName, phone, isActive }) => {
      const u = users.get(String(id));
      if (!u) return;
      if (fullName !== undefined) u.full_name = fullName;
      if (phone !== undefined) u.phone = phone;
      if (isActive !== undefined) u.is_active = isActive;
      u.updated_at = new Date().toISOString();
    },
    replaceUserAssignments: async (id, list) => {
      const u = users.get(String(id));
      if (!u) return;
      u.assignments = list.map((a) => {
        const role = roles.find((r) => r.id === a.role_id);
        const br = a.branch_id ? branches.find((b) => b.id === a.branch_id) : null;
        return {
          role_code: role.code,
          role_name: role.name,
          scope_type: a.scope_type,
          branch_id: a.branch_id,
          branch_code: br?.code ?? null,
          branch_name: br?.name ?? null,
        };
      });
    },
    updateUserPassword: async (id, pHash) => {
      const u = users.get(String(id));
      if (!u) return;
      u.password_hash = pHash;
      u.failed_login_attempts = 0;
      u.locked_until_at = null;
    },
    revokeAllSessionsByUserId: async (id, _client) => {
      let count = 0;
      for (const s of sessions.values()) {
        if (String(s.user_id) === String(id) && !s.revoked_at) {
          s.revoked_at = new Date();
          count += 1;
        }
      }
      return count;
    },
  };

  const authRepository = {
    findUserByUsername: async (username) => {
      return [...users.values()].find((u) => u.username === username) ?? null;
    },
    findUserById: async (id) => users.get(String(id)) ?? null,
    findActiveAssignmentsByUserId: async (id) => {
      const u = users.get(String(id));
      return (u?.assignments ?? []).filter((a) => a.role_code);
    },
    incrementFailedLogin: async (id, { failedAttempts, lockedUntilAt }) => {
      const u = users.get(String(id));
      if (!u) return;
      u.failed_login_attempts = failedAttempts;
      u.locked_until_at = lockedUntilAt;
    },
    resetFailedLogin: async (id) => {
      const u = users.get(String(id));
      if (!u) return;
      u.failed_login_attempts = 0;
      u.locked_until_at = null;
    },
    createSession: async ({ userId, tokenHash, expiresAt }) => {
      const s = { id: nextSessionId++, user_id: userId, token_hash: tokenHash, expires_at: expiresAt, revoked_at: null, created_at: new Date() };
      sessions.set(String(s.id), s);
      return s;
    },
    findSessionById: async (id) => sessions.get(String(id)) ?? null,
    findSessionByTokenHash: async (hash) => [...sessions.values()].find((s) => s.token_hash === hash) ?? null,
    rotateSessionToken: async (id, { tokenHash, expiresAt }) => {
      const s = sessions.get(String(id));
      if (!s || s.revoked_at) return null;
      s.token_hash = tokenHash;
      s.expires_at = expiresAt;
      return s;
    },
    revokeSessionById: async (id) => {
      const s = sessions.get(String(id));
      if (s && !s.revoked_at) s.revoked_at = new Date();
    },
    revokeAllSessionsByUserId: userRepository.revokeAllSessionsByUserId,
    revokeAllSessions: async () => {
      for (const s of sessions.values()) if (!s.revoked_at) s.revoked_at = new Date();
    },
  };

  const auditLogRepository = {
    recordAuditLog: async (entry) => {
      auditLogs.push(entry);
      return { id: auditLogs.length };
    },
  };

  const branchRepository = {
    listBranches: async ({ allowedBranchIds = [], isGlobal = true, page = 1, limit = 20 }) => {
      const filtered = isGlobal ? branches : branches.filter((b) => allowedBranchIds.includes(String(b.id)));
      const offset = (page - 1) * limit;
      return { rows: filtered.slice(offset, offset + limit), total: filtered.length };
    },
  };

  const batchRepository = {
    listBatches: async () => ({ rows: [], total: 0 }),
  };
  const inventoryRepository = {
    listInventoryBatches: async () => ({
      data: [],
      total: 0,
      summary: { available_quantity: 0, expiring_soon_quantity: 0, expired_quantity: 0 },
    }),
  };
  const deliveryRepository = {
    listDeliveries: async () => ({ rows: [], total: 0 }),
  };
  const reportRepository = {
    getPnLReport: async () => ({ period: { from: "2026-12-01", to: "2026-12-23" }, branches: {}, total: {}, warnings: [] }),
  };

  const app = createApp({
    appEnv: "test",
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    authRepository,
    branchRepository,
    auditLogRepository,
    userRepository,
    batchRepository,
    inventoryRepository,
    deliveryRepository,
    reportRepository,
  });

  return { app, users, sessions, auditLogs, roles };
}

async function loginAs(app, username, password = "MatKhauTest@123") {
  const res = await request(app).post("/api/auth/login").send({ username, password });
  return { res, cookie: extractCookiePairs(res.headers["set-cookie"]) };
}

describe("Checklist UC-33 — Quản trị tài khoản nhân sự (Integration)", () => {
  it("Hướng 1 & 2: bỏ trống trường bắt buộc, sai kiểu/giá trị biên, trùng định danh, sai phạm vi, ADMIN cuối cùng và 404", async () => {
    const { app } = await buildUsersAppHarness();
    const { cookie: adminCookie } = await loginAs(app, "admin@nhungcogai.local");

    // (1) Thiếu full_name (TC-18) -> 400 VAL-001
    const missName = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "",
        username: "newstaff@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
      });
    expect(missName.status).toBe(400);
    expect(missName.body.code).toBe("VAL-001");

    // Thiếu username / password < 8 ký tự -> 400 VAL-001
    const shortPw = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "Nhân Sự Mới",
        username: "newstaff@nhungcogai.local",
        password: "1234567",
        assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
      });
    expect(shortPw.status).toBe(400);
    expect(shortPw.body.code).toBe("VAL-001");

    // TC-19: assignments rỗng -> 422 BIZ-021
    const noRole = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "Nhân Sự Không Quyền",
        username: "norole@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [],
      });
    expect(noRole.status).toBe(422);
    expect(noRole.body.code).toBe("BIZ-021");

    // (2) TC-17: BRANCH_OPS gán GLOBAL hoặc 2 chi nhánh -> 422 BIZ-021
    const branchGlobal = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "Bếp Sai Phạm Vi",
        username: "bepsai@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [{ role_code: "BRANCH_OPS", scope_type: "GLOBAL", branch_id: null }],
      });
    expect(branchGlobal.status).toBe(422);
    expect(branchGlobal.body.code).toBe("BIZ-021");

    const branchTwo = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "Bếp Hai Chi Nhánh",
        username: "bep2cn@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [
          { role_code: "BRANCH_OPS", scope_type: "BRANCH", branch_id: 1 },
          { role_code: "BRANCH_OPS", scope_type: "BRANCH", branch_id: 2 },
        ],
      });
    expect(branchTwo.status).toBe(422);
    expect(branchTwo.body.code).toBe("BIZ-021");

    // Trùng username / phone -> 409 BIZ-023
    const dupUsername = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "Trùng Tài Khoản",
        username: "admin@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
      });
    expect(dupUsername.status).toBe(409);
    expect(dupUsername.body.code).toBe("BIZ-023");

    const dupPhone = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "Trùng SĐT",
        username: "trung.sdt@nhungcogai.local",
        phone: "0901000002",
        password: "MatKhauMoi@123",
        assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
      });
    expect(dupPhone.status).toBe(409);
    expect(dupPhone.body.code).toBe("BIZ-023");

    // Tự khóa chính mình / gỡ ADMIN cuối cùng -> 409 BIZ-022
    const selfLock = await request(app)
      .patch("/api/users/1/status")
      .set("Cookie", adminCookie)
      .send({ is_active: false });
    expect(selfLock.status).toBe(409);
    expect(selfLock.body.code).toBe("BIZ-022");

    const removeLastAdmin = await request(app)
      .patch("/api/users/1")
      .set("Cookie", adminCookie)
      .send({ assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }] });
    expect(removeLastAdmin.status).toBe(409);
    expect(removeLastAdmin.body.code).toBe("BIZ-022");

    // Biên full_name > 150 ký tự -> 400 VAL-001
    const longName = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "A".repeat(151),
        username: "longname@nhungcogai.local",
        password: "MatKhauMoi@123",
        assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
      });
    expect(longName.status).toBe(400);
    expect(longName.body.code).toBe("VAL-001");

    // :id không tồn tại -> 404 APP-002
    const notFound = await request(app)
      .get("/api/users/999999")
      .set("Cookie", adminCookie);
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe("APP-002");
  });

  it("Hướng 3: gửi đúp song song Promise.all tạo trùng username (1×201 + 1×409 BIZ-023) và gỡ ADMIN cuối cùng (chặn 409 BIZ-022)", async () => {
    const { app, users } = await buildUsersAppHarness();
    const passwordHash = await hashPassword("MatKhauTest@123", 4);
    users.set("50", {
      id: 50,
      username: "admin2@nhungcogai.local",
      full_name: "Admin Hai",
      phone: "0901000050",
      password_hash: passwordHash,
      is_active: true,
      failed_login_attempts: 0,
      locked_until_at: null,
      assignments: [{
        role_code: "ADMIN",
        role_name: "Chủ shop (Admin)",
        scope_type: "GLOBAL",
        branch_id: null,
        branch_code: null,
        branch_name: null,
      }],
      created_at: "2026-12-23T00:00:00.000Z",
      updated_at: "2026-12-23T00:00:00.000Z",
    });

    const { cookie: admin1Cookie } = await loginAs(app, "admin@nhungcogai.local");

    const createPayload = {
      full_name: "Nhân Sự Đua",
      username: "race.user@nhungcogai.local",
      password: "MatKhauMoi@123",
      assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
    };
    const [r1, r2] = await Promise.all([
      request(app).post("/api/users").set("Cookie", admin1Cookie).send(createPayload),
      request(app).post("/api/users").set("Cookie", admin1Cookie).send(createPayload),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
    const failed = r1.status === 409 ? r1 : r2;
    expect(failed.body.code).toBe("BIZ-023");

    // Gỡ quyền ADMIN đồng thời trên 2 tài khoản ADMIN cuối cùng (cùng cookie admin1 để cả 2 qua authn/authz)
    const [u1, u2] = await Promise.all([
      request(app).patch("/api/users/50").set("Cookie", admin1Cookie).send({
        assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
      }),
      request(app).patch("/api/users/1").set("Cookie", admin1Cookie).send({
        assignments: [{ role_code: "SALE_CSKH", scope_type: "BRANCH", branch_id: 1 }],
      }),
    ]);
    const results = [u1, u2];
    expect(results.some((r) => r.status === 200)).toBe(true);
    expect(results.some((r) => r.status === 409 && r.body.code === "BIZ-022")).toBe(true);
    const activeAdmins = [...users.values()].filter(
      (u) => u.is_active && (u.assignments ?? []).some((a) => a.role_code === "ADMIN"),
    );
    expect(activeAdmins.length).toBeGreaterThanOrEqual(1);
  });

  it("Hướng 4: chưa đăng nhập 401 AUTH-001 và 4 vai trò ngoài ADMIN gọi /api/users* bị 403 AUTH-002 + ghi AUTH_DENIED", async () => {
    const { app, auditLogs } = await buildUsersAppHarness();

    const noAuth = await request(app).get("/api/users");
    expect(noAuth.status).toBe(401);
    expect(noAuth.body.code).toBe("AUTH-001");

    const nonAdmins = [
      "sale.sg@nhungcogai.local",
      "bep.sg@nhungcogai.local",
      "shipper.sg@nhungcogai.local",
      "ketoan@nhungcogai.local",
    ];
    for (const username of nonAdmins) {
      const { cookie } = await loginAs(app, username);
      const res = await request(app).get("/api/users").set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("AUTH-002");
    }
    const deniedLogs = auditLogs.filter((l) => l.actionType === AUDIT_ACTIONS.AUTH_DENIED);
    expect(deniedLogs.length).toBeGreaterThanOrEqual(4);
  });

  it("TC-16 & TC-20 & đặt lại mật khẩu: kiểm quyền thực tế, thu hồi phiên tức thì, đủ 5 mã USER_* và không lộ hash", async () => {
    const { app, auditLogs } = await buildUsersAppHarness();
    const { cookie: adminCookie } = await loginAs(app, "admin@nhungcogai.local");

    // Danh mục roles + danh sách không lộ hash
    const rolesRes = await request(app).get("/api/users/roles").set("Cookie", adminCookie);
    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body.data).toHaveLength(5);

    // Tạo tài khoản kiêm BRANCH_OPS SG + SHIPPER SG (TC-16)
    const createRes = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        full_name: "Nhân Sự Kiêm Nhiệm",
        username: "kiem.nhiem@nhungcogai.local",
        phone: "0902000333",
        password: "MatKhauMoi@123",
        assignments: [
          { role_code: "BRANCH_OPS", scope_type: "BRANCH", branch_id: 1 },
          { role_code: "SHIPPER", scope_type: "BRANCH", branch_id: 1 },
        ],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.user).not.toHaveProperty("password_hash");
    expect(createRes.body.user).not.toHaveProperty("token_hash");
    expect(JSON.stringify(createRes.body)).not.toMatch(/password_hash|token_hash|deleted_at/);
    const newId = createRes.body.user.id;

    // Đăng nhập user mới: thấy dữ liệu SG, chặn BL, chặn báo cáo lãi lỗ & /api/users
    const { cookie: staffCookie } = await loginAs(app, "kiem.nhiem@nhungcogai.local", "MatKhauMoi@123");
    const invOk = await request(app).get("/api/inventory/batches?branch_id=1").set("Cookie", staffCookie);
    expect(invOk.status).toBe(200);
    const invBl = await request(app).get("/api/inventory/batches?branch_id=2").set("Cookie", staffCookie);
    expect(invBl.status).toBe(403);
    expect(invBl.body.code).toBe("AUTH-002");
    const pnl = await request(app).get("/api/reports/pnl").set("Cookie", staffCookie);
    expect(pnl.status).toBe(403);
    const usersCall = await request(app).get("/api/users").set("Cookie", staffCookie);
    expect(usersCall.status).toBe(403);

    // Update (USER_UPDATED)
    const updRes = await request(app).patch(`/api/users/${newId}`).set("Cookie", adminCookie).send({ full_name: "Nhân Sự Kiêm Nhiệm (Sửa)" });
    expect(updRes.status).toBe(200);

    // Reset mật khẩu -> thu hồi phiên cũ (USER_PASSWORD_RESET)
    const resetRes = await request(app)
      .post(`/api/users/${newId}/reset-password`)
      .set("Cookie", adminCookie)
      .send({ new_password: "MatKhauMoi@456" });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.revoked_sessions_count).toBeGreaterThanOrEqual(1);

    // Cookie cũ bị từ chối ngay
    const afterReset = await request(app).get("/api/auth/me").set("Cookie", staffCookie);
    expect([401, 403]).toContain(afterReset.status);
    // Mật khẩu cũ thất bại, mật khẩu mới thành công
    const oldPw = await request(app).post("/api/auth/login").send({ username: "kiem.nhiem@nhungcogai.local", password: "MatKhauMoi@123" });
    expect(oldPw.status).toBe(401);
    expect(oldPw.body.code).toBe("AUTH-003");
    const newLogin = await loginAs(app, "kiem.nhiem@nhungcogai.local", "MatKhauMoi@456");
    expect(newLogin.res.status).toBe(200);
    expect(newLogin.res.body.user.id).toBe(newId);

    // Thu hồi phiên chủ động (USER_SESSIONS_REVOKED)
    const revokeRes = await request(app).post(`/api/users/${newId}/revoke-sessions`).set("Cookie", adminCookie);
    expect(revokeRes.status).toBe(200);
    const afterRevoke = await request(app).get("/api/auth/me").set("Cookie", newLogin.cookie);
    expect([401, 403]).toContain(afterRevoke.status);

    // Khóa tài khoản (TC-20) -> thu hồi phiên tức thì, request kế tiếp AUTH-001, login lại AUTH-005
    const { cookie: loginBeforeLock } = await loginAs(app, "kiem.nhiem@nhungcogai.local", "MatKhauMoi@456");
    const lockRes = await request(app).patch(`/api/users/${newId}/status`).set("Cookie", adminCookie).send({ is_active: false });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.user.revoked_sessions_count).toBeGreaterThanOrEqual(1);
    const nextCall = await request(app).get("/api/auth/me").set("Cookie", loginBeforeLock);
    expect(nextCall.status).toBe(401);
    expect(nextCall.body.code).toBe("AUTH-001");
    const loginLocked = await request(app).post("/api/auth/login").send({ username: "kiem.nhiem@nhungcogai.local", password: "MatKhauMoi@456" });
    expect(loginLocked.status).toBe(403);
    expect(loginLocked.body.code).toBe("AUTH-005");

    // Kiểm đủ 5 mã audit USER_*
    const actions = new Set(auditLogs.map((l) => l.actionType));
    for (const expected of [
      AUDIT_ACTIONS.USER_CREATED,
      AUDIT_ACTIONS.USER_UPDATED,
      AUDIT_ACTIONS.USER_STATUS_CHANGED,
      AUDIT_ACTIONS.USER_PASSWORD_RESET,
      AUDIT_ACTIONS.USER_SESSIONS_REVOKED,
    ]) {
      expect(actions.has(expected)).toBe(true);
    }
    expect(JSON.stringify(auditLogs)).not.toMatch(/MatKhauMoi/);
  });
});
