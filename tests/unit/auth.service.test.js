import { describe, it, expect } from "vitest";

import { ROLES, SCOPE_TYPES } from "../../src/api/config/roles.js";
import { hashPassword } from "../../src/api/lib/password.js";
import { ABSOLUTE_REFRESH_MAX_MS } from "../../src/api/lib/jwt.js";
import { createAuthService } from "../../src/api/services/auth.service.js";

const TEST_SECRET = "unit-test-jwt-secret-toi-thieu-32-ky-tu";

function createInMemoryAuthRepo(seedUsers = []) {
  const users = new Map(seedUsers.map((u) => [String(u.id), { ...u }]));
  const sessions = new Map();
  let nextSessionId = 1;

  return {
    sessions,
    users,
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
      const user = users.get(String(id));
      user.failed_login_attempts = failedAttempts;
      user.locked_until_at = lockedUntilAt;
    },
    async resetFailedLogin(id) {
      const user = users.get(String(id));
      user.failed_login_attempts = 0;
      user.locked_until_at = null;
    },
    async updatePasswordHash(id, hash) {
      users.get(String(id)).password_hash = hash;
    },
    async createSession({ userId, tokenHash, expiresAt }) {
      const session = {
        id: nextSessionId++,
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      sessions.set(String(session.id), session);
      return session;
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
    async revokeAllSessionsByUserId(userId) {
      for (const s of sessions.values()) {
        if (String(s.user_id) === String(userId) && !s.revoked_at) {
          s.revoked_at = new Date();
        }
      }
    },
    async revokeAllSessions() {
      for (const s of sessions.values()) {
        if (!s.revoked_at) s.revoked_at = new Date();
      }
    },
  };
}

describe("auth.service (UC-01 & ADR 002)", () => {
  it("đăng nhập thành công không bao giờ trả password_hash hoặc token_hash", async () => {
    const passwordHash = await hashPassword("MatKhauDung@1", 4);
    const repo = createInMemoryAuthRepo([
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
          },
        ],
      },
    ]);
    const service = createAuthService({
      authRepository: repo,
      jwtSecret: TEST_SECRET,
      passwordRounds: 4,
    });

    const result = await service.login({
      username: "admin@nhungcogai.local",
      password: "MatKhauDung@1",
    });

    expect(result.payload.user).toEqual({
      id: 1,
      username: "admin@nhungcogai.local",
      full_name: "Nguyễn Minh Anh",
    });
    expect(JSON.stringify(result.payload)).not.toMatch(/password_hash|token_hash|accessToken|refreshToken/);
  });

  it("sai mật khẩu 5 lần liên tiếp khóa tạm 15 phút (AUTH-004), tài khoản không tồn tại trả AUTH-003", async () => {
    const passwordHash = await hashPassword("MatKhauDung@1", 4);
    const repo = createInMemoryAuthRepo([
      {
        id: 2,
        username: "sale@nhungcogai.local",
        full_name: "Trần Thu Hà",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [
          { role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 },
        ],
      },
    ]);
    const service = createAuthService({
      authRepository: repo,
      jwtSecret: TEST_SECRET,
      passwordRounds: 4,
    });

    await expect(
      service.login({ username: "khongton@local", password: "123" }),
    ).rejects.toThrow("AppError AUTH-003");

    const t0 = new Date("2026-12-18T09:00:00Z");
    for (let i = 0; i < 4; i += 1) {
      await expect(
        service.login({ username: "sale@nhungcogai.local", password: "sai", now: t0 }),
      ).rejects.toThrow("AppError AUTH-003");
    }

    await expect(
      service.login({ username: "sale@nhungcogai.local", password: "sai", now: t0 }),
    ).rejects.toThrow("AppError AUTH-004");

    // Dù nhập đúng mật khẩu trong thời gian đang khóa vẫn bị chặn AUTH-004
    await expect(
      service.login({
        username: "sale@nhungcogai.local",
        password: "MatKhauDung@1",
        now: new Date(t0.getTime() + 5 * 60 * 1000),
      }),
    ).rejects.toThrow("AppError AUTH-004");

    // Sau 15 phút được đăng nhập lại bình thường
    const unlocked = await service.login({
      username: "sale@nhungcogai.local",
      password: "MatKhauDung@1",
      now: new Date(t0.getTime() + 16 * 60 * 1000),
    });
    expect(unlocked.payload.user.id).toBe(2);
  });

  it("chặn tài khoản bị khóa (AUTH-005) và tài khoản chưa gán quyền (AUTH-006)", async () => {
    const passwordHash = await hashPassword("MatKhauDung@1", 4);
    const repo = createInMemoryAuthRepo([
      {
        id: 3,
        username: "khoa@local",
        full_name: "Hoàng Văn Dũng",
        password_hash: passwordHash,
        is_active: false,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [{ role_code: ROLES.SALE_CSKH, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
      {
        id: 4,
        username: "chuaquyen@local",
        full_name: "Bùi Thị Mai",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [],
      },
    ]);
    const service = createAuthService({
      authRepository: repo,
      jwtSecret: TEST_SECRET,
      passwordRounds: 4,
    });

    await expect(
      service.login({ username: "khoa@local", password: "MatKhauDung@1" }),
    ).rejects.toThrow("AppError AUTH-005");

    await expect(
      service.login({ username: "chuaquyen@local", password: "MatKhauDung@1" }),
    ).rejects.toThrow("AppError AUTH-006");
  });

  it("xoay Refresh Token, giữ trần 30 ngày, và thu hồi toàn bộ phiên cũ khi đổi mật khẩu", async () => {
    const passwordHash = await hashPassword("MatKhauCu@1", 4);
    const repo = createInMemoryAuthRepo([
      {
        id: 5,
        username: "bep@local",
        full_name: "Lê Quốc Bảo",
        password_hash: passwordHash,
        is_active: true,
        failed_login_attempts: 0,
        locked_until_at: null,
        assignments: [{ role_code: ROLES.BRANCH_OPS, scope_type: SCOPE_TYPES.BRANCH, branch_id: 1 }],
      },
    ]);
    const service = createAuthService({
      authRepository: repo,
      jwtSecret: TEST_SECRET,
      passwordRounds: 4,
    });

    const t0 = new Date("2026-12-01T00:00:00Z");
    const loginRes = await service.login({
      username: "bep@local",
      password: "MatKhauCu@1",
      now: t0,
    });
    const session = [...repo.sessions.values()][0];
    session.created_at = t0;

    // Refresh ở ngày thứ 2 -> xoay token mới, token cũ mất hiệu lực
    const refreshed = await service.refresh({
      refreshToken: loginRes.tokens.refreshToken,
      now: new Date(t0.getTime() + 2 * 24 * 60 * 60 * 1000),
    });
    expect(refreshed.tokens.refreshToken).not.toBe(loginRes.tokens.refreshToken);
    await expect(
      service.refresh({
        refreshToken: loginRes.tokens.refreshToken,
        now: new Date(t0.getTime() + 2 * 24 * 60 * 60 * 1000),
      }),
    ).rejects.toThrow("AppError AUTH-001");

    // Vượt trần 30 ngày -> bị từ chối AUTH-001
    await expect(
      service.refresh({
        refreshToken: refreshed.tokens.refreshToken,
        now: new Date(t0.getTime() + ABSOLUTE_REFRESH_MAX_MS + 1000),
      }),
    ).rejects.toThrow("AppError AUTH-001");

    // Đăng nhập lại rồi đổi mật khẩu -> mọi phiên cũ phải bị thu hồi
    const login2 = await service.login({
      username: "bep@local",
      password: "MatKhauCu@1",
    });
    await service.changePassword({
      userId: 5,
      currentPassword: "MatKhauCu@1",
      newPassword: "MatKhauMoi@2",
    });
    await expect(
      service.authenticateAccessToken({ accessToken: login2.tokens.accessToken }),
    ).rejects.toThrow("AppError AUTH-001");
  });
});
