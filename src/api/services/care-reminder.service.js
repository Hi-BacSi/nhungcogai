/**
 * services/care-reminder.service.js — Nghiệp vụ nhắc gọi khách hàng mua lại (UC-25, v1.2).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Đồng bộ lịch nhắc chạy trong cùng transaction với bước hoàn tất đơn (`payment.service`,
 *    `order.service`) nên nếu một bước lỗi sẽ rollback toàn bộ.
 *  - Quy đổi `completedAt` sang ngày `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh` trước khi cộng ngày nhắc.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import {
  addDaysToYmd,
  formatLocalDateYmd,
  isValidCalendarYmd,
} from "../lib/date-vn.js";
import { pickFields } from "../lib/query-helpers.js";
import { hasAnyRole, resolveAllowedBranchIds } from "../lib/scope.js";

const CARE_READ_ROLES = [ROLES.ADMIN, ROLES.SALE_CSKH];
const MAX_LIST_SPAN_DAYS = 366;
const DEFAULT_FROM_OFFSET_DAYS = 30;
const REMINDER_STATUSES = new Set(["PENDING", "COMPLETED", "SUPERSEDED", "CANCELLED"]);
const PENDING_ONLY_DUE_SCOPES = new Set(["today", "overdue", "upcoming"]);

function assertDueScopeStatusCompatible(dueScope, statuses) {
  if (
    dueScope &&
    PENDING_ONLY_DUE_SCOPES.has(dueScope) &&
    statuses.length > 0 &&
    !statuses.includes("PENDING")
  ) {
    throw new AppError("VAL-001", [{ field: "status", issue: "CONFLICT_WITH_DUE_SCOPE" }]);
  }
}

export const CARE_REMINDER_ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "customer_id",
  "customer_name",
  "customer_phone",
  "source_order_id",
  "order_code",
  "assigned_sale_user_id",
  "assigned_sale_name",
  "paid_box_quantity",
  "reminder_days",
  "due_date",
  "status",
  "is_overdue",
  "superseded_by_reminder_id",
  "closed_at",
  "created_at",
  "updated_at",
]);

/**
 * Tính số ngày chờ trước khi nhắc gọi lại theo 5 mốc số hộp khách mua trả tiền.
 *  < 5  → 3 ngày
 *  = 5  → 4 ngày
 * 6–10 → 5 ngày
 * 11–19 → 6 ngày
 * >= 20 → 7 ngày
 */
export function calculateReminderDays(paidBoxQuantity) {
  const qty = Number(paidBoxQuantity);
  if (!Number.isFinite(qty) || qty < 5) return 3;
  if (qty === 5) return 4;
  if (qty <= 10) return 5;
  if (qty <= 19) return 6;
  return 7;
}

/**
 * Khoảng ngày mặc định cho danh sách nhắc: hôm nay − 30 ngày → hôm nay.
 * `from > to` hoặc vượt 366 ngày → `422 VAL-005`.
 */
export function normalizeCareReminderDateRange(rawFrom, rawTo, now = new Date()) {
  const today = formatLocalDateYmd(now);
  const from = rawFrom || addDaysToYmd(today, -DEFAULT_FROM_OFFSET_DAYS);
  const to = rawTo || today;

  if (!isValidCalendarYmd(from) || !isValidCalendarYmd(to)) {
    throw new AppError("VAL-005", [{ field: "from", issue: "INVALID_RANGE" }]);
  }
  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (fromMs > toMs) {
    throw new AppError("VAL-005", [{ field: "from", issue: "INVALID_RANGE" }]);
  }
  if (Math.round((toMs - fromMs) / 86400000) > MAX_LIST_SPAN_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "RANGE_TOO_LONG" }]);
  }
  return { from, to };
}

function enrichRow(row, todayYmd) {
  const dueDate = typeof row.due_date === "string" ? row.due_date : formatLocalDateYmd(new Date(row.due_date));
  return {
    ...row,
    due_date: dueDate,
    is_overdue: row.status === "PENDING" && dueDate < todayYmd,
  };
}

/**
 * Tạo service nhắc gọi khách hàng mua lại.
 * @param {{ careReminderRepository: object, auditLogRepository?: object | null }} deps
 */
