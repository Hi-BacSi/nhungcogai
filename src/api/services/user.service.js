/**
 * services/user.service.js — Nghiệp vụ quản trị tài khoản nhân sự & phân quyền chức vụ (UC-33).
 *
 * Ranh giới 3 lớp:
 *  - KHÔNG biết HTTP; chỉ nhận dữ liệu thuần và ném `AppError`.
 *  - Kiểm tra đủ ràng buộc 2 trục (Chức vụ × Chi nhánh), chặn gỡ/khóa ADMIN cuối cùng (`BIZ-022`),
 *    chặn trùng định danh (`BIZ-023`), thu hồi phiên khi khóa/đặt lại mật khẩu và ghi `audit_logs`.
 */

import { AppError } from "../loi.js";
import { AUDIT_ACTIONS, ROLES, SCOPE_TYPES } from "../config/roles.js";
import { hasAnyRole, validateUserRoleAssignments } from "../lib/scope.js";
import { hashPassword } from "../lib/password.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9._-]{3,60}$/;
const PHONE_REGEX = /^0[0-9]{9}$/;

function assertAdmin(authUser) {
  if (!hasAnyRole(authUser, [ROLES.ADMIN])) {
    throw new AppError("AUTH-002");
  }
}

function normalizePhoneText(raw) {
  let clean = String(raw ?? "").trim().replace(/[\s.\-()]/g, "");
  if (clean.startsWith("+84")) clean = `0${clean.slice(3)}`;
  else if (clean.startsWith("84") && clean.length === 11) clean = `0${clean.slice(2)}`;
  return clean;
}

function normalizeUsername(raw) {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) {
    throw new AppError("VAL-001", [{ field: "username", issue: "THIEU_TRUONG" }]);
  }
  if (/^[+0-9]+$/.test(text)) {
    const phone = normalizePhoneText(text);
    if (!PHONE_REGEX.test(phone)) {
      throw new AppError("VAL-002", [{ field: "username", issue: "SAI_DINH_DANG" }]);
    }
    return phone;
  }
  if (text.includes("@")) {
    if (!EMAIL_REGEX.test(text) || text.length > 120) {
      throw new AppError("VAL-001", [{ field: "username", issue: "SAI_DINH_DANG" }]);
    }
    return text;
  }
  if (!USERNAME_REGEX.test(text)) {
    throw new AppError("VAL-001", [{ field: "username", issue: "SAI_DINH_DANG" }]);
  }
  return text;
}

function normalizeOptionalPhone(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || String(raw).trim() === "") return null;
  const clean = normalizePhoneText(raw);
  if (!PHONE_REGEX.test(clean)) {
    throw new AppError("VAL-002", [{ field: "phone", issue: "SAI_DINH_DANG" }]);
  }
  return clean;
}

function normalizeFullName(raw) {
  const text = String(raw ?? "").trim();
  if (!text) {
    throw new AppError("VAL-001", [{ field: "full_name", issue: "THIEU_TRUONG" }]);
  }
  if (text.length > 150) {
    throw new AppError("VAL-001", [{ field: "full_name", issue: "QUA_DAI" }]);
  }
  return text;
}

function validatePassword(raw, field = "password") {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    throw new AppError("VAL-001", [{ field, issue: "THIEU_TRUONG" }]);
  }
  if (raw.length < 8 || raw.length > 128) {
    throw new AppError("VAL-001", [{ field, issue: "DO_DAI_KHONG_HOP_LE" }]);
  }
  return raw;
}

function summarizeAssignments(assignments) {
  return (assignments ?? []).map((item) => ({
    role_code: item.role_code,
    scope_type: item.scope_type,
    branch_id: item.branch_id ?? null,
  }));
}

async function resolveAssignments(rawAssignments, roles, repo, client) {
  if (!Array.isArray(rawAssignments) || rawAssignments.length === 0) {
    throw new AppError("BIZ-021", [{ field: "assignments", issue: "THIEU_CHUC_VU" }]);
  }
  const roleByCode = new Map(roles.map((r) => [r.code, r]));
  const seen = new Set();
  const branchIds = [];
  const normalized = [];

  for (const item of rawAssignments) {
    const role = roleByCode.get(item?.role_code);
    if (!role) throw new AppError("BIZ-021", [{ field: "assignments", issue: "CHUC_VU_KHONG_HOP_LE" }]);
    const scopeType = item.scope_type;
    const branchId = scopeType === SCOPE_TYPES.BRANCH ? Number(item.branch_id) : null;
    const key = `${role.code}:${scopeType}:${branchId ?? 0}`;
    if (seen.has(key)) {
      throw new AppError("BIZ-021", [{ field: "assignments", issue: "TRUNG_PHAN_QUYEN" }]);
    }
    seen.add(key);
    if (scopeType === SCOPE_TYPES.BRANCH) {
      if (!Number.isInteger(branchId) || branchId <= 0) {
        throw new AppError("BIZ-021", [{ field: "assignments", issue: "THIEU_CHI_NHANH" }]);
      }
      branchIds.push(branchId);
    }
    normalized.push({
      role_id: role.id,
      role_code: role.code,
      scope_type: scopeType,
      branch_id: branchId,
    });
  }

  if (!validateUserRoleAssignments(normalized)) {
    throw new AppError("BIZ-021", [{ field: "assignments", issue: "PHAM_VI_KHONG_HOP_LE" }]);
  }
  if (branchIds.length > 0) {
    const found = await repo.findBranchesByIds([...new Set(branchIds)], client);
    const foundIds = new Set(found.map((b) => Number(b.id)));
    if ([...new Set(branchIds)].some((id) => !foundIds.has(id))) {
      throw new AppError("APP-002");
    }
  }
  return normalized;
}

