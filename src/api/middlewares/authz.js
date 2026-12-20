/**
 * middlewares/authz.js — Tầng 3 AuthZ: kiểm tra vai trò & phạm vi chi nhánh (AUTH-002).
 *
 * Nguyên tắc (docs/phan-quyen.md):
 *  - Từ chối phân quyền LUÔN trả `403 AUTH-002` qua `loi.js` (không bao giờ trả 404 hay 500).
 *  - Mọi lần bị từ chối đều ghi append-only 1 dòng `audit_logs.AUTH_DENIED`.
 */

import { AUDIT_ACTIONS } from "../config/roles.js";
import { stripQueryString } from "../config/logger.js";
import { AppError } from "../loi.js";
import { assertAllRolesOnBranch, assertBranchAccess } from "../lib/scope.js";

function defaultBranchIdResolver(req) {
  const raw = req.params?.branch_id ?? req.query?.branch_id ?? req.body?.branch_id ?? null;
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function defaultEntityIdResolver(req) {
  const raw = req.params?.id ?? null;
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * Tạo bộ guard phân quyền gắn trực tiếp trên từng endpoint trong route.
 * @param {{ auditLogRepository?: object | null }} [deps]
 */
export function createAuthz({ auditLogRepository = null } = {}) {
  async function logAuthDenied(req, { branchId, entityType, entityId, reason }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog({
        actorUserId: req.user?.id ?? null,
        branchId,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType: entityType || req.baseUrl || "unknown",
        entityId,
        reason: reason || `${req.method} ${stripQueryString(req.originalUrl)}`,
      });
    } catch {
      // Không để lỗi ghi log phụ làm mất mã trả về chuẩn 403 AUTH-002.
    }
  }

  /**
   * Yêu cầu tài khoản mang ÍT NHẤT 1 vai trò trong `allowedRoles` (OR)
   * và hợp lệ theo phạm vi chi nhánh (AND) nếu request có chỉ định `branch_id`.
   */
  function requireRoles(allowedRoles, options = {}) {
    const branchIdResolver = options.branchIdResolver ?? defaultBranchIdResolver;
    const entityIdResolver = options.entityIdResolver ?? defaultEntityIdResolver;
    const entityType = options.entityType ?? "route";

    return async function authzGuard(req, _res, next) {
      const branchId = branchIdResolver(req);
      const entityId = entityIdResolver(req);

      try {
        if (!req.user) {
          return next(new AppError("AUTH-001"));
        }

        // Nếu có branch_id dạng chuỗi sai kiểu ở query/body, chỉ kiểm vai trò trước;
        // validate DTO sẽ chặn 400 VAL-001 sau khi qua AuthZ.
        assertBranchAccess(req.user, allowedRoles, branchId);
        return next();
      } catch (err) {
        if (err?.code === "AUTH-002") {
          await logAuthDenied(req, {
            branchId,
            entityType,
            entityId,
            reason: `Từ chối quyền tại ${req.method} ${stripQueryString(req.originalUrl)}`,
          });
        }
        return next(err);
      }
    };
  }

  /**
   * Yêu cầu quyền kép (ADMIN hoặc kiêm ĐỒNG THỜI mọi vai trò trong `requiredRoles`
   * trên cùng một chi nhánh, ví dụ POS SCR-10: SALE_CSKH + BRANCH_OPS).
   */
  function requireAllRoles(requiredRoles, options = {}) {
    const branchIdResolver = options.branchIdResolver ?? defaultBranchIdResolver;
    const entityIdResolver = options.entityIdResolver ?? defaultEntityIdResolver;
    const entityType = options.entityType ?? "route";

    return async function authzAllRolesGuard(req, _res, next) {
      const branchId = branchIdResolver(req);
      const entityId = entityIdResolver(req);

      try {
        if (!req.user) {
          return next(new AppError("AUTH-001"));
        }

        assertAllRolesOnBranch(req.user, requiredRoles, branchId);
        return next();
      } catch (err) {
        if (err?.code === "AUTH-002") {
          await logAuthDenied(req, {
            branchId,
            entityType,
            entityId,
            reason: `Thiếu quyền kép tại ${req.method} ${stripQueryString(req.originalUrl)}`,
          });
        }
        return next(err);
      }
    };
  }

  return { requireRoles, requireAllRoles };
}

export default createAuthz;
