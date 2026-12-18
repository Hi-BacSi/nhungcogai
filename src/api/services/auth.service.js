/**
 * services/auth.service.js — Nghiệp vụ xác thực, vòng đời token & thu hồi phiên (UC-01, ADR 002).
 *
 * Ranh giới 3 lớp:
 *  - KHÔNG biết HTTP (`req`/`res`/cookie); chỉ nhận dữ liệu thuần và ném `AppError`.
 *  - TUYỆT ĐỐI không trả `password_hash`, `token_hash` hay token cũ về caller.
 */

import { AppError } from "../loi.js";
import { SCOPE_TYPES } from "../config/roles.js";
import { hashPassword, verifyDummyPassword, verifyPassword } from "../lib/password.js";
import {
  ABSOLUTE_REFRESH_MAX_MS,
  generateRefreshToken,
  hashRefreshToken,
  parseDurationMs,
  signAccessJwt,
  verifyAccessJwt,
} from "../lib/jwt.js";
import { validateUserRoleAssignments } from "../lib/scope.js";

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

/** Trích xuất thông tin user an toàn (loại bỏ mọi cột nhạy cảm). */
function toSafeUser(user) {
  return {
    id: user.id,
    username: user.username,
    full_name: user.full_name,
  };
}

/** Chuẩn hóa danh sách quyền gắn với tài khoản để trả cho frontend. */
function toRoleSummaries(assignments) {
  return assignments.map((item) => ({
    role_code: item.role_code,
    role_name: item.role_name,
    scope_type: item.scope_type,
    branch_id: item.branch_id ?? null,
    branch_code: item.branch_code ?? null,
    branch_name: item.branch_name ?? null,
  }));
}

/**
 * Tổng hợp danh sách chi nhánh người dùng được phép xem dựa trên bộ quyền.
 * Nếu có ít nhất một vai trò `GLOBAL` và có `branchRepository`, nạp toàn bộ chi nhánh.
 */
async function resolveUserBranches(assignments, branchRepository) {
  const hasGlobal = assignments.some((item) => item.scope_type === SCOPE_TYPES.GLOBAL);
  if (hasGlobal && branchRepository?.listBranches) {
    const { rows } = await branchRepository.listBranches({
      isGlobal: true,
      sortBy: "code",
      sortDir: "ASC",
      page: 1,
      limit: 100,
    });
    return rows.map((branch) => ({
      id: branch.id,
      code: branch.code,
      name: branch.name,
      status: branch.status,
    }));
  }

  const branchMap = new Map();
  for (const item of assignments) {
    if (item.branch_id == null) continue;
    const key = String(item.branch_id);
    if (!branchMap.has(key)) {
      branchMap.set(key, {
        id: item.branch_id,
        code: item.branch_code ?? null,
        name: item.branch_name ?? null,
        status: item.branch_status ?? null,
      });
    }
  }
  return [...branchMap.values()];
}

/**
 * Tạo service xác thực & quản lý phiên.
 * @param {{
 *   authRepository: object,
 *   branchRepository?: object | null,
 *   jwtSecret: string,
 *   jwtExpiresIn?: string,
 *   jwtRefreshExpiresIn?: string,
 *   passwordRounds?: number,
 * }} deps
 */