function isActiveAdmin(user) {
  return Boolean(user?.is_active) && (user.assignments ?? []).some((a) => a.role_code === ROLES.ADMIN);
}

function mapPgUniqueError(err) {
  if (err?.code === "23505") return new AppError("BIZ-023");
  return err;
}

function buildUpdateAuditPayload(existing, fullName, phone, nextActive, assignments) {
  return {
    beforeValue: {
      full_name: existing.full_name,
      phone: existing.phone,
      is_active: existing.is_active,
      assignments: summarizeAssignments(existing.assignments),
    },
    afterValue: {
      full_name: fullName ?? existing.full_name,
      phone: phone !== undefined ? phone : existing.phone,
      is_active: nextActive,
      assignments: summarizeAssignments(assignments ?? existing.assignments),
    },
  };
}

async function assertUpdateAllowed({
  authUser,
  userId,
  existing,
  isActive,
  assignments,
  phone,
  userRepository,
  client,
}) {
  const nextActive = isActive !== undefined ? isActive : existing.is_active;
  if (isActive === false && String(userId) === String(authUser.id)) {
    throw new AppError("BIZ-022");
  }
  const losesAdmin =
    isActiveAdmin(existing) &&
    (!nextActive || !(assignments ?? existing.assignments).some((a) => a.role_code === ROLES.ADMIN));
  if (losesAdmin) {
    const count = await userRepository.countActiveAdminsExcluding(userId, client);
    if (count === 0) throw new AppError("BIZ-022");
  }
  if (phone !== undefined) {
    const conflict = await userRepository.findUserConflict(
      { username: existing.username, phone, excludeUserId: userId },
      client,
    );
    if (conflict) throw new AppError("BIZ-023");
  }
  return nextActive;
}

