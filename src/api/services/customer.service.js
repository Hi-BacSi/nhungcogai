/**
 * services/customer.service.js — Tra cứu khách (UC-09, SCR-06) & Quản lý hồ sơ/danh sách
 * khách hàng (UC-35, SCR-16, v1.3).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Giữ nguyên 100% ngoại lệ NĐ 13/2023 cho `searchCustomers` (tối đa 5 dòng, q ≥ 3 ký tự).
 *  - Mọi thao tác ghi nhiều bảng của UC-35 bọc trong `customerRepository.withTransaction`.
 *  - Phân quyền 2 trục (ADMIN toàn quyền; SALE_CSKH xem/tạo theo chi nhánh, chỉ sửa khách
 *    mình phụ trách và không được đổi người phụ trách / cờ freeship / khởi tạo tích điểm).
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { formatLocalDateYmd, isValidCalendarYmd } from "../lib/date-vn.js";
import { isValidVnPhone, normalizePhone } from "../lib/phone.js";
import { parseSort } from "../lib/query-helpers.js";
import { hasAnyRole, resolveAllowedBranchIds } from "../lib/scope.js";
import {
  buildImportTemplateCsv,
  MAX_IMPORT_REASON_LENGTH,
  MAX_IMPORT_ROWS,
  validateAndClassifyImportRows,
} from "./customer-import.helper.js";
import { normalizeTagName } from "./customer-tag.service.js";

/** Số ký tự tối thiểu để bắt đầu tra cứu (VAL-006). */
const MIN_KEYWORD_LENGTH = 3;
const MAX_TAGS = 5;
const MAX_NOTE_LENGTH = 500;
const SOURCE_CHANNELS = Object.freeze([
  "ZALO",
  "FACEBOOK",
  "TIKTOK",
  "REFERRAL",
  "WALK_IN",
  "OTHER",
]);
const CARE_STATUSES = Object.freeze(["ACTIVE", "PAUSED"]);
const DIRECTORY_SORT_FIELDS = new Set([
  "created_at",
  "full_name",
  "loyalty_stamp_count",
  "last_order_at",
  "total_spent_vnd",
]);

function normalizeTags(rawTags) {
  if (rawTags === undefined || rawTags === null) return [];
  if (!Array.isArray(rawTags)) {
    throw new AppError("VAL-001", [{ field: "tags", issue: "INVALID_ARRAY" }]);
  }
  const cleaned = [];
  for (const item of rawTags) {
    const text = normalizeTagName(item);
    if (!text) continue;
    if (text.length > 50) {
      throw new AppError("VAL-001", [{ field: "tags", issue: "TAG_TOO_LONG" }]);
    }
    if (!cleaned.includes(text)) cleaned.push(text);
  }
  if (cleaned.length > MAX_TAGS) {
    throw new AppError("VAL-001", [{ field: "tags", issue: "TOO_MANY_TAGS" }]);
  }
  return cleaned;
}

function normalizeNote(rawNote) {
  if (rawNote === undefined || rawNote === null) return null;
  if (typeof rawNote !== "string") {
    throw new AppError("VAL-001", [{ field: "note", issue: "INVALID_STRING" }]);
  }
  const trimmed = rawNote.trim();
  if (trimmed === "") return null;
  if (trimmed.length > MAX_NOTE_LENGTH) {
    throw new AppError("VAL-001", [{ field: "note", issue: "TOO_LONG" }]);
  }
  return trimmed;
}

function normalizeSourceChannel(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  const text = String(raw).trim().toUpperCase();
  if (!SOURCE_CHANNELS.includes(text)) {
    throw new AppError("VAL-001", [{ field: "source_channel", issue: "INVALID_VALUE" }]);
  }
  return text;
}

function normalizeFullName(raw) {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text) {
    throw new AppError("VAL-001", [{ field: "full_name", issue: "REQUIRED" }]);
  }
  return text;
}

function normalizePhoneField(raw) {
  const rawText = typeof raw === "string" ? raw.trim() : "";
  if (!rawText) {
    throw new AppError("VAL-001", [{ field: "phone", issue: "REQUIRED" }]);
  }
  const normalized = normalizePhone(rawText);
  if (!isValidVnPhone(normalized)) {
    throw new AppError("VAL-002", [{ field: "phone", issue: "SAI_DINH_DANG" }]);
  }
  return normalized;
}

function normalizeDefaultAddress(raw) {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim();
  return text === "" ? null : text;
}

function isUniquePhoneViolation(err) {
  return (
    err?.code === "23505" &&
    (err?.constraint === "uq_customers_phone_active" ||
      String(err?.message ?? "").includes("uq_customers_phone_active"))
  );
}