export function createCareReminderService({
  careReminderRepository,
  auditLogRepository = null,
}) {
  async function recordAuthDenied({ authUser, branchId = null, entityId = null, reason }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog({
        actorUserId: authUser?.id ?? null,
        branchId,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType: "care_reminders",
        entityId,
        reason,
      });
    } catch {
      // không để lỗi ghi audit phụ làm mất 403 AUTH-002
    }
  }

  /**
   * Đồng bộ lịch nhắc mua lại khi một đơn lẻ hoàn tất (chạy trong transaction của đơn).
   * - Khách vãng lai (`customer_id = null`): bỏ qua.
   * - Khách đang có gói tháng hoạt động hoặc `Tạm dừng nhắc`: bỏ qua (E2).
   * - Có nhắc PENDING cũ: chuyển `SUPERSEDED` và nối sang nhắc mới (E1).
   */
  async function syncReminderForCompletedOrder({ order, completedAt, client }) {
    if (!order?.customer_id || !order?.id) return null;

    const customer = await careReminderRepository.lockCustomerCareState(
      order.customer_id,
      client,
    );
    if (!customer) return null;
    if (customer.care_status === "PAUSED" || customer.has_active_monthly_plan === true) {
      return null;
    }

    const existing =
      (await careReminderRepository.findActiveReminderBySourceOrderId?.(order.id, client)) ?? null;
    if (existing) return existing;

    const paidBoxQuantity = await careReminderRepository.sumOrderPaidQuantity(order.id, client);
    if (!Number.isFinite(paidBoxQuantity) || paidBoxQuantity <= 0) return null;

    const reminderDays = calculateReminderDays(paidBoxQuantity);
    const parsedDate = completedAt ? new Date(completedAt) : new Date();
    const baseDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const dueDate = addDaysToYmd(formatLocalDateYmd(baseDate), reminderDays);

    const supersededIds = await careReminderRepository.closePendingRemindersForCustomer(
      customer.id,
      client,
    );
    const inserted = await careReminderRepository.insertCareReminder(
      {
        branchId: order.branch_id,
        customerId: customer.id,
        sourceOrderId: order.id,
        assignedSaleUserId: customer.care_owner_user_id,
        paidBoxQuantity,
        reminderDays,
        dueDate,
      },
      client,
    );
    if (inserted && Array.isArray(supersededIds) && supersededIds.length > 0) {
      await careReminderRepository.linkSupersededReminders(supersededIds, inserted.id, client);
    }
    return inserted;
  }

  function resolveListScope({ authUser, branchId, assignedSaleUserId }) {
    const scope = resolveAllowedBranchIds(authUser, CARE_READ_ROLES);
    if (!scope.hasAccess) {
      throw new AppError("AUTH-002");
    }
    if (hasAnyRole(authUser, [ROLES.ADMIN])) {
      return { isGlobal: true, branchIds: null, assignedSaleUserId };
    }
    if (assignedSaleUserId != null && String(assignedSaleUserId) !== String(authUser.id)) {
      throw new AppError("AUTH-002");
    }
    if (branchId != null && !scope.isGlobal && !scope.branchIds.includes(String(branchId))) {
      throw new AppError("AUTH-002");
    }
    return {
      isGlobal: scope.isGlobal,
      branchIds: scope.isGlobal ? null : scope.branchIds,
      assignedSaleUserId: authUser.id,
    };
  }

  async function listCareReminders({ authUser, query = {} }) {
    let resolvedScope;
    try {
      resolvedScope = resolveListScope({
        authUser,
        branchId: query.branchId ?? null,
        assignedSaleUserId: query.assignedSaleUserId ?? null,
      });
    } catch (err) {
      if (err instanceof AppError && err.code === "AUTH-002") {
        await recordAuthDenied({
          authUser,
          branchId: query.branchId ?? null,
          reason: "Truy cập danh sách nhắc mua lại ngoài phạm vi",
        });
      }
      throw err;
    }

    const now = new Date();
    const todayYmd = formatLocalDateYmd(now);
    const rawFrom = query.from ?? null;
    const rawTo =
      query.to ??
      (query.dueScope === "all" ? addDaysToYmd(todayYmd, DEFAULT_FROM_OFFSET_DAYS) : null);
    const dateRange = normalizeCareReminderDateRange(rawFrom, rawTo, now);

    const rawStatuses = Array.isArray(query.statuses)
      ? query.statuses
      : typeof query.status === "string" && query.status.trim()
        ? query.status
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    for (const st of rawStatuses) {
      if (!REMINDER_STATUSES.has(st)) {
        throw new AppError("VAL-001", [{ field: "status", issue: "INVALID_ENUM" }]);
      }
    }
    assertDueScopeStatusCompatible(query.dueScope ?? null, rawStatuses);
    const effectiveStatuses = rawStatuses.length > 0 ? rawStatuses : ["PENDING"];

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const { items, total } = await careReminderRepository.listCareReminders({
      filters: {
        isGlobal: resolvedScope.isGlobal,
        branchIds: resolvedScope.branchIds,
        branchId: query.branchId ?? null,
        assignedSaleUserId: resolvedScope.assignedSaleUserId,
        statuses: effectiveStatuses,
        dueScope: query.dueScope ?? null,
        todayYmd,
        fromYmd: dateRange.from,
        toYmd: dateRange.to,
        q: query.q || null,
      },
      pagination: { page, limit },
      sort: { sortBy: query.sortBy || "due_date", sortDir: query.sortDir || "ASC" },
    });

    const enriched = items.map((row) => enrichRow(row, todayYmd));
    const data = pickFields(enriched, query.fields ?? null, CARE_REMINDER_ALLOWED_FIELDS);
    const totalPages = total > 0 ? Math.ceil(total / limit) : 0;

    return {
      data,
      meta: { page, limit, total, total_pages: totalPages },
    };
  }

  function canAccessReminder(authUser, reminder) {
    if (hasAnyRole(authUser, [ROLES.ADMIN])) return true;
    if (!hasAnyRole(authUser, [ROLES.SALE_CSKH])) return false;
    if (String(reminder.assigned_sale_user_id) !== String(authUser.id)) return false;
    const scope = resolveAllowedBranchIds(authUser, [ROLES.SALE_CSKH]);
    if (!scope.hasAccess) return false;
    return scope.isGlobal || scope.branchIds.includes(String(reminder.branch_id));
  }

  async function getCareReminderDetail({ authUser, reminderId }) {
    const reminder = await careReminderRepository.findCareReminderById(reminderId);
    if (!reminder) throw new AppError("APP-002");

    if (!canAccessReminder(authUser, reminder)) {
      await recordAuthDenied({
        authUser,
        branchId: reminder.branch_id,
        entityId: reminder.id,
        reason: "Không phụ trách khách hàng của nhắc mua lại này",
      });
      throw new AppError("AUTH-002");
    }

    const recentOrders = await careReminderRepository.findRecentCompletedOrdersByCustomer(
      reminder.customer_id,
      5,
    );
    const todayYmd = formatLocalDateYmd(new Date());
    return {
      ...enrichRow(reminder, todayYmd),
      recent_orders: recentOrders,
    };
  }

  return {
    syncReminderForCompletedOrder,
    listCareReminders,
    getCareReminderDetail,
  };
}

export default createCareReminderService;