export function createUserService({ userRepository, auditLogRepository, passwordRounds } = {}) {
  async function assertNotLastAdmin(excludeUserId, client) {
    const count = await userRepository.countActiveAdminsExcluding(excludeUserId, client);
    if (count === 0) throw new AppError("BIZ-022");
  }

  async function recordUserAudit(entry, client) {
    if (!auditLogRepository?.recordAuditLog) return;
    await auditLogRepository.recordAuditLog(entry, client);
  }

  return {
    async listRoles({ authUser }) {
      assertAdmin(authUser);
      const roles = await userRepository.listRoles();
      return { data: roles };
    },

    async listUsers({ authUser, query }) {
      assertAdmin(authUser);
      const page = query.page ?? 1;
      const limit = query.limit ?? 20;
      const { data, total } = await userRepository.listUsers({
        q: query.q ?? null,
        status: query.status ?? null,
        roleCode: query.role_code ?? null,
        branchId: query.branch_id ?? null,
        sortBy: query.sortBy ?? "created_at",
        sortDir: query.sortDir ?? "DESC",
        page,
        limit,
      });
      return {
        data,
        meta: { page, limit, total, total_pages: total === 0 ? 0 : Math.ceil(total / limit) },
      };
    },

    async getUserDetail({ authUser, userId }) {
      assertAdmin(authUser);
      const user = await userRepository.findUserById(userId);
      if (!user) throw new AppError("APP-002");
      return { user };
    },

    async createUser({ authUser, payload }) {
      assertAdmin(authUser);
      const username = normalizeUsername(payload.username);
      const fullName = normalizeFullName(payload.full_name);
      const phone = normalizeOptionalPhone(payload.phone) ?? null;
      const password = validatePassword(payload.password, "password");
      const isActive = payload.is_active ?? true;

      try {
        const userId = await userRepository.withTransaction(async (client) => {
          const roles = await userRepository.listRoles(client);
          const assignments = await resolveAssignments(payload.assignments, roles, userRepository, client);
          const conflict = await userRepository.findUserConflict({ username, phone }, client);
          if (conflict) throw new AppError("BIZ-023");
          const passwordHash = await hashPassword(password, passwordRounds);
          const newId = await userRepository.insertUser(
            { username, fullName, phone, passwordHash, isActive },
            client,
          );
          await userRepository.replaceUserAssignments(newId, assignments, client);
          await recordUserAudit(
            {
              actorUserId: authUser.id,
              actionType: AUDIT_ACTIONS.USER_CREATED,
              entityType: "users",
              entityId: newId,
              afterValue: {
                username,
                full_name: fullName,
                phone,
                is_active: isActive,
                assignments: summarizeAssignments(assignments),
              },
            },
            client,
          );
          return newId;
        });
        const user = await userRepository.findUserById(userId);
        return { user };
      } catch (err) {
        throw mapPgUniqueError(err);
      }
    },

    async updateUser({ authUser, userId, payload }) {
      assertAdmin(authUser);
      const fullName =
        payload.full_name !== undefined ? normalizeFullName(payload.full_name) : undefined;
      const phone = normalizeOptionalPhone(payload.phone);
      const isActive = payload.is_active;
      try {
        const user = await userRepository.withTransaction(async (client) => {
          const existing = await userRepository.findUserById(userId, client);
          if (!existing) throw new AppError("APP-002");
          let assignments;
          if (payload.assignments !== undefined) {
            const roles = await userRepository.listRoles(client);
            assignments = await resolveAssignments(payload.assignments, roles, userRepository, client);
          }
          const nextActive = await assertUpdateAllowed({
            authUser, userId, existing, isActive, assignments, phone, userRepository, client,
          });
          if (fullName !== undefined || phone !== undefined || isActive !== undefined) {
            await userRepository.updateUser(userId, { fullName, phone, isActive }, client);
          }
          if (assignments) await userRepository.replaceUserAssignments(userId, assignments, client);
          if (existing.is_active && nextActive === false) {
            await userRepository.revokeAllSessionsByUserId(userId, client);
          }
          await recordUserAudit(
            {
              actorUserId: authUser.id,
              actionType: AUDIT_ACTIONS.USER_UPDATED,
              entityType: "users",
              entityId: userId,
              ...buildUpdateAuditPayload(existing, fullName, phone, nextActive, assignments),
            },
            client,
          );
          return userRepository.findUserById(userId, client);
        });
        return { user };
      } catch (err) {
        throw mapPgUniqueError(err);
      }
    },

    async changeUserStatus({ authUser, userId, isActive }) {
      assertAdmin(authUser);
      return userRepository.withTransaction(async (client) => {
        const existing = await userRepository.findUserById(userId, client);
        if (!existing) throw new AppError("APP-002");
        if (isActive === false) {
          if (String(userId) === String(authUser.id)) throw new AppError("BIZ-022");
          if (isActiveAdmin(existing)) await assertNotLastAdmin(userId, client);
        }
        await userRepository.updateUser(userId, { isActive }, client);
        const revokedCount =
          existing.is_active && !isActive
            ? await userRepository.revokeAllSessionsByUserId(userId, client)
            : 0;
        await recordUserAudit(
          {
            actorUserId: authUser.id,
            actionType: AUDIT_ACTIONS.USER_STATUS_CHANGED,
            entityType: "users",
            entityId: userId,
            beforeValue: { is_active: existing.is_active },
            afterValue: { is_active: isActive, revoked_sessions_count: revokedCount },
          },
          client,
        );
        return {
          user: { id: existing.id, is_active: isActive, revoked_sessions_count: revokedCount },
        };
      });
    },

    async resetUserPassword({ authUser, userId, newPassword }) {
      assertAdmin(authUser);
      validatePassword(newPassword, "new_password");
      const passwordHash = await hashPassword(newPassword, passwordRounds);
      return userRepository.withTransaction(async (client) => {
        const existing = await userRepository.findUserById(userId, client);
        if (!existing) throw new AppError("APP-002");
        await userRepository.updateUserPassword(userId, passwordHash, client);
        const revokedCount = await userRepository.revokeAllSessionsByUserId(userId, client);
        await recordUserAudit(
          {
            actorUserId: authUser.id,
            actionType: AUDIT_ACTIONS.USER_PASSWORD_RESET,
            entityType: "users",
            entityId: userId,
            afterValue: { revoked_sessions_count: revokedCount },
          },
          client,
        );
        return { updated: true, revoked_sessions_count: revokedCount };
      });
    },

    async revokeUserSessions({ authUser, userId }) {
      assertAdmin(authUser);
      return userRepository.withTransaction(async (client) => {
        const existing = await userRepository.findUserById(userId, client);
        if (!existing) throw new AppError("APP-002");
        const revokedCount = await userRepository.revokeAllSessionsByUserId(userId, client);
        await recordUserAudit(
          {
            actorUserId: authUser.id,
            actionType: AUDIT_ACTIONS.USER_SESSIONS_REVOKED,
            entityType: "user_sessions",
            entityId: userId,
            afterValue: { revoked_sessions_count: revokedCount },
          },
          client,
        );
        return { revoked: true, revoked_sessions_count: revokedCount };
      });
    },
  };
}

export default createUserService;