function normalizeOpeningLoyalty({ stamps, reason, authUser }) {
  const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);
  if (stamps === undefined || stamps === null) return null;
  if (!isAdmin) {
    throw new AppError("AUTH-002", [{ field: "opening_loyalty_stamps", issue: "ADMIN_ONLY" }]);
  }
  const value = Number(stamps);
  if (!Number.isInteger(value) || value < 0 || value > 4) {
    throw new AppError("VAL-001", [{ field: "opening_loyalty_stamps", issue: "OUT_OF_RANGE" }]);
  }
  if (value === 0) return null;
  const trimmedReason = String(reason ?? "").trim();
  if (!trimmedReason) {
    throw new AppError("BIZ-010", [{ field: "opening_loyalty_reason", issue: "REQUIRED" }]);
  }
  return { stamps: value, reason: trimmedReason };
}

function normalizeInitialCareDueDate(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  const text = String(raw).trim();
  if (!isValidCalendarYmd(text)) {
    throw new AppError("VAL-001", [{ field: "initial_care_due_date", issue: "INVALID_DATE" }]);
  }
  const today = formatLocalDateYmd(new Date());
  if (text < today) {
    throw new AppError("VAL-004", [{ field: "initial_care_due_date", issue: "PAST_DATE" }]);
  }
  return text;
}

function formatCustomerRow(row) {
  return {
    ...row,
    primary_branch_id: row.primary_branch_id ?? null,
    source_channel: row.source_channel ?? null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    note: row.note ?? null,
    has_prior_delivery_history: Boolean(row.has_prior_delivery_history),
    is_anonymized: Boolean(row.is_anonymized),
    loyalty_stamp_count: Number(row.loyalty_stamp_count ?? 0),
  };
}

/**
 * @param {{
 *   customerRepository: object,
 *   auditLogRepository?: object | null,
 *   branchRepository?: object | null,
 * }} deps
 */
