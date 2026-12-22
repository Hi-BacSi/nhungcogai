/**
 * services/care-reminder.service.js — Nghiệp vụ nhắc gọi khách hàng mua lại & cập nhật kết quả chăm sóc (UC-25, UC-26, v1.2).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Đồng bộ lịch nhắc chạy trong cùng transaction với bước hoàn tất đơn (`payment.service`,
 *    `order.service`) nên nếu một bước lỗi sẽ rollback toàn bộ.
 *  - Mọi thao tác ghi nhiều bảng của UC-26 bọc trọn trong `withTransaction`.
 *  - Quy đổi ngày theo `Asia/Ho_Chi_Minh` trước khi tính mốc nhắc / hạn gọi lại.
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

export const CARE_READ_ROLES = Object.freeze([ROLES.ADMIN, ROLES.SALE_CSKH]);
export const CARE_REMINDER_STATUSES = Object.freeze(
  new Set(["PENDING", "COMPLETED", "SUPERSEDED", "CANCELLED"]),
);
export const CARE_OUTCOME_CODES = Object.freeze([
  "REORDERED",
  "STILL_HAS_STOCK",
  "TASTE_MISMATCH",
  "UNREACHABLE",
]);
export const CARE_LOG_OUTCOME_CODES = Object.freeze(
  new Set([...CARE_OUTCOME_CODES, "NOTE_ADDED", "CARE_RESUMED"]),
);

const MAX_LIST_SPAN_DAYS = 366;
const DEFAULT_FROM_OFFSET_DAYS = 30;
const MAX_NOTE_LENGTH = 500;
const MAX_TASTE_REASON_LENGTH = 200;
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
  "parent_reminder_id",
  "closed_at",
  "created_at",
  "updated_at",
]);

function diffDaysYmd(fromYmd, toYmd) {
  const fromMs = Date.parse(`${fromYmd}T00:00:00Z`);
  const toMs = Date.parse(`${toYmd}T00:00:00Z`);
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Tính số ngày chờ trước khi nhắc gọi lại theo 5 mốc số hộp khách mua trả tiền.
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
  if (diffDaysYmd(from, to) > MAX_LIST_SPAN_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "RANGE_TOO_LONG" }]);
  }
  return { from, to };
}

function normalizeOptionalFollowUpDate(rawDate, todayYmd) {
  if (rawDate === undefined || rawDate === null) return null;
  if (typeof rawDate !== "string") {
    throw new AppError("VAL-001", [{ field: "next_follow_up_date", issue: "INVALID_TYPE" }]);
  }
  const trimmed = rawDate.trim();
  if (trimmed === "") return "";
  if (!isValidCalendarYmd(trimmed)) {
    throw new AppError("VAL-001", [{ field: "next_follow_up_date", issue: "INVALID_DATE" }]);
  }
  if (trimmed <= todayYmd) {
    throw new AppError("VAL-004", [
      { field: "next_follow_up_date", issue: "MUST_BE_FUTURE" },
    ]);
  }
  if (diffDaysYmd(todayYmd, trimmed) > MAX_LIST_SPAN_DAYS) {
    throw new AppError("VAL-004", [
      { field: "next_follow_up_date", issue: "RANGE_TOO_LONG" },
    ]);
  }
  return trimmed;
}

function validateRecordOutcomePayload(payload, todayYmd) {
  const outcomeCode = typeof payload?.outcome_code === "string" ? payload.outcome_code.trim() : "";
  if (!CARE_OUTCOME_CODES.includes(outcomeCode)) {
    throw new AppError("VAL-001", [{ field: "outcome_code", issue: "REQUIRED" }]);
  }
  const noteRaw = payload?.note;
  if (noteRaw !== undefined && noteRaw !== null && typeof noteRaw !== "string") {
    throw new AppError("VAL-001", [{ field: "note", issue: "INVALID_TYPE" }]);
  }
  const note = typeof noteRaw === "string" ? noteRaw.trim() : "";
  if (note.length > MAX_NOTE_LENGTH) {
    throw new AppError("VAL-001", [{ field: "note", issue: "TOO_LONG" }]);
  }
  return validateOutcomeSpecifics(payload, outcomeCode, note, todayYmd);
}

function validateOutcomeSpecifics(payload, outcomeCode, note, todayYmd) {
  let nextFollowUpDate = null;
  let tasteReason = null;

  if (outcomeCode === "STILL_HAS_STOCK") {
    const parsed = normalizeOptionalFollowUpDate(payload?.next_follow_up_date, todayYmd);
    if (!parsed) {
      throw new AppError("VAL-001", [{ field: "next_follow_up_date", issue: "REQUIRED" }]);
    }
    nextFollowUpDate = parsed;
  } else if (outcomeCode === "UNREACHABLE") {
    const parsed = normalizeOptionalFollowUpDate(payload?.next_follow_up_date, todayYmd);
    nextFollowUpDate = parsed || addDaysToYmd(todayYmd, 1);
  } else if (outcomeCode === "TASTE_MISMATCH") {
    tasteReason = extractTasteReason(payload?.taste_reason);
  }

  return {
    outcomeCode,
    note: note || null,
    nextFollowUpDate,
    tasteReason,
  };
}

function extractTasteReason(rawReason) {
  if (rawReason !== undefined && rawReason !== null && typeof rawReason !== "string") {
    throw new AppError("VAL-001", [{ field: "taste_reason", issue: "INVALID_TYPE" }]);
  }
  const trimmed = typeof rawReason === "string" ? rawReason.trim() : "";
  if (!trimmed) {
    throw new AppError("BIZ-010", [{ field: "taste_reason", issue: "REQUIRED" }]);
  }
  if (trimmed.length > MAX_TASTE_REASON_LENGTH) {
    throw new AppError("VAL-001", [{ field: "taste_reason", issue: "TOO_LONG" }]);
  }
  return trimmed;
}

function enrichRow(row, todayYmd) {
  const dueDate =
    typeof row.due_date === "string" ? row.due_date : formatLocalDateYmd(new Date(row.due_date));
  return {
    ...row,
    due_date: dueDate,
    is_overdue: row.status === "PENDING" && dueDate < todayYmd,
  };
}

function canAccessCustomer(authUser, customer, reminderBranchId = null) {
  if (hasAnyRole(authUser, [ROLES.ADMIN])) return true;
  if (!hasAnyRole(authUser, [ROLES.SALE_CSKH])) return false;
  if (String(customer.care_owner_user_id ?? "") !== String(authUser.id)) return false;
  const scope = resolveAllowedBranchIds(authUser, [ROLES.SALE_CSKH]);
  if (!scope.hasAccess) return false;
  if (scope.isGlobal) return true;
  if (reminderBranchId != null) {
    return scope.branchIds.includes(String(reminderBranchId));
  }
  if (customer.latest_branch_id != null) {
    return scope.branchIds.includes(String(customer.latest_branch_id));
  }
  if (Array.isArray(customer.branch_ids) && customer.branch_ids.length > 0) {
    return customer.branch_ids.some((id) => scope.branchIds.includes(String(id)));
  }
  return true;
}

function serializeCustomerProfile(customer) {
  return {
    id: customer.id,
    full_name: customer.full_name,
    phone: customer.phone,
    default_address: customer.default_address ?? null,
    loyalty_stamp_count: customer.loyalty_stamp_count ?? 0,
    care_owner_user_id: customer.care_owner_user_id,
    care_owner_name: customer.care_owner_name ?? null,
    care_status: customer.care_status ?? "ACTIVE",
    care_pause_reason: customer.care_pause_reason ?? null,
    care_paused_at: customer.care_paused_at ?? null,
    has_active_monthly_plan: customer.has_active_monthly_plan === true,
  };
}

function resolveCustomerBranchId(customer, reminder = null) {
  return reminder?.branch_id ?? customer?.latest_branch_id ?? customer?.branch_ids?.[0] ?? null;
}

/**
 * Tạo service nhắc gọi khách hàng mua lại & kết quả chăm sóc.
 * @param {{ careReminderRepository: object, auditLogRepository?: object | null }} deps
 */
