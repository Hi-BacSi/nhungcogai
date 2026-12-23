/**
 * lib/scope.js — Hàm kiểm tra phân quyền 2 trục (Chức vụ x Phạm vi chi nhánh).
 *
 * Quy tắc bắt buộc (docs/phan-quyen.md Mục 1 & 3):
 *  - Multi-role = OR trên chức vụ, NHƯNG mỗi chức vụ chỉ có hiệu lực (AND) trong đúng
 *    phạm vi chi nhánh được gán cho chức vụ đó.
 *  - Mọi vi phạm quyền đều ném `AppError("AUTH-002")` (HTTP 403), không trả `404`/`500`.
 */

import { ALL_ROLES, ROLE_SCOPE_RULES, ROLES, SCOPE_TYPES } from "../config/roles.js";
import { AppError } from "../loi.js";

/**
 * Kiểm tra cấu trúc phân quyền của một tài khoản có hợp lệ theo `UC-01` E5 hay không:
 *  - Phải có ít nhất 1 dòng `user_branch_roles` đang hoạt động.
 *  - `ADMIN` bắt buộc `scope_type = 'GLOBAL'`.
 *  - `BRANCH_OPS` và `ACCOUNTANT` (v1.6) bắt buộc `scope_type = 'BRANCH'` và đúng 1 chi nhánh.
 *  - Mọi bản ghi `BRANCH` phải có `branch_id`.
 * @param {Array<{ role_code: string, scope_type: string, branch_id: number | string | null }>} assignments
 */
export function validateUserRoleAssignments(assignments) {
  if (!Array.isArray(assignments) || assignments.length === 0) {
    return false;
  }

  const singleBranchCounts = new Map();

  for (const item of assignments) {
    if (!ALL_ROLES.includes(item.role_code)) {
      return false;
    }

    const rule = ROLE_SCOPE_RULES[item.role_code];
    if (rule.requireGlobal && item.scope_type !== SCOPE_TYPES.GLOBAL) {
      return false;
    }

    if (item.scope_type === SCOPE_TYPES.GLOBAL && item.branch_id != null) {
      return false;
    }

    if (item.scope_type === SCOPE_TYPES.BRANCH && item.branch_id == null) {
      return false;
    }

    if (rule.requireSingleBranch) {
      if (item.scope_type !== SCOPE_TYPES.BRANCH || item.branch_id == null) {
        return false;
      }
      singleBranchCounts.set(item.role_code, (singleBranchCounts.get(item.role_code) ?? 0) + 1);
    }
  }

  // Theo UC-04 E6, phan-quyen.md 3.3 & v1.6 1B: mỗi chức vụ requireSingleBranch (BRANCH_OPS, ACCOUNTANT)
  // chỉ được gắn đúng 1 chi nhánh, nhưng tài khoản kiêm nhiệm cả hai vai trò vẫn hợp lệ.
  for (const count of singleBranchCounts.values()) {
    if (count > 1) return false;
  }

  return true;
}

/**
 * Kiểm tra tài khoản có ít nhất một trong các chức vụ được phép (phép OR).
 * @param {{ assignments?: Array<{ role_code: string }> }} authUser
 * @param {string[]} allowedRoles
 */
export function hasAnyRole(authUser, allowedRoles) {
  const assignments = authUser?.assignments ?? [];
  const allowedSet = new Set(allowedRoles);
  return assignments.some((item) => allowedSet.has(item.role_code));
}

/**
 * Tổng hợp phạm vi chi nhánh được phép đối với nhóm chức vụ `allowedRoles`.
 * Ví dụ: Founder mang ADMIN (GLOBAL) + BRANCH_OPS (SG):
 *  - Nếu endpoint cho phép [ADMIN, BRANCH_OPS] -> `isGlobal = true`.
 *  - Nếu endpoint chỉ cho phép [BRANCH_OPS] -> chỉ được phép trên `branchIds = [SG]`.
 *
 * @param {{ assignments?: Array<{ role_code: string, scope_type: string, branch_id: number | string | null }> }} authUser
 * @param {string[]} allowedRoles
 * @returns {{ hasAccess: boolean, isGlobal: boolean, branchIds: string[] }}
 */
