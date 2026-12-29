/**
 * services/customer-tag.service.js — Nghiệp vụ danh mục nhãn khách hàng dùng chung
 * (`customer_tags`, UC-35 / SCR-16, Mức 2).
 *
 * Ranh giới 3 lớp: không biết HTTP; ném AppError; ghi audit_logs trong cùng transaction.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { hasAnyRole } from "../lib/scope.js";

export const TAG_READ_ROLES = Object.freeze([ROLES.ADMIN, ROLES.SALE_CSKH]);
export const TAG_WRITE_ROLES = Object.freeze([ROLES.ADMIN]);

const MAX_TAG_LENGTH = 50;

/** Chuẩn hóa tên nhãn: Unicode NFC + trim + gộp nhiều khoảng trắng thành 1 khoảng trắng. */
export function normalizeTagName(raw) {
  return String(raw ?? "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ");
}

function assertValidTagName(raw) {
  const name = normalizeTagName(raw);
  if (!name) {
    throw new AppError("VAL-001", [{ field: "name", issue: "REQUIRED" }]);
  }
  if (name.length > MAX_TAG_LENGTH) {
    throw new AppError("VAL-001", [{ field: "name", issue: "TOO_LONG" }]);
  }
  return name;
}

function isUniqueViolation(err) {
  return Boolean(err && (err.code === "23505" || err.constraint === "uq_customer_tags_name_active"));
}

/**
 * Tạo service danh mục nhãn khách hàng (UC-35).
 * @param {{ customerTagRepository: object, auditLogRepository?: object | null }} deps
 */
export function createCustomerTagService({ customerTagRepository, auditLogRepository = null }) {
  async function recordAuthDenied({ authUser, entityId = null, reason }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog({
        actorUserId: authUser?.id ?? null,
        branchId: null,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType: "customer_tags",
        entityId,
        reason,
      });
    } catch {
      // Không che lỗi 403 AUTH-002 gốc.
    }
  }

  async function assertTagPermission({ authUser, roles, entityId = null, reason }) {
    if (hasAnyRole(authUser, roles)) return;
    await recordAuthDenied({ authUser, entityId, reason });
    throw new AppError("AUTH-002");
  }

  async function saveTagOrThrow(id, patch, client) {
    try {
      return await customerTagRepository.updateTag(id, patch, client);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new AppError("BIZ-018", [{ field: "name", issue: "DUPLICATE_TAG_NAME" }]);
      }
      throw err;
    }
  }

  return {
    /** GET /api/customer-tags — ADMIN và SALE_CSKH đều được đọc. */
    async listCustomerTags({ authUser, query = {} }) {
      await assertTagPermission({
        authUser,
        roles: TAG_READ_ROLES,
        reason: "Không đủ quyền xem danh mục nhãn khách hàng",
      });
      const isActive =
        query.is_active === true || query.is_active === false ? query.is_active : null;
      const data = await customerTagRepository.listTags({ isActive }, null);
      return { data };
    },

    /** POST /api/customer-tags — chỉ ADMIN. */
    async createCustomerTag({ authUser, payload = {} }) {
      await assertTagPermission({
        authUser,
        roles: TAG_WRITE_ROLES,
        reason: "Chỉ ADMIN được tạo nhãn khách hàng",
      });
      const name = assertValidTagName(payload.name);

      return customerTagRepository.withTransaction(async (client) => {
        const existing = await customerTagRepository.findByNormalizedName(name.toLowerCase(), client);
        if (existing) {
          throw new AppError("BIZ-018", [{ field: "name", issue: "DUPLICATE_TAG_NAME" }]);
        }
        let created;
        try {
          created = await customerTagRepository.createTag(
            { name, createdByUserId: authUser.id },
            client,
          );
        } catch (err) {
          if (isUniqueViolation(err)) {
            throw new AppError("BIZ-018", [{ field: "name", issue: "DUPLICATE_TAG_NAME" }]);
          }
          throw err;
        }
        await auditLogRepository?.recordAuditLog?.(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.CUSTOMER_TAG_CREATED,
            entityType: "customer_tags",
            entityId: created.id,
            afterValue: { name: created.name, is_active: created.is_active },
          },
          client,
        );
        return { tag: created };
      });
    },

    /** PATCH /api/customer-tags/:id — chỉ ADMIN (sửa tên / bật-tắt Ngưng dùng). */
    async updateCustomerTag({ authUser, tagId, payload = {} }) {
      await assertTagPermission({
        authUser,
        roles: TAG_WRITE_ROLES,
        entityId: tagId ?? null,
        reason: "Chỉ ADMIN được cập nhật nhãn khách hàng",
      });
      const hasName = payload.name !== undefined;
      const hasIsActive = payload.is_active !== undefined;
      if (!hasName && !hasIsActive) {
        throw new AppError("VAL-001", [{ field: "body", issue: "EMPTY_PATCH" }]);
      }
      const nextName = hasName ? assertValidTagName(payload.name) : undefined;
      const nextIsActive = hasIsActive ? Boolean(payload.is_active) : undefined;

      return customerTagRepository.withTransaction(async (client) => {
        const existing = await customerTagRepository.findByIdForUpdate(tagId, client);
        if (!existing) throw new AppError("APP-002");
        const oldName = existing.name;
        const oldActive = existing.is_active;
        const renaming = nextName !== undefined && nextName !== oldName;

        if (renaming) {
          const dup = await customerTagRepository.findByNormalizedName(nextName.toLowerCase(), client);
          if (dup && Number(dup.id) !== Number(existing.id)) {
            throw new AppError("BIZ-018", [{ field: "name", issue: "DUPLICATE_TAG_NAME" }]);
          }
        }

        const updated = await saveTagOrThrow(existing.id, { name: nextName, isActive: nextIsActive }, client);
        let updatedCustomersCount = 0;
        if (renaming) {
          updatedCustomersCount = await customerTagRepository.renameTagOnCustomers(oldName, updated.name, client);
        }

        await auditLogRepository?.recordAuditLog?.(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.CUSTOMER_TAG_UPDATED,
            entityType: "customer_tags",
            entityId: existing.id,
            beforeValue: { name: oldName, is_active: oldActive },
            afterValue: {
              name: updated.name,
              is_active: updated.is_active,
              updated_customers_count: updatedCustomersCount,
            },
          },
          client,
        );
        return { tag: updated, updated_customers_count: updatedCustomersCount };
      });
    },
  };
}

export default createCustomerTagService;
