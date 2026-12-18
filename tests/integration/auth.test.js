import { describe, it, expect } from "vitest";
import request from "supertest";

import { createApp } from "../../src/api/app.js";
import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";
import { signAccessJwt } from "../../src/api/lib/jwt.js";

const TEST_JWT_SECRET = "integration-auth-test-secret-32-chars-ok";

async function createAuthTestApp({ loginRateLimitOptions = { enabled: false } } = {}) {
  const passwordHash = await hashPassword("MatKhauTest@123", 4);

  const branchesData = [
    {
      id: 1,
      code: "SG",
      name: "Sài Gòn",
      address: "123 Đường Nguyễn Đình Chiểu, Q3",
      status: "ACTIVE",
      created_at: "2026-12-18T00:00:00.000Z",
      updated_at: "2026-12-18T00:00:00.000Z",
    },
    {
      id: 2,
      code: "BL",
      name: "Bảo Lộc",
      address: null,
      status: "NOT_OPENED",
      created_at: "2026-12-18T00:00:00.000Z",
      updated_at: "2026-12-18T00:00:00.000Z",
    },
  ];

  const users = new Map([
    [
      "1",
      {
        id: 1,
        username: "admin@nhungcogai.local",
        full_name: "Nguyễn Minh Anh",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.ADMIN,
            role_name: "Chủ shop (Admin)",
            scope_type: SCOPE_TYPES.GLOBAL,
            branch_id: null,
            branch_code: null,
            branch_name: null,
          },
        ],
      },
    ],
    [
      "2",
      {
        id: 2,
        username: "sale.sg@nhungcogai.local",
        full_name: "Trần Thu Hà",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          {
            role_code: ROLES.SALE_CSKH,
            role_name: "Sale & CSKH",
            scope_type: SCOPE_TYPES.BRANCH,
            branch_id: 1,
            branch_code: "SG",
            branch_name: "Sài Gòn",
            branch_status: "ACTIVE",
          },
        ],
      },
    ],
  ]);

  const sessions = new Map();
  let nextSessionId = 1;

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
    async incrementFailedLogin(id, { failedAttempts, lockedUntilAt }) {
      const u = users.get(String(id));
      u.failed_login_attempts = failedAttempts;
      u.locked_until_at = lockedUntilAt;
    },
    async resetFailedLogin(id) {
      const u = users.get(String(id));
      u.failed_login_attempts = 0;
      u.locked_until_at = null;
    },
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
    async findSessionByTokenHash(tokenHash) {
      return [...sessions.values()].find((s) => s.token_hash === tokenHash) ?? null;
    },
    async rotateSessionToken(id, { tokenHash, expiresAt }) {
      const s = sessions.get(String(id));
      if (!s || s.revoked_at) return null;
      s.token_hash = tokenHash;
      s.expires_at = expiresAt;
      return s;
    },
    async revokeSessionById(id) {
      const s = sessions.get(String(id));
      if (s && !s.revoked_at) s.revoked_at = new Date();
    },
  };

  const branchRepository = {
    async listBranches({ allowedBranchIds = [], isGlobal = true, page = 1, limit = 20 }) {
      const filtered = isGlobal
        ? branchesData
        : branchesData.filter((b) => allowedBranchIds.includes(String(b.id)));
      const offset = (page - 1) * limit;
      return {
        rows: filtered.slice(offset, offset + limit),
        total: filtered.length,
      };
    },
  };

  const auditLogs = [];
  const auditLogRepository = {
    async recordAuditLog(entry) {
      auditLogs.push(entry);
      return { id: auditLogs.length };
    },
  };

  const app = createApp({
    appEnv: "test",
    jwtSecret: TEST_JWT_SECRET,
    passwordRounds: 4,
    authRepository,
    branchRepository,
    auditLogRepository,
    loginRateLimitOptions,
  });

  return { app, users, sessions, auditLogs };
}

function extractCookiePairs(setCookieHeaders = []) {
  return setCookieHeaders.map((raw) => raw.split(";")[0]).join("; ");
}