export function createAuthService({
  authRepository,
  branchRepository = null,
  jwtSecret,
  jwtExpiresIn = "15m",
  jwtRefreshExpiresIn = "7d",
  passwordRounds,
}) {
  const accessMaxAgeMs = parseDurationMs(jwtExpiresIn, 15 * 60 * 1000);
  const refreshTtlMs = parseDurationMs(jwtRefreshExpiresIn, 7 * 24 * 60 * 60 * 1000);

  return {
    /**
     * Đăng nhập (UC-01): kiểm khóa 15 phút, so khớp mật khẩu hằng thời gian,
     * kiểm trạng thái khóa tài khoản & phân quyền 2 trục, rồi cấp cặp Access JWT + Refresh Token.
     */
    async login({ username, password, now = new Date() }) {
      const normalizedUsername = String(username ?? "").trim();
      const nowMs = now instanceof Date ? now.getTime() : Number(now);

      const user = await authRepository.findUserByUsername(normalizedUsername);
      if (!user) {
        // Chạy so khớp giả để thời gian phản hồi đồng đều, chống dò tài khoản.
        await verifyDummyPassword(password);
        throw new AppError("AUTH-003");
      }

      // Kiểm tra tài khoản có đang bị tạm khóa 15 phút do nhập sai 5 lần liên tiếp không (UC-01 E3).
      const lockedUntilMs = user.locked_until_at
        ? new Date(user.locked_until_at).getTime()
        : null;
      if (lockedUntilMs && lockedUntilMs > nowMs) {
        throw new AppError("AUTH-004", [
          { field: "locked_until_at", issue: new Date(lockedUntilMs).toISOString() },
        ]);
      }

      const passwordMatched = await verifyPassword(password, user.password_hash);
      if (!passwordMatched) {
        // Nếu mốc khóa tạm cũ đã hết hạn, đếm lại từ 0 để công bằng cho lần thử mới.
        const hadExpiredLock = lockedUntilMs !== null && lockedUntilMs <= nowMs;
        const baseAttempts = hadExpiredLock ? 0 : (user.failed_login_attempts ?? 0);
        const nextAttempts = baseAttempts + 1;

        if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
          const lockedUntilAt = new Date(nowMs + LOCK_DURATION_MS);
          await authRepository.incrementFailedLogin(user.id, {
            failedAttempts: nextAttempts,
            lockedUntilAt,
          });
          throw new AppError("AUTH-004", [
            { field: "locked_until_at", issue: lockedUntilAt.toISOString() },
          ]);
        }

        await authRepository.incrementFailedLogin(user.id, {
          failedAttempts: nextAttempts,
          lockedUntilAt: null,
        });
        // Thông báo lỗi chung, tuyệt đối không tiết lộ sai tài khoản hay sai mật khẩu.
        throw new AppError("AUTH-003");
      }

      // Kiểm tra khóa tài khoản (UC-01 E4) và phân quyền hợp lệ (UC-01 E5).
      if (!user.is_active) {
        throw new AppError("AUTH-005");
      }

      const assignments = await authRepository.findActiveAssignmentsByUserId(user.id);
      if (!validateUserRoleAssignments(assignments)) {
        throw new AppError("AUTH-006");
      }

      if ((user.failed_login_attempts ?? 0) > 0 || user.locked_until_at) {
        await authRepository.resetFailedLogin(user.id);
      }

      const refreshToken = generateRefreshToken();
      const tokenHash = hashRefreshToken(refreshToken);
      const refreshExpiresAt = new Date(nowMs + refreshTtlMs);

      const session = await authRepository.createSession({
        userId: user.id,
        tokenHash,
        expiresAt: refreshExpiresAt,
      });

      const accessToken = await signAccessJwt({
        userId: user.id,
        sessionId: session.id,
        jwtSecret,
        expiresIn: jwtExpiresIn,
        nowMs,
      });

      const branches = await resolveUserBranches(assignments, branchRepository);

      return {
        payload: {
          user: toSafeUser(user),
          roles: toRoleSummaries(assignments),
          branches,
        },
        tokens: {
          accessToken,
          refreshToken,
          accessMaxAgeMs,
          refreshMaxAgeMs: refreshTtlMs,
        },
      };
    },

    /**
     * Gia hạn phiên (ADR 002): xoay Refresh Token mới (trượt 7 ngày, tối đa 30 ngày từ lúc tạo phiên)
     * và cấp Access JWT mới.
     */
    async refresh({ refreshToken, now = new Date() }) {
      if (!refreshToken || typeof refreshToken !== "string") {
        throw new AppError("AUTH-001");
      }

      const nowMs = now instanceof Date ? now.getTime() : Number(now);
      const tokenHash = hashRefreshToken(refreshToken);
      const session = await authRepository.findSessionByTokenHash(tokenHash);

      if (!session || session.revoked_at) {
        throw new AppError("AUTH-001");
      }

      const expiresAtMs = new Date(session.expires_at).getTime();
      const createdAtMs = new Date(session.created_at).getTime();
      const absoluteExpiryMs = createdAtMs + ABSOLUTE_REFRESH_MAX_MS;

      if (expiresAtMs <= nowMs || absoluteExpiryMs <= nowMs) {
        await authRepository.revokeSessionById(session.id);
        throw new AppError("AUTH-001");
      }

      const user = await authRepository.findUserById(session.user_id);
      if (!user) {
        throw new AppError("AUTH-001");
      }
      if (!user.is_active) {
        // Tài khoản bị khóa → thu hồi luôn phiên đang dùng.
        await authRepository.revokeSessionById(session.id);
        throw new AppError("AUTH-005");
      }

      const assignments = await authRepository.findActiveAssignmentsByUserId(user.id);
      if (!validateUserRoleAssignments(assignments)) {
        throw new AppError("AUTH-006");
      }

      // Xoay Refresh Token mới và tính hạn trượt không vượt quá trần tuyệt đối 30 ngày.
      const nextRefreshToken = generateRefreshToken();
      const nextTokenHash = hashRefreshToken(nextRefreshToken);
      const nextExpiryMs = Math.min(nowMs + refreshTtlMs, absoluteExpiryMs);

      const rotated = await authRepository.rotateSessionToken(session.id, {
        tokenHash: nextTokenHash,
        expiresAt: new Date(nextExpiryMs),
      });
      if (!rotated) {
        throw new AppError("AUTH-001");
      }

      const accessToken = await signAccessJwt({
        userId: user.id,
        sessionId: session.id,
        jwtSecret,
        expiresIn: jwtExpiresIn,
        nowMs,
      });

      return {
        payload: { refreshed: true },
        tokens: {
          accessToken,
          refreshToken: nextRefreshToken,
          accessMaxAgeMs,
          refreshMaxAgeMs: Math.max(0, nextExpiryMs - nowMs),
        },
      };
    },

    /** Đăng xuất: thu hồi phiên phía máy chủ (chỉ phiên thuộc đúng user đang đăng nhập). */
    async logout({ sessionId, userId }) {
      const session = await authRepository.findSessionById(sessionId);
      if (!session || String(session.user_id) !== String(userId)) {
        throw new AppError("AUTH-001");
      }
      await authRepository.revokeSessionById(session.id);
      return { revoked: true };
    },

    /** Trả thông tin người dùng hiện tại, bộ quyền và chi nhánh được phép (GET /api/auth/me). */
    async getMe({ userId }) {
      const user = await authRepository.findUserById(userId);
      if (!user) {
        throw new AppError("AUTH-001");
      }
      if (!user.is_active) {
        throw new AppError("AUTH-005");
      }

      const assignments = await authRepository.findActiveAssignmentsByUserId(user.id);
      if (!validateUserRoleAssignments(assignments)) {
        throw new AppError("AUTH-006");
      }

      const allowedBranches = await resolveUserBranches(assignments, branchRepository);
      return {
        user: toSafeUser(user),
        roles: toRoleSummaries(assignments),
        allowed_branches: allowedBranches,
      };
    },

    /**
     * Xác thực Access JWT từ cookie `ncg_access` (dùng cho middleware AuthN).
     * Kiểm tra song song chữ ký JWT và trạng thái phiên/tài khoản trong CSDL
     * để thu hồi phiên có hiệu lực tức thì khi khóa tài khoản hoặc đổi mật khẩu.
     */
    async authenticateAccessToken({ accessToken, now = new Date() }) {
      if (!accessToken || typeof accessToken !== "string") {
        throw new AppError("AUTH-001");
      }

      const nowMs = now instanceof Date ? now.getTime() : Number(now);
      const verified = await verifyAccessJwt({
        token: accessToken,
        jwtSecret,
        nowMs,
      });
      if (!verified) {
        throw new AppError("AUTH-001");
      }

      const session = await authRepository.findSessionById(verified.sessionId);
      if (!session || String(session.user_id) !== String(verified.userId) || session.revoked_at) {
        throw new AppError("AUTH-001");
      }

      if (new Date(session.expires_at).getTime() <= nowMs) {
        throw new AppError("AUTH-001");
      }

      const user = await authRepository.findUserById(verified.userId);
      if (!user) {
        throw new AppError("AUTH-001");
      }
      if (!user.is_active) {
        throw new AppError("AUTH-005");
      }

      const assignments = await authRepository.findActiveAssignmentsByUserId(user.id);
      if (!validateUserRoleAssignments(assignments)) {
        throw new AppError("AUTH-006");
      }

      return {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        sessionId: session.id,
        assignments,
      };
    },

    /** Đổi mật khẩu và thu hồi ngay toàn bộ phiên cũ của tài khoản đó. */
    async changePassword({ userId, currentPassword, newPassword }) {
      const user = await authRepository.findUserById(userId);
      if (!user) {
        throw new AppError("AUTH-001");
      }
      const matched = await verifyPassword(currentPassword, user.password_hash);
      if (!matched) {
        throw new AppError("AUTH-003");
      }
      const nextHash = await hashPassword(newPassword, passwordRounds);
      await authRepository.updatePasswordHash(user.id, nextHash);
      await authRepository.revokeAllSessionsByUserId(user.id);
      return { updated: true };
    },

    /** Thu hồi toàn bộ phiên của một nhân sự (dùng khi khóa tài khoản / nghỉ việc). */
    async revokeAllUserSessions(userId) {
      await authRepository.revokeAllSessionsByUserId(userId);
      return { revoked: true };
    },

    /** Thu hồi khẩn cấp toàn bộ phiên trên hệ thống (khi đổi JWT_SECRET hoặc nghi lộ token). */
    async revokeAllSessions() {
      await authRepository.revokeAllSessions();
      return { revoked: true };
    },
  };
}

export default createAuthService;