export function resolveAllowedBranchIds(authUser, allowedRoles) {
  const assignments = authUser?.assignments ?? [];
  const allowedSet = new Set(allowedRoles);
  const matching = assignments.filter((item) => allowedSet.has(item.role_code));

  if (matching.length === 0) {
    return { hasAccess: false, isGlobal: false, branchIds: [] };
  }

  if (matching.some((item) => item.scope_type === SCOPE_TYPES.GLOBAL)) {
    return { hasAccess: true, isGlobal: true, branchIds: [] };
  }

  const branchIds = [
    ...new Set(
      matching
        .map((item) => item.branch_id)
        .filter((id) => id != null)
        .map((id) => String(id)),
    ),
  ];

  return { hasAccess: branchIds.length > 0, isGlobal: false, branchIds };
}

/**
 * Kiểm tra tài khoản có chức vụ trong `allowedRoles` trên đúng một `branchId` hay không.
 * Dùng cho xét quyền field-level theo `branch_id` của từng dòng dữ liệu (TD-018).
 * @param {{ assignments?: Array<{ role_code: string, scope_type: string, branch_id: number | string | null }> }} authUser
 * @param {string[]} allowedRoles
 * @param {string | number | null | undefined} branchId
 */
export function hasRoleOnBranch(authUser, allowedRoles, branchId) {
  const scope = resolveAllowedBranchIds(authUser, allowedRoles);
  if (!scope.hasAccess) return false;
  if (scope.isGlobal) return true;
  if (branchId == null) return false;
  return scope.branchIds.includes(String(branchId));
}

/**
 * Chặn nếu tài khoản không có quyền hoặc thao tác trên chi nhánh ngoài phạm vi.
 * @param {object} authUser
 * @param {string[]} allowedRoles
 * @param {string | number | null | undefined} targetBranchId
 */
export function assertBranchAccess(authUser, allowedRoles, targetBranchId) {
  const scope = resolveAllowedBranchIds(authUser, allowedRoles);
  if (!scope.hasAccess) {
    throw new AppError("AUTH-002");
  }

  if (targetBranchId == null || scope.isGlobal) {
    return scope;
  }

  if (!scope.branchIds.includes(String(targetBranchId))) {
    throw new AppError("AUTH-002");
  }

  return scope;
}

/**
 * Kiểm tra quyền kép (dùng cho POS SCR-10):
 *  - `ADMIN` (GLOBAL) luôn được phép.
 *  - Hoặc tài khoản phải kiêm ĐỒNG THỜI mọi vai trò trong `requiredRoles`
 *    trên CÙNG chi nhánh `targetBranchId`.
 */
export function assertAllRolesOnBranch(authUser, requiredRoles, targetBranchId) {
  const assignments = authUser?.assignments ?? [];
  const isAdmin = assignments.some(
    (item) => item.role_code === ROLES.ADMIN && item.scope_type === SCOPE_TYPES.GLOBAL,
  );
  if (isAdmin) return;

  if (targetBranchId == null) {
    throw new AppError("AUTH-002");
  }

  const target = String(targetBranchId);
  for (const roleCode of requiredRoles) {
    const ok = assignments.some(
      (item) =>
        item.role_code === roleCode &&
        (item.scope_type === SCOPE_TYPES.GLOBAL || String(item.branch_id) === target),
    );
    if (!ok) {
      throw new AppError("AUTH-002");
    }
  }
}

/**
 * Kiểm tra bản ghi thuộc quyền sở hữu của người gọi (dùng cho phiên cá nhân hoặc Shipper).
 * @param {object} authUser
 * @param {string | number | null | undefined} ownerUserId
 * @param {{ allowAdmin?: boolean }} [options]
 */
export function assertOwnerAccess(authUser, ownerUserId, { allowAdmin = false } = {}) {
  if (allowAdmin && hasAnyRole(authUser, [ROLES.ADMIN])) {
    return;
  }

  if (ownerUserId == null || String(authUser?.id) !== String(ownerUserId)) {
    throw new AppError("AUTH-002");
  }
}