export function createCareReminderService({
  careReminderRepository,
  auditLogRepository = null,
}) {
  async function recordAuthDenied({
    authUser,
    branchId = null,
    entityType = "care_reminders",
    entityId = null,
    reason,
  }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog({
        actorUserId: authUser?.id ?? null,
        branchId,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType,
        entityId,
        reason,
      });
    } catch {
      // không để lỗi ghi audit phụ làm mất 403 AUTH-002
    }
  }

  async function syncReminderForCompletedOrder({
    order,
    completedAt,
    skipIfOverdue = false,
    client,
  }) {
    if (!order?.customer_id || !order?.id) return null;

    const customer = await careReminderRepository.lockCustomerCareState(
      order.customer_id,
      client,
    );
    if (!customer) return null;
    if (customer.care_status !== "ACTIVE" || customer.has_active_monthly_plan === true) {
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
    if (skipIfOverdue && dueDate < formatLocalDateYmd(new Date())) {
      return null;
    }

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
      if (!CARE_REMINDER_STATUSES.has(st)) {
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

    const todayYmd = formatLocalDateYmd(new Date());
    const [recentOrders, logsRes] = await Promise.all([
      careReminderRepository.findRecentCompletedOrdersByCustomer(reminder.customer_id, 5),
      careReminderRepository.listCustomerCareLogs
        ? careReminderRepository.listCustomerCareLogs({
            customerId: reminder.customer_id,
            page: 1,
            limit: 10,
          })
        : Promise.resolve({ items: [], total: 0 }),
    ]);
    return {
      ...enrichRow(reminder, todayYmd),
      customer_care_status: reminder.customer_care_status ?? "ACTIVE",
      customer_care_pause_reason: reminder.customer_care_pause_reason ?? null,
      customer_care_paused_at: reminder.customer_care_paused_at ?? null,
      care_logs: logsRes?.items ?? [],
      recent_orders: recentOrders,
    };
  }

  async function applyOutcomeBranch({
    locked,
    outcomeCode,
    tasteReason,
    nextFollowUpDate,
    todayYmd,
    authUser,
    client,
  }) {
    let followUpReminder = null;
    let customerCareStatus = locked.customer_care_status ?? "ACTIVE";

    if (outcomeCode === "STILL_HAS_STOCK" || outcomeCode === "UNREACHABLE") {
      const reminderDays = Math.max(1, diffDaysYmd(todayYmd, nextFollowUpDate));
      followUpReminder = await careReminderRepository.insertFollowUpReminder(
        {
          branchId: locked.branch_id,
          customerId: locked.customer_id,
          sourceOrderId: locked.source_order_id,
          assignedSaleUserId: locked.assigned_sale_user_id,
          paidBoxQuantity: locked.paid_box_quantity,
          reminderDays,
          dueDate: nextFollowUpDate,
          parentReminderId: locked.id,
        },
        client,
      );
      if (!followUpReminder) throw new AppError("BIZ-017");
    } else if (outcomeCode === "TASTE_MISMATCH") {
      await careReminderRepository.pauseCustomerCare(locked.customer_id, tasteReason, client);
      customerCareStatus = "PAUSED";
      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: locked.branch_id,
          actionType: AUDIT_ACTIONS.CUSTOMER_CARE_PAUSED,
          entityType: "customers",
          entityId: locked.customer_id,
          afterValue: { care_status: "PAUSED", care_pause_reason: tasteReason },
          reason: tasteReason,
        },
        client,
      );
    }
    return { followUpReminder, customerCareStatus };
  }

  async function recordCareOutcome({ authUser, reminderId, payload = {}, now = new Date() }) {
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

    const todayYmd = formatLocalDateYmd(now);
    const validated = validateRecordOutcomePayload(payload, todayYmd);

    return careReminderRepository.withTransaction(async (client) => {
      const locked = await careReminderRepository.lockCareReminderById(reminder.id, client);
      if (!locked) throw new AppError("APP-002");
      if (locked.status !== "PENDING") {
        throw new AppError("BIZ-017");
      }
      // E4: khóa thêm dòng khách để trạng thái PAUSED được đọc đồng bộ với
      // `syncReminderForCompletedOrder` & `resumeCustomerCare` (cùng khóa `customers`).
      const customerState = careReminderRepository.lockCustomerCareState
        ? await careReminderRepository.lockCustomerCareState(locked.customer_id, client)
        : null;
      const liveCareStatus =
        customerState?.care_status ?? locked.customer_care_status ?? "ACTIVE";
      if (liveCareStatus === "PAUSED") {
        throw new AppError("BIZ-017");
      }
      const completed = await careReminderRepository.completeCareReminder(locked.id, client);
      if (!completed) throw new AppError("BIZ-017");

      const { followUpReminder, customerCareStatus } = await applyOutcomeBranch({
        locked,
        outcomeCode: validated.outcomeCode,
        tasteReason: validated.tasteReason,
        nextFollowUpDate: validated.nextFollowUpDate,
        todayYmd,
        authUser,
        client,
      });

      const careLog = await careReminderRepository.insertCustomerCareLog(
        {
          branchId: locked.branch_id,
          customerId: locked.customer_id,
          careReminderId: locked.id,
          actorUserId: authUser.id,
          outcomeCode: validated.outcomeCode,
          tasteReason: validated.tasteReason,
          nextFollowUpDate: validated.nextFollowUpDate,
          followUpReminderId: followUpReminder?.id ?? null,
          note: validated.note,
        },
        client,
      );
      if (!careLog) throw new AppError("BIZ-017");

      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: locked.branch_id,
          actionType: AUDIT_ACTIONS.CARE_OUTCOME_RECORDED,
          entityType: "care_reminders",
          entityId: locked.id,
          afterValue: {
            outcome_code: validated.outcomeCode,
            follow_up_reminder_id: followUpReminder?.id ?? null,
            care_log_id: careLog.id,
          },
          reason: validated.note,
        },
        client,
      );

      const closedAt = completed.closed_at ?? new Date().toISOString();
      return {
        reminder: enrichRow(
          { ...reminder, ...locked, status: "COMPLETED", closed_at: closedAt },
          todayYmd,
        ),
        care_log: careLog,
        follow_up_reminder: followUpReminder
          ? enrichRow(
              {
                ...followUpReminder,
                customer_name: locked.customer_name,
                customer_phone: locked.customer_phone,
              },
              todayYmd,
            )
          : null,
        customer_care_status: customerCareStatus,
        create_order_prefill:
          validated.outcomeCode === "REORDERED"
            ? {
                customer_id: locked.customer_id,
                customer_phone: locked.customer_phone,
                customer_name: locked.customer_name,
                default_address: locked.default_address ?? null,
              }
            : null,
      };
    });
  }

  async function assertCustomerAccess({ authUser, customerId, reminderBranchId = null }) {
    const customer = await careReminderRepository.findCustomerCareProfile(customerId);
    if (!customer) throw new AppError("APP-002");
    if (!canAccessCustomer(authUser, customer, reminderBranchId)) {
      await recordAuthDenied({
        authUser,
        branchId: resolveCustomerBranchId(customer, reminderBranchId != null ? { branch_id: reminderBranchId } : null),
        entityType: "customers",
        entityId: customer.id,
        reason: "Không phụ trách khách hàng hoặc ngoài phạm vi chi nhánh",
      });
      throw new AppError("AUTH-002");
    }
    return customer;
  }

  async function getCustomerCareHistory({ authUser, customerId, query = {} }) {
    const customer = await assertCustomerAccess({ authUser, customerId });
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const [logsRes, activeReminder] = await Promise.all([
      careReminderRepository.listCustomerCareLogs({ customerId: customer.id, page, limit }),
      careReminderRepository.findPendingReminderByCustomerId
        ? careReminderRepository.findPendingReminderByCustomerId(customer.id)
        : Promise.resolve(null),
    ]);
    const total = logsRes.total ?? 0;
    return {
      customer: serializeCustomerProfile(customer),
      active_reminder: activeReminder
        ? enrichRow(activeReminder, formatLocalDateYmd(new Date()))
        : null,
      data: logsRes.items ?? [],
      meta: { page, limit, total, total_pages: total > 0 ? Math.ceil(total / limit) : 0 },
    };
  }

  async function addCustomerCareNote({ authUser, customerId, payload = {} }) {
    const customer = await assertCustomerAccess({ authUser, customerId });
    const note = typeof payload.note === "string" ? payload.note.trim() : "";
    if (note.length === 0 || note.length > MAX_NOTE_LENGTH) {
      throw new AppError("VAL-001", [
        { field: "note", issue: note.length > MAX_NOTE_LENGTH ? "TOO_LONG" : "REQUIRED" },
      ]);
    }

    let reminder = null;
    if (payload.care_reminder_id != null) {
      reminder = await careReminderRepository.findCareReminderById(payload.care_reminder_id);
      if (!reminder || String(reminder.customer_id) !== String(customer.id)) {
        throw new AppError("APP-002");
      }
      if (!canAccessReminder(authUser, reminder)) {
        await recordAuthDenied({
          authUser,
          branchId: reminder.branch_id,
          entityId: reminder.id,
          reason: "Không phụ trách nhắc việc chăm sóc này",
        });
        throw new AppError("AUTH-002");
      }
    }

    const branchId = resolveCustomerBranchId(customer, reminder);
    return careReminderRepository.withTransaction(async (client) => {
      const careLog = await careReminderRepository.insertCustomerCareLog(
        {
          branchId,
          customerId: customer.id,
          careReminderId: reminder?.id ?? null,
          actorUserId: authUser.id,
          outcomeCode: "NOTE_ADDED",
          note,
        },
        client,
      );
      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId,
          actionType: AUDIT_ACTIONS.CARE_OUTCOME_RECORDED,
          entityType: "customers",
          entityId: customer.id,
          afterValue: { outcome_code: "NOTE_ADDED", care_reminder_id: reminder?.id ?? null },
          reason: note,
        },
        client,
      );
      return { care_log: careLog };
    });
  }

  async function resumeCustomerCare({ authUser, customerId, payload = {} }) {
    const customer = await assertCustomerAccess({ authUser, customerId });
    const rawNote = payload?.note;
    if (rawNote !== undefined && rawNote !== null && typeof rawNote !== "string") {
      throw new AppError("VAL-001", [{ field: "note", issue: "INVALID_TYPE" }]);
    }
    const note = typeof rawNote === "string" ? rawNote.trim() : "";
    if (note.length > MAX_NOTE_LENGTH) {
      throw new AppError("VAL-001", [{ field: "note", issue: "TOO_LONG" }]);
    }

    const branchId = resolveCustomerBranchId(customer);
    return careReminderRepository.withTransaction(async (client) => {
      const locked = await careReminderRepository.lockCustomerCareState(customer.id, client);
      if (!locked) throw new AppError("APP-002");
      if (locked.care_status !== "PAUSED") throw new AppError("BIZ-017");

      const updated = await careReminderRepository.resumeCustomerCare(customer.id, client);
      const careLog = await careReminderRepository.insertCustomerCareLog(
        {
          branchId,
          customerId: customer.id,
          careReminderId: null,
          actorUserId: authUser.id,
          outcomeCode: "CARE_RESUMED",
          note: note || null,
        },
        client,
      );
      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId,
          actionType: AUDIT_ACTIONS.CUSTOMER_CARE_RESUMED,
          entityType: "customers",
          entityId: customer.id,
          beforeValue: {
            care_status: "PAUSED",
            care_pause_reason: locked.care_pause_reason ?? null,
          },
          afterValue: { care_status: "ACTIVE" },
          reason: note || null,
        },
        client,
      );
      return {
        customer: {
          id: customer.id,
          full_name: customer.full_name,
          phone: customer.phone,
          care_status: updated?.care_status ?? "ACTIVE",
          care_pause_reason: updated?.care_pause_reason ?? null,
          care_paused_at: updated?.care_paused_at ?? null,
        },
        care_log: careLog,
      };
    });
  }

  return {
    syncReminderForCompletedOrder,
    listCareReminders,
    getCareReminderDetail,
    recordCareOutcome,
    getCustomerCareHistory,
    addCustomerCareNote,
    resumeCustomerCare,
  };
}

export default createCareReminderService;