describe("UC-01 Integration — AuthN, Cookie JWT & Rate Limit", () => {
  it("DTO chặn thiếu trường hoặc sai kiểu bằng 400 VAL-001", async () => {
    const { app } = await createAuthTestApp();

    const res = await request(app).post("/api/auth/login").send({ username: "" });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VAL-001");
    expect(res.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "username" }),
        expect.objectContaining({ field: "password" }),
      ]),
    );
  });

  it("chống dò tài khoản: sai mật khẩu và tài khoản không tồn tại trả CÙNG câu lỗi AUTH-003", async () => {
    const { app } = await createAuthTestApp();

    const resUnknown = await request(app)
      .post("/api/auth/login")
      .send({ username: "khongtontai@nhungcogai.local", password: "batky" });

    const resWrongPw = await request(app)
      .post("/api/auth/login")
      .send({ username: "admin@nhungcogai.local", password: "SaiMatKhau" });

    expect(resUnknown.status).toBe(401);
    expect(resWrongPw.status).toBe(401);
    expect(resUnknown.body).toEqual({
      code: "AUTH-003",
      message: "Tài khoản hoặc mật khẩu không đúng.",
      details: [],
    });
    expect(resWrongPw.body).toEqual(resUnknown.body);
  });

  it("chạy trọn vòng đời login → me → refresh → logout → 401 AUTH-001 và không lộ token/hash", async () => {
    const { app } = await createAuthTestApp();

    // 1. Login
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ username: "sale.sg@nhungcogai.local", password: "MatKhauTest@123" });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user).toEqual({
      id: 2,
      username: "sale.sg@nhungcogai.local",
      full_name: "Trần Thu Hà",
    });
    expect(JSON.stringify(loginRes.body)).not.toMatch(/password_hash|token_hash|ncg_access|ncg_refresh/);

    const cookies = loginRes.headers["set-cookie"] ?? [];
    expect(cookies.some((c) => c.startsWith("ncg_access=") && c.includes("HttpOnly") && c.includes("Path=/api"))).toBe(true);
    expect(cookies.some((c) => c.startsWith("ncg_refresh=") && c.includes("HttpOnly") && c.includes("Path=/api/auth"))).toBe(true);

    const cookieHeader = extractCookiePairs(cookies);

    // 2. GET /api/auth/me
    const meRes = await request(app).get("/api/auth/me").set("Cookie", cookieHeader);
    expect(meRes.status).toBe(200);
    expect(meRes.body.allowed_branches).toHaveLength(1);
    expect(meRes.body.allowed_branches[0].code).toBe("SG");

    // 3. POST /api/auth/refresh
    const refreshRes = await request(app).post("/api/auth/refresh").set("Cookie", cookieHeader);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body).toEqual({ refreshed: true });

    const newCookieHeader = extractCookiePairs(refreshRes.headers["set-cookie"] ?? []);

    // Refresh token cũ bị xoay nên gọi lại phải báo 401 AUTH-001
    const replayRefresh = await request(app).post("/api/auth/refresh").set("Cookie", cookieHeader);
    expect(replayRefresh.status).toBe(401);
    expect(replayRefresh.body.code).toBe("AUTH-001");

    // 4. POST /api/auth/logout -> thu hồi phiên ở server
    const logoutRes = await request(app).post("/api/auth/logout").set("Cookie", newCookieHeader);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toEqual({ revoked: true });

    // 5. Token cũ sau khi logout phải bị chặn 401 AUTH-001
    const meAfterLogout = await request(app).get("/api/auth/me").set("Cookie", newCookieHeader);
    expect(meAfterLogout.status).toBe(401);
    expect(meAfterLogout.body.code).toBe("AUTH-001");
  });

  it("trả 401 AUTH-001 khi thiếu cookie hoặc Access JWT hết hạn; trả 403 AUTH-005 khi khóa tài khoản", async () => {
    const { app, users } = await createAuthTestApp();

    const noCookie = await request(app).get("/api/auth/me");
    expect(noCookie.status).toBe(401);
    expect(noCookie.body.code).toBe("AUTH-001");

    // Tạo Access JWT đã hết hạn ở quá khứ
    const expiredJwt = await signAccessJwt({
      userId: 1,
      sessionId: 1,
      jwtSecret: TEST_JWT_SECRET,
      expiresIn: "15m",
      nowMs: Date.now() - 20 * 60 * 1000,
    });
    const expiredRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `ncg_access=${expiredJwt}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.code).toBe("AUTH-001");

    // Đăng nhập rồi khóa tài khoản giữa phiên -> phiên đang mở mất hiệu lực ngay
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ username: "sale.sg@nhungcogai.local", password: "MatKhauTest@123" });
    const cookieHeader = extractCookiePairs(loginRes.headers["set-cookie"]);

    users.get("2").is_active = false;

    const lockedMe = await request(app).get("/api/auth/me").set("Cookie", cookieHeader);
    expect(lockedMe.status).toBe(403);
    expect(lockedMe.body.code).toBe("AUTH-005");
  });

  it("trả 429 AUTH-004 khi sai mật khẩu 5 lần và 429 APP-003 khi vượt ngưỡng rate limit", async () => {
    const { app } = await createAuthTestApp({
      loginRateLimitOptions: {
        enabled: true,
        ipWindowMs: 60_000,
        ipMax: 10,
        accountWindowMs: 60_000,
        accountMax: 6,
      },
    });

    for (let i = 0; i < 4; i += 1) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ username: "admin@nhungcogai.local", password: "sai" });
      expect(res.status).toBe(401);
    }

    const fifth = await request(app)
      .post("/api/auth/login")
      .send({ username: "admin@nhungcogai.local", password: "sai" });
    expect(fifth.status).toBe(429);
    expect(fifth.body.code).toBe("AUTH-004");

    // Vượt giới hạn accountMax (6 lần) -> trả 429 APP-003
    await request(app)
      .post("/api/auth/login")
      .send({ username: "admin@nhungcogai.local", password: "sai" });
    const rateLimited = await request(app)
      .post("/api/auth/login")
      .send({ username: "admin@nhungcogai.local", password: "sai" });
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.body.code).toBe("APP-003");
  });

  it("GET /api/branches trả đúng khuôn phân trang meta và chặn limit > 100 (400 VAL-001)", async () => {
    const { app } = await createAuthTestApp();
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ username: "admin@nhungcogai.local", password: "MatKhauTest@123" });
    const cookieHeader = extractCookiePairs(loginRes.headers["set-cookie"]);

    const okRes = await request(app)
      .get("/api/branches?page=1&limit=10&fields=id,code,name")
      .set("Cookie", cookieHeader);
    expect(okRes.status).toBe(200);
    expect(okRes.body.meta).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      total_pages: 1,
    });
    expect(okRes.body.data).toHaveLength(2);
    expect(Object.keys(okRes.body.data[0])).toEqual(["id", "code", "name"]);

    const badLimit = await request(app)
      .get("/api/branches?limit=101")
      .set("Cookie", cookieHeader);
    expect(badLimit.status).toBe(400);
    expect(badLimit.body.code).toBe("VAL-001");
  });
});