export function createCustomerService({
  customerRepository,
  customerTagRepository = null,
  auditLogRepository = null,
  branchRepository: _branchRepository = null,
}) {
  const tagRepo = customerTagRepository ?? null;

  async function resolveValidatedTags({ rawTags, existingTags = null, client = null }) {
    const normalized = normalizeTags(rawTags);
    if (!tagRepo?.listAll) {
      // Tương thích ngược các unit test cũ không truyền customerTagRepository.
      return normalized;
    }
    if (normalized.length === 0) return [];
    const allTags = await tagRepo.listAll(client);
    const byLower = new Map(allTags.map((t) => [normalizeTagName(t.name).toLowerCase(), t]));
    const existingSet = new Set((existingTags ?? []).map((t) => normalizeTagName(t).toLowerCase()));
    const result = [];
    for (const item of normalized) {
      const lower = item.toLowerCase();
      const matched = byLower.get(lower);
      if (!matched) {
        throw new AppError("VAL-001", [{ field: "tags", issue: "TAG_NOT_FOUND" }]);
      }
      if (!matched.is_active && !existingSet.has(lower)) {
        throw new AppError("VAL-001", [{ field: "tags", issue: "TAG_INACTIVE" }]);
      }
      if (!result.includes(matched.name)) result.push(matched.name);
    }
    return result;
  }
  async function recordAuthDenied({ authUser, branchId = null, entityId = null, reason }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog({
        actorUserId: authUser?.id ?? null,
        branchId,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType: "customers",
        entityId,
        reason,
      });
    } catch {
      // không để lỗi ghi audit phụ làm mất 403 AUTH-002
    }
  }

  async function assertCustomerAccessWithAudit({
    authUser,
    customer,
    requireOwner = false,
    entityId = null,
  }) {
    if (hasAnyRole(authUser, [ROLES.ADMIN])) return;
    const scope = resolveAllowedBranchIds(authUser, [ROLES.SALE_CSKH]);
    const branchOk =
      scope.hasAccess &&
      (scope.isGlobal ||
        (customer.primary_branch_id != null &&
          scope.branchIds.includes(String(customer.primary_branch_id))));
    const ownerOk =
      !requireOwner || String(customer.care_owner_user_id ?? "") === String(authUser.id);

    if (!branchOk || !ownerOk) {
      await recordAuthDenied({
        authUser,
        branchId: customer.primary_branch_id ?? null,
        entityId: entityId ?? customer.id ?? null,
        reason: !branchOk
          ? "Ngoài phạm vi chi nhánh khách hàng"
          : "Không phải người phụ trách khách hàng",
      });
      throw new AppError("AUTH-002");
    }
  }

  async function resolvePrimaryBranchId({ authUser, requestedBranchId, client }) {
    const scope = resolveAllowedBranchIds(authUser, [ROLES.SALE_CSKH]);
    const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);

    if (requestedBranchId !== undefined && requestedBranchId !== null && requestedBranchId !== "") {
      const id = Number(requestedBranchId);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError("VAL-001", [{ field: "primary_branch_id", issue: "INVALID_ID" }]);
      }
      if (!isAdmin) {
        if (!scope.hasAccess || (!scope.isGlobal && !scope.branchIds.includes(String(id)))) {
          await recordAuthDenied({
            authUser,
            branchId: id,
            reason: "Tạo/cập nhật khách ngoài phạm vi chi nhánh",
          });
          throw new AppError("AUTH-002");
        }
      }
      const branch = await customerRepository.findBranchById(id, client);
      if (!branch) throw new AppError("APP-002");
      return branch;
    }

    if (!isAdmin) {
      if (!scope.hasAccess) {
        await recordAuthDenied({
          authUser,
          reason: "Thiếu phạm vi SALE_CSKH khi tạo khách",
        });
        throw new AppError("AUTH-002");
      }
      if (!scope.isGlobal) {
        const branch = await customerRepository.findBranchById(Number(scope.branchIds[0]), client);
        if (!branch) throw new AppError("APP-002");
        return branch;
      }
    }

    const fallback = await customerRepository.findFirstActiveBranch(client);
    if (!fallback) throw new AppError("APP-002");
    return fallback;
  }

  async function resolveCareOwnerId({ authUser, requestedOwnerId, client }) {
    const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);
    if (requestedOwnerId !== undefined && requestedOwnerId !== null && requestedOwnerId !== "") {
      if (!isAdmin) {
        await recordAuthDenied({
          authUser,
          reason: "SALE_CSKH không được đổi người phụ trách khách hàng",
        });
        throw new AppError("AUTH-002");
      }
      const id = Number(requestedOwnerId);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError("VAL-001", [{ field: "care_owner_user_id", issue: "INVALID_ID" }]);
      }
      const owner = customerRepository.findAssignableCareOwnerById
        ? await customerRepository.findAssignableCareOwnerById(id, client)
        : await customerRepository.findActiveUserById(id, client);
      if (!owner) throw new AppError("APP-002");
      return owner.id;
    }
    if (!isAdmin) return authUser.id;
    const self = await customerRepository.findActiveUserById(authUser.id, client);
    if (self) return self.id;
    const fallbackList = await customerRepository.listAssignableCareOwners(client);
    if (fallbackList.length > 0) return fallbackList[0].id;
    return authUser.id;
  }

  return {
    /**
     * Tra cứu khách theo SĐT hoặc tên (UC-09, SCR-06, SCR-10).
     * Giữ nguyên ngoại lệ NĐ 13/2023: q ≥ 3 ký tự, tối đa 5 dòng, không có meta.total.
     */
    async searchCustomers({ q }) {
      const keyword = String(q ?? "").trim();
      if (keyword.length < MIN_KEYWORD_LENGTH) {
        throw new AppError("VAL-006", [{ field: "q", issue: "TOO_SMALL" }]);
      }

      const rows = await customerRepository.searchCustomers({ q: keyword, limit: 5 });

      return {
        data: rows.map((row) => ({
          id: row.id,
          phone: row.phone,
          phone_masked: row.phone ? `${row.phone.slice(0, 4)}***${row.phone.slice(-3)}` : null,
          full_name: row.full_name,
          default_address: row.default_address,
          note: row.note ?? null,
          loyalty_stamp_count: row.loyalty_stamp_count,
          care_owner_user_id: row.care_owner_user_id,
          last_order_at: row.last_order_at,
          last_order_code: row.last_order_code,
        })),
      };
    },

    /** Danh sách nhân sự có thể phụ trách khách (ADMIN / SALE_CSKH đang hoạt động — chỉ ADMIN được xem). */
    async listAssignableCareOwners({ authUser }) {
      if (!hasAnyRole(authUser, [ROLES.ADMIN])) {
        await recordAuthDenied({
          authUser,
          reason: "Chỉ ADMIN được xem danh sách nhân sự phụ trách khách",
        });
        throw new AppError("AUTH-002");
      }
      const rows = await customerRepository.listAssignableCareOwners();
      return {
        data: rows.map((u) => ({
          id: u.id,
          full_name: u.full_name,
          username: u.username,
        })),
      };
    },

    /** Danh sách khách hàng phân trang kèm 4 chỉ số động (UC-35, SCR-16). */
    async listCustomerDirectory({ authUser, query = {} }) {
      const scope = resolveAllowedBranchIds(authUser, [ROLES.ADMIN, ROLES.SALE_CSKH]);
      if (!scope.hasAccess) {
        await recordAuthDenied({ authUser, reason: "Không đủ quyền xem danh bạ khách" });
        throw new AppError("AUTH-002");
      }

      if (query.branch_id != null && query.branch_id !== "") {
        if (!scope.isGlobal && !scope.branchIds.includes(String(query.branch_id))) {
          await recordAuthDenied({
            authUser,
            branchId: Number(query.branch_id),
            reason: "Lọc danh bạ khách ngoài phạm vi chi nhánh",
          });
          throw new AppError("AUTH-002");
        }
      }

      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
      const sort = parseSort(
        query.sort ?? { sortBy: "created_at", sortDir: "DESC" },
        DIRECTORY_SORT_FIELDS,
        { sortBy: "created_at", sortDir: "DESC" },
      );
      if (!sort) {
        throw new AppError("VAL-001", [{ field: "sort", issue: "INVALID_SORT" }]);
      }

      if (query.care_status && !CARE_STATUSES.includes(query.care_status)) {
        throw new AppError("VAL-001", [{ field: "care_status", issue: "INVALID_VALUE" }]);
      }
      if (query.source_channel && !SOURCE_CHANNELS.includes(String(query.source_channel))) {
        throw new AppError("VAL-001", [{ field: "source_channel", issue: "INVALID_VALUE" }]);
      }

      const q = String(query.q ?? "").trim();
      if (q && q.length < MIN_KEYWORD_LENGTH) {
        throw new AppError("VAL-001", [{ field: "q", issue: "TOO_SMALL" }]);
      }

      const { items, total } = await customerRepository.listCustomerDirectory({
        filters: {
          isGlobal: scope.isGlobal,
          branchIds: scope.branchIds,
          branchId: query.branch_id ? Number(query.branch_id) : null,
          careOwnerUserId: query.care_owner_user_id ? Number(query.care_owner_user_id) : null,
          sourceChannel: query.source_channel || null,
          tag: query.tag ? String(query.tag).trim() : null,
          careStatus: query.care_status || null,
          inactiveDays:
            query.inactive_days != null && query.inactive_days !== ""
              ? Number(query.inactive_days)
              : null,
          q: q || null,
        },
        pagination: { page, limit },
        sort,
      });

      const totalPages = total > 0 ? Math.ceil(total / limit) : 0;
      return {
        data: items.map(formatCustomerRow),
        meta: { page, limit, total, total_pages: totalPages },
      };
    },

    /** Hồ sơ khách 360° (UC-35, SCR-16). */
    async getCustomerDetail({ authUser, customerId }) {
      const customer = await customerRepository.findCustomerById(customerId);
      if (!customer) throw new AppError("APP-002");

      await assertCustomerAccessWithAudit({
        authUser,
        customer,
        requireOwner: false,
        entityId: customer.id,
      });

      const [stats, recentOrders, loyaltyLedgers, recentCareLogs, activeReminder] =
        await Promise.all([
          customerRepository.getCustomerStatsDetail(customer.id),
          customerRepository.listCustomerOrders(customer.id, 20),
          customerRepository.listCustomerLoyaltyLedgers(customer.id, 50),
          customerRepository.listCustomerCareLogs(customer.id, 30),
          customerRepository.findPendingReminderByCustomerId(customer.id),
        ]);

      const freeshipEligible =
        !customer.has_prior_delivery_history && !stats.has_completed_bike_delivery;

      return {
        customer: formatCustomerRow(customer),
        stats: {
          total_completed_orders: stats.total_completed_orders,
          total_boxes_purchased: stats.total_boxes_purchased,
          total_spent_vnd: stats.total_spent_vnd,
          last_order_at: stats.last_order_at,
          favorite_product: stats.favorite_product,
          preferred_delivery_method: stats.preferred_delivery_method,
          freeship_eligible: freeshipEligible,
        },
        active_reminder: activeReminder,
        recent_orders: recentOrders,
        loyalty_ledgers: loyaltyLedgers,
        recent_care_logs: recentCareLogs,
      };
    },

    /** Tạo hồ sơ khách mới (UC-35) — bọc trọn transaction nhiều bảng. */
    async createCustomer({ authUser, payload = {} }) {
      const scope = resolveAllowedBranchIds(authUser, [ROLES.ADMIN, ROLES.SALE_CSKH]);
      if (!scope.hasAccess) {
        await recordAuthDenied({ authUser, reason: "Không đủ quyền tạo khách hàng" });
        throw new AppError("AUTH-002");
      }

      const phone = normalizePhoneField(payload.phone);
      const fullName = normalizeFullName(payload.full_name);
      const defaultAddress = normalizeDefaultAddress(payload.default_address);
      const sourceChannel = normalizeSourceChannel(payload.source_channel);
      const rawNormalizedTags = normalizeTags(payload.tags);
      const note = normalizeNote(payload.note);
      const hasPriorDelivery = Boolean(payload.has_prior_delivery_history);
      if (hasPriorDelivery && !hasAnyRole(authUser, [ROLES.ADMIN])) {
        await recordAuthDenied({
          authUser,
          reason: "SALE_CSKH không được đặt cờ đã từng mua giao hàng",
        });
        throw new AppError("AUTH-002");
      }
      if (
        !hasAnyRole(authUser, [ROLES.ADMIN]) &&
        payload.opening_loyalty_stamps !== undefined &&
        payload.opening_loyalty_stamps !== null
      ) {
        await recordAuthDenied({
          authUser,
          reason: "SALE_CSKH không được khởi tạo số lần tích điểm",
        });
        throw new AppError("AUTH-002");
      }
      const opening = normalizeOpeningLoyalty({
        stamps: payload.opening_loyalty_stamps,
        reason: payload.opening_loyalty_reason,
        authUser,
      });
      const initialCareDueDate = normalizeInitialCareDueDate(payload.initial_care_due_date);

      return customerRepository.withTransaction(async (client) => {
        const tags = await resolveValidatedTags({
          rawTags: rawNormalizedTags,
          client,
        });
        const existing = await customerRepository.findByPhone(phone, client);
        if (existing) {
          throw new AppError("BIZ-018", [{ field: "phone", issue: "DUPLICATE_PHONE" }]);
        }

        const branch = await resolvePrimaryBranchId({
          authUser,
          requestedBranchId: payload.primary_branch_id,
          client,
        });
        const careOwnerUserId = await resolveCareOwnerId({
          authUser,
          requestedOwnerId: payload.care_owner_user_id,
          client,
        });

        let created;
        try {
          created = await customerRepository.createCustomerFull(
            {
              phone,
              fullName,
              defaultAddress,
              primaryBranchId: branch.id,
              careOwnerUserId,
              sourceChannel,
              tags,
              note,
              hasPriorDeliveryHistory: hasPriorDelivery,
              loyaltyStampCount: opening ? opening.stamps : 0,
            },
            client,
          );
        } catch (err) {
          if (isUniquePhoneViolation(err)) {
            throw new AppError("BIZ-018", [{ field: "phone", issue: "DUPLICATE_PHONE" }]);
          }
          throw err;
        }

        await auditLogRepository?.recordAuditLog?.(
          {
            actorUserId: authUser.id,
            branchId: branch.id,
            actionType: AUDIT_ACTIONS.CUSTOMER_CREATED,
            entityType: "customers",
            entityId: created.id,
            afterValue: {
              phone: created.phone,
              full_name: created.full_name,
              primary_branch_id: created.primary_branch_id,
              source_channel: created.source_channel,
              tags: created.tags,
            },
          },
          client,
        );

        let loyaltyLedger = null;
        if (opening) {
          loyaltyLedger = await customerRepository.insertOpeningLoyaltyLedger(
            {
              customerId: created.id,
              branchId: branch.id,
              createdByUserId: authUser.id,
              deltaStamps: opening.stamps,
              note: opening.reason,
            },
            client,
          );
          await auditLogRepository?.recordAuditLog?.(
            {
              actorUserId: authUser.id,
              branchId: branch.id,
              actionType: AUDIT_ACTIONS.LOYALTY_OPENING_BALANCE,
              entityType: "customers",
              entityId: created.id,
              afterValue: { delta_stamps: opening.stamps, note: opening.reason },
            },
            client,
          );
        }

        let initialReminder = null;
        if (initialCareDueDate) {
          if (created.care_status === "PAUSED") {
            throw new AppError("BIZ-017", [{ field: "initial_care_due_date", issue: "PAUSED" }]);
          }
          const existingPending = await customerRepository.findPendingReminderByCustomerId(
            created.id,
            client,
          );
          if (existingPending) {
            throw new AppError("BIZ-017", [
              { field: "initial_care_due_date", issue: "PENDING_EXISTS" },
            ]);
          }
          const today = formatLocalDateYmd(new Date());
          const diffDays = Math.min(
            366,
            Math.max(
              1,
              Math.round(
                (Date.parse(`${initialCareDueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
                  86400000,
              ),
            ),
          );
          initialReminder = await customerRepository.insertInitialCareReminder(
            {
              branchId: branch.id,
              customerId: created.id,
              assignedSaleUserId: careOwnerUserId,
              dueDate: initialCareDueDate,
              reminderDays: diffDays,
            },
            client,
          );
        }

        const full = await customerRepository.findCustomerById(created.id, client);
        return {
          customer: formatCustomerRow(full ?? created),
          loyalty_ledger: loyaltyLedger,
          initial_reminder: initialReminder,
        };
      });
    },

    /** Cập nhật hồ sơ khách (UC-35) — bọc trọn transaction nhiều bảng. */
    async updateCustomer({ authUser, customerId, payload = {} }) {
      const scope = resolveAllowedBranchIds(authUser, [ROLES.ADMIN, ROLES.SALE_CSKH]);
      if (!scope.hasAccess) {
        await recordAuthDenied({ authUser, entityId: customerId, reason: "Không đủ quyền sửa khách" });
        throw new AppError("AUTH-002");
      }

      const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);
      if (!isAdmin) {
        if (
          payload.care_owner_user_id !== undefined ||
          payload.has_prior_delivery_history !== undefined
        ) {
          await recordAuthDenied({
            authUser,
            entityId: customerId,
            reason: "SALE_CSKH không được đổi người phụ trách hoặc cờ freeship",
          });
          throw new AppError("AUTH-002");
        }
      }

      const patch = {};
      if (payload.full_name !== undefined) patch.fullName = normalizeFullName(payload.full_name);
      if (payload.default_address !== undefined) {
        patch.defaultAddress = normalizeDefaultAddress(payload.default_address);
      }
      if (payload.source_channel !== undefined) {
        patch.sourceChannel = normalizeSourceChannel(payload.source_channel);
      }
      const rawNormalizedTags =
        payload.tags !== undefined ? normalizeTags(payload.tags) : undefined;
      if (payload.note !== undefined) patch.note = normalizeNote(payload.note);
      if (payload.has_prior_delivery_history !== undefined) {
        patch.hasPriorDeliveryHistory = Boolean(payload.has_prior_delivery_history);
      }

      return customerRepository.withTransaction(async (client) => {
        const existing = await customerRepository.findByIdForUpdate(customerId, client);
        if (!existing) throw new AppError("APP-002");
        if (existing.is_anonymized) {
          throw new AppError("BIZ-018", [{ field: "id", issue: "ANONYMIZED" }]);
        }

        await assertCustomerAccessWithAudit({
          authUser,
          customer: existing,
          requireOwner: true,
          entityId: existing.id,
        });

        if (rawNormalizedTags !== undefined) {
          patch.tags = await resolveValidatedTags({
            rawTags: rawNormalizedTags,
            existingTags: existing.tags ?? [],
            client,
          });
        }

        if (payload.primary_branch_id !== undefined) {
          if (!isAdmin) {
            await recordAuthDenied({
              authUser,
              entityId: existing.id,
              reason: "SALE_CSKH không được đổi chi nhánh chính của khách",
            });
            throw new AppError("AUTH-002");
          }
          const branch = await resolvePrimaryBranchId({
            authUser,
            requestedBranchId: payload.primary_branch_id,
            client,
          });
          patch.primaryBranchId = branch.id;
        }

        let ownerChanged = false;
        if (
          payload.care_owner_user_id !== undefined &&
          payload.care_owner_user_id !== null &&
          payload.care_owner_user_id !== ""
        ) {
          const nextOwner = await resolveCareOwnerId({
            authUser,
            requestedOwnerId: payload.care_owner_user_id,
            client,
          });
          if (String(nextOwner) !== String(existing.care_owner_user_id)) {
            patch.careOwnerUserId = nextOwner;
            ownerChanged = true;
          }
        }

        const updated = await customerRepository.updateCustomerFull(existing.id, patch, client);
        const full = await customerRepository.findCustomerById(updated?.id ?? existing.id, client);

        if (ownerChanged) {
          await customerRepository.reassignPendingRemindersByCustomerId?.(
            existing.id,
            patch.careOwnerUserId,
            client,
          );
        }

        await auditLogRepository?.recordAuditLog?.(
          {
            actorUserId: authUser.id,
            branchId: full?.primary_branch_id ?? existing.primary_branch_id ?? null,
            actionType: AUDIT_ACTIONS.CUSTOMER_UPDATED,
            entityType: "customers",
            entityId: existing.id,
            beforeValue: {
              full_name: existing.full_name,
              source_channel: existing.source_channel,
              tags: existing.tags,
              note: existing.note,
              care_owner_user_id: existing.care_owner_user_id,
            },
            afterValue: {
              full_name: full?.full_name,
              source_channel: full?.source_channel,
              tags: full?.tags,
              note: full?.note,
              care_owner_user_id: full?.care_owner_user_id,
            },
          },
          client,
        );

        if (ownerChanged) {
          await auditLogRepository?.recordAuditLog?.(
            {
              actorUserId: authUser.id,
              branchId: full?.primary_branch_id ?? existing.primary_branch_id ?? null,
              actionType: AUDIT_ACTIONS.CUSTOMER_OWNER_CHANGED,
              entityType: "customers",
              entityId: existing.id,
              beforeValue: { care_owner_user_id: existing.care_owner_user_id },
              afterValue: { care_owner_user_id: full?.care_owner_user_id },
            },
            client,
          );
        }

        return { customer: formatCustomerRow(full ?? existing) };
      });
    },

    /** Tải tệp CSV mẫu nhập khách hàng (UC-36). */
    async getImportTemplate({ authUser }) {
      const scope = resolveAllowedBranchIds(authUser, [ROLES.ADMIN, ROLES.SALE_CSKH]);
      if (!scope.hasAccess) {
        await recordAuthDenied({ authUser, reason: "Không đủ quyền tải tệp mẫu nhập khách hàng" });
        throw new AppError("AUTH-002");
      }
      return {
        filename: "mau-nhap-khach-hang.csv",
        content: buildImportTemplateCsv(),
      };
    },

    /** Xem trước (PREVIEW) hoặc lưu (COMMIT) danh sách khách nhập từ CSV/Excel (UC-36). */
    async importCustomers({ authUser, payload = {} }) {
      const scope = resolveAllowedBranchIds(authUser, [ROLES.ADMIN, ROLES.SALE_CSKH]);
      if (!scope.hasAccess) {
        await recordAuthDenied({ authUser, reason: "Không đủ quyền nhập danh sách khách hàng" });
        throw new AppError("AUTH-002");
      }
      const rows = payload.rows;
      if (!Array.isArray(rows)) {
        throw new AppError("VAL-001", [{ field: "rows", issue: "REQUIRED" }]);
      }
      if (rows.length === 0 || rows.length > MAX_IMPORT_ROWS) {
        throw new AppError("BIZ-019", [{ field: "rows", issue: "INVALID_ROW_COUNT" }]);
      }
      const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);
      const mode = payload.mode === "COMMIT" ? "COMMIT" : "PREVIEW";
      const duplicateStrategy = payload.duplicate_strategy === "FILL_EMPTY" ? "FILL_EMPTY" : "SKIP";

      async function classifyWithContext(client) {
        const phones = Array.from(
          new Set(rows.map((r) => normalizePhone(r?.phone ?? "")).filter((p) => isValidVnPhone(p))),
        );
        const usernames = Array.from(
          new Set(rows.map((r) => String(r?.care_owner_username ?? "").trim()).filter(Boolean)),
        );
        const allTags =
          tagRepo?.listAll ? await tagRepo.listAll(client) : [];
        const tagsByLowerName = new Map(
          allTags.map((t) => [normalizeTagName(t.name).toLowerCase(), t]),
        );
        const [activeBranches, users, existingCustomers] = client
          ? [
              await customerRepository.listActiveBranches(client),
              await customerRepository.findActiveUsersByUsernames(usernames, client),
              await customerRepository.findCustomersByPhones(phones, client),
            ]
          : await Promise.all([
              customerRepository.listActiveBranches(null),
              customerRepository.findActiveUsersByUsernames(usernames, null),
              customerRepository.findCustomersByPhones(phones, null),
            ]);
        return validateAndClassifyImportRows({
          rows,
          authUser,
          isAdmin,
          scope,
          duplicateStrategy,
          existingByPhone: new Map(existingCustomers.filter((c) => c.phone).map((c) => [c.phone, c])),
          activeBranches,
          usersByUsername: new Map(users.map((u) => [String(u.username).toLowerCase(), u])),
          defaultBranchId: activeBranches[0]?.id ?? null,
          tagsByLowerName: tagRepo?.listAll ? tagsByLowerName : null,
        });
      }

      async function assertNotForbidden(classified) {
        if (!classified.forbiddenViolation) return;
        await recordAuthDenied({
          authUser,
          reason: `SALE_CSKH không được gửi trường ${classified.forbiddenViolation} khi nhập khách`,
        });
        throw new AppError("AUTH-002", [
          { field: classified.forbiddenViolation, issue: "ADMIN_ONLY" },
        ]);
      }

      if (mode === "PREVIEW") {
        const classified = await classifyWithContext(null);
        await assertNotForbidden(classified);
        return { mode: "PREVIEW", summary: classified.summary, results: classified.results };
      }

      return customerRepository.withTransaction(async (client) => {
        const classified = await classifyWithContext(client);
        await assertNotForbidden(classified);
        const { summary, results, toCreate, toUpdate } = classified;
        if (toCreate.length + toUpdate.length === 0) {
          throw new AppError("BIZ-019", [{ field: "rows", issue: "NO_VALID_ROWS" }]);
        }
        const inserted = await customerRepository.bulkInsertCustomers(toCreate, client).catch((err) => {
          if (isUniquePhoneViolation(err)) {
            throw new AppError("BIZ-018", [{ field: "phone", issue: "DUPLICATE_PHONE" }]);
          }
          throw err;
        });
        if (toUpdate.length > 0) {
          await customerRepository.bulkFillEmptyCustomers(toUpdate, client);
        }
        const byPhone = new Map(inserted.map((c) => [c.phone, c]));
        const ledgers = await customerRepository.bulkInsertOpeningLoyaltyLedgers(
          toCreate
            .filter((r) => r.openingStamps > 0 && byPhone.has(r.phone))
            .map((r) => ({
              customerId: byPhone.get(r.phone).id,
              branchId: byPhone.get(r.phone).primary_branch_id ?? r.primaryBranchId,
              createdByUserId: authUser.id,
              deltaStamps: r.openingStamps,
              note: r.openingReason,
            })),
          client,
        );
        await auditLogRepository?.recordAuditLog?.(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.CUSTOMER_IMPORTED,
            entityType: "customers",
            entityId: null,
            afterValue: {
              summary,
              duplicate_strategy: duplicateStrategy,
              opening_loyalty_count: ledgers.length,
            },
            reason: `Nhập danh sách khách hàng (${duplicateStrategy})`,
          },
          client,
        );
        return { mode: "COMMIT", summary, results };
      });
    },

    /** Ẩn danh khách Cách A (NĐ 13/2023) — chỉ ADMIN (UC-36). */
    async anonymizeCustomer({ authUser, customerId, payload = {} }) {
      const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);
      if (!isAdmin) {
        await recordAuthDenied({
          authUser,
          entityId: customerId ?? null,
          reason: "Chỉ ADMIN được ẩn danh khách hàng",
        });
        throw new AppError("AUTH-002");
      }
      const rawReason = typeof payload?.reason === "string" ? payload.reason.trim() : "";
      if (!rawReason) throw new AppError("BIZ-010", [{ field: "reason", issue: "REQUIRED" }]);
      if (rawReason.length > MAX_IMPORT_REASON_LENGTH) {
        throw new AppError("VAL-001", [{ field: "reason", issue: "TOO_LONG" }]);
      }
      return customerRepository.withTransaction(async (client) => {
        const existing = await customerRepository.findByIdForUpdate(customerId, client);
        if (!existing) throw new AppError("APP-002");
        if (existing.is_anonymized) {
          throw new AppError("BIZ-018", [{ field: "id", issue: "ANONYMIZED" }]);
        }
        const updated = await customerRepository.anonymizeCustomerById(
          existing.id,
          { reason: rawReason },
          client,
        );
        if (!updated) throw new AppError("BIZ-018", [{ field: "id", issue: "ANONYMIZED" }]);
        const cancelledRemindersCount =
          await customerRepository.cancelPendingRemindersByCustomerId(existing.id, client);
        await auditLogRepository?.recordAuditLog?.(
          {
            actorUserId: authUser.id,
            branchId: existing.primary_branch_id ?? null,
            actionType: AUDIT_ACTIONS.CUSTOMER_ANONYMIZED,
            entityType: "customers",
            entityId: existing.id,
            beforeValue: { full_name: existing.full_name, phone: existing.phone },
            afterValue: {
              full_name: "Khách đã ẩn danh",
              is_anonymized: true,
              cancelled_reminders_count: cancelledRemindersCount,
            },
            reason: rawReason,
          },
          client,
        );
        return {
          customer: {
            id: updated.id,
            full_name: updated.full_name,
            is_anonymized: Boolean(updated.is_anonymized),
            anonymized_at: updated.anonymized_at,
          },
          cancelled_reminders_count: cancelledRemindersCount,
        };
      });
    },
  };
}

export default createCustomerService;
