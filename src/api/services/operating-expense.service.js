/**
 * services/operating-expense.service.js — Nghiệp vụ chi phí vận hành chi nhánh (UC-29, v1.1).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Validate hình thức (`VAL-001`, `VAL-003`, `VAL-004`, `BIZ-010`) TRƯỚC khi mở transaction.
 *  - Kiểm số dư quỹ `E3` theo đúng kênh `payment_channel` nếu `funding_source = 'BRANCH_FUND'`.
 *  - Duyệt phiếu chi bọc trọn trong 1 transaction: khóa dòng phiếu `FOR UPDATE`, khóa chi nhánh
 *    kiểm lại số dư, cập nhật `APPROVED`, trừ quỹ `OPERATING_EXPENSE` + ghi `audit_logs`.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { pickFields } from "../lib/query-helpers.js";
import { assertBranchAccess, hasAnyRole } from "../lib/scope.js";
import { formatLocalDateYmd } from "./batch.service.js";
import {
  deleteOperatingExpenseFlow,
  updateOperatingExpenseFlow,
} from "./operating-expense-mutation.helper.js";

const EXPENSE_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const EXPENSE_CREATE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
const EXPENSE_REVIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT];

const EXPENSE_CATEGORIES = new Set([
  "DELIVERY_FUEL",
  "FRIDGE_ELECTRICITY",
  "PACKAGING_SUPPLIES",
  "OTHER_OPERATING",
]);
const FUNDING_SOURCES = new Set(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"]);
const PAYMENT_CHANNELS = new Set(["CASH", "BANK_TRANSFER"]);
const MAX_LIST_SPAN_DAYS = 366;

export const OPERATING_EXPENSE_ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "created_by_user_id",
  "created_by_name",
  "reviewed_by_user_id",
  "reviewed_by_name",
  "category",
  "expense_date",
  "amount_vnd",
  "funding_source",
  "payment_channel",
  "status",
  "note",
  "rejection_reason",
  "reviewed_at",
  "created_at",
  "updated_at",
]);

function getMonthBounds(now = new Date()) {
  const today = formatLocalDateYmd(now);
  const [year, month] = today.slice(0, 7).split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  return {
    today,
    currentMonthStart: `${year}-${mm}-01`,
    currentMonthEnd: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

/**
 * Chuẩn hóa khoảng ngày lọc phiếu chi vận hành: mặc định đầu tháng hiện tại → hôm nay.
 * `from > to` hoặc vượt 366 ngày → `422 VAL-005`.
 */
export function normalizeOperatingExpenseDateRange(rawFrom, rawTo, now = new Date()) {
  const { today, currentMonthStart } = getMonthBounds(now);
  const from = rawFrom || currentMonthStart;
  const to = rawTo || today;

  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    throw new AppError("VAL-005", [{ field: "from", issue: "INVALID_RANGE" }]);
  }
  const diffDays = Math.round((toMs - fromMs) / 86400000);
  if (diffDays > MAX_LIST_SPAN_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "RANGE_TOO_LONG" }]);
  }
  return { from, to };
}

function validateCreatePayload(payload, today) {
  const category = payload?.category;
  if (!EXPENSE_CATEGORIES.has(category)) {
    throw new AppError("VAL-001", [{ field: "category", issue: "INVALID_ENUM" }]);
  }
  const fundingSource = payload?.funding_source;
  if (!FUNDING_SOURCES.has(fundingSource)) {
    throw new AppError("VAL-001", [{ field: "funding_source", issue: "INVALID_ENUM" }]);
  }
  const paymentChannel = payload?.payment_channel ?? "CASH";
  if (!PAYMENT_CHANNELS.has(paymentChannel)) {
    throw new AppError("VAL-001", [{ field: "payment_channel", issue: "INVALID_ENUM" }]);
  }
  if (!Number.isInteger(payload?.amount_vnd) || payload.amount_vnd <= 0) {
    throw new AppError("VAL-003", [{ field: "amount_vnd", issue: "TOO_SMALL" }]);
  }
  const expenseDate = payload?.expense_date;
  if (!isValidCalendarYmd(expenseDate)) {
    throw new AppError("VAL-001", [{ field: "expense_date", issue: "INVALID_DATE" }]);
  }
  if (expenseDate > today) {
    throw new AppError("VAL-004", [{ field: "expense_date", issue: "FUTURE_DATE" }]);
  }
  const note =
    typeof payload?.note === "string" && payload.note.trim().length > 0
      ? payload.note.trim()
      : null;
  return { category, fundingSource, paymentChannel, expenseDate, note };
}

function assertSufficientFundBalance(balances, paymentChannel, amountVnd) {
  const available = Number(balances?.[paymentChannel] ?? 0);
  if (available < amountVnd) {
    throw new AppError("BIZ-015", [
      { field: "funding_source", issue: "INSUFFICIENT_BRANCH_FUND", available_vnd: available },
    ]);
  }
}

/**
 * Tạo service chi phí vận hành chi nhánh (UC-29).
 * @param {{
 *   operatingExpenseRepository: object,
 *   cashbookRepository: object,
 *   auditLogRepository?: object | null,
 *   now?: () => Date,
 * }} deps
 */
export function createOperatingExpenseService({
  operatingExpenseRepository,
  cashbookRepository,
  auditLogRepository = null,
  now = () => new Date(),
}) {
  async function recordAuthDenied({ authUser, branchId = null, entityId = null, reason }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog(
        {
          actorUserId: authUser?.id ?? null,
          branchId,
          actionType: AUDIT_ACTIONS.AUTH_DENIED,
          entityType: "operating_expenses",
          entityId,
          reason,
        },
        null,
      );
    } catch {
      // Không để lỗi ghi log phụ che mất 403 AUTH-002.
    }
  }

  async function assertAccessWithAudit(
    authUser,
    allowedRoles,
    targetBranchId,
    entityId = null,
    reason = "Vi phạm phân quyền theo chức vụ hoặc phạm vi chi nhánh",
  ) {
    try {
      return assertBranchAccess(authUser, allowedRoles, targetBranchId);
    } catch (err) {
      if (err?.code === "AUTH-002") {
        await recordAuthDenied({
          authUser,
          branchId: targetBranchId ?? null,
          entityId,
          reason,
        });
      }
      throw err;
    }
  }

  async function listOperatingExpenses({ authUser, query = {} }) {
    const {
      branchId = null,
      status = null,
      category = null,
      from: rawFrom,
      to: rawTo,
      sortBy = "expense_date",
      sortDir = "DESC",
      fields = null,
      page = 1,
      limit = 20,
    } = query;

    const scope = await assertAccessWithAudit(authUser, EXPENSE_READ_ROLES, branchId ?? null);
    const currentNow = now();
    const { from, to } = normalizeOperatingExpenseDateRange(rawFrom, rawTo, currentNow);
    const { currentMonthStart, currentMonthEnd } = getMonthBounds(currentNow);
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const result = await operatingExpenseRepository.listOperatingExpenses({
      branchIds: allowedBranchIds,
      isGlobal,
      branchId: branchId ?? null,
      status: status ?? null,
      category: category ?? null,
      from,
      to,
      sortBy,
      sortDir,
      page,
      limit,
      currentMonthStart,
      currentMonthEnd,
    });

    return {
      data: pickFields(result.data, fields, OPERATING_EXPENSE_ALLOWED_FIELDS),
      meta: {
        page,
        limit,
        total: result.total,
        total_pages: result.total === 0 ? 0 : Math.ceil(result.total / limit),
      },
      summary: result.summary,
    };
  }

  async function resolveCreateBranchId(authUser, payloadBranchId) {
    if (!hasAnyRole(authUser, EXPENSE_CREATE_ROLES)) {
      await recordAuthDenied({
        authUser,
        branchId: payloadBranchId != null ? Number(payloadBranchId) : null,
        reason: "Chức vụ không được lập phiếu chi vận hành",
      });
      throw new AppError("AUTH-002");
    }
    const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);
    if (isAdmin) {
      if (payloadBranchId == null) {
        throw new AppError("VAL-001", [{ field: "branch_id", issue: "REQUIRED" }]);
      }
      return Number(payloadBranchId);
    }
    if (payloadBranchId != null) {
      await assertAccessWithAudit(
        authUser,
        EXPENSE_CREATE_ROLES,
        Number(payloadBranchId),
        null,
        "Vận hành chi nhánh cố lập phiếu chi cho chi nhánh khác (E5)",
      );
      return Number(payloadBranchId);
    }
    const scope = await assertAccessWithAudit(
      authUser,
      [ROLES.BRANCH_OPS],
      null,
      null,
      "Chức vụ không được lập phiếu chi vận hành",
    );
    if (!scope.isGlobal && scope.branchIds.length === 1) {
      return Number(scope.branchIds[0]);
    }
    throw new AppError("VAL-001", [{ field: "branch_id", issue: "REQUIRED" }]);
  }

  async function createOperatingExpense({ authUser, payload }) {
    const branchId = await resolveCreateBranchId(authUser, payload?.branch_id ?? null);
    const { today } = getMonthBounds(now());
    const validated = validateCreatePayload(payload, today);

    return operatingExpenseRepository.withTransaction(async (client) => {
      if (operatingExpenseRepository.findRecentDuplicateOperatingExpense) {
        const duplicate =
          await operatingExpenseRepository.findRecentDuplicateOperatingExpense(
            {
              branchId,
              category: validated.category,
              expenseDate: validated.expenseDate,
              amountVnd: payload.amount_vnd,
              fundingSource: validated.fundingSource,
              paymentChannel: validated.paymentChannel,
            },
            client,
          );
        if (duplicate) {
          throw new AppError("BIZ-015", [{ field: "amount_vnd", issue: "DUPLICATE_SUBMISSION" }]);
        }
      }

      const branch = await operatingExpenseRepository.findBranchById(branchId, client);
      if (!branch) throw new AppError("APP-002");

      if (validated.fundingSource === "BRANCH_FUND") {
        const balances = await cashbookRepository.getBranchBalancesForCheck(
          branchId,
          { lockBranch: false },
          client,
        );
        assertSufficientFundBalance(balances, validated.paymentChannel, payload.amount_vnd);
      }

      const created = await operatingExpenseRepository.insertOperatingExpense(
        {
          branchId,
          createdByUserId: Number(authUser.id),
          category: validated.category,
          expenseDate: validated.expenseDate,
          amountVnd: payload.amount_vnd,
          fundingSource: validated.fundingSource,
          paymentChannel: validated.paymentChannel,
          note: validated.note,
        },
        client,
      );

      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: Number(authUser.id),
          branchId,
          actionType: AUDIT_ACTIONS.OPERATING_EXPENSE_CREATED,
          entityType: "operating_expenses",
          entityId: created.id,
          afterValue: {
            branch_id: branchId,
            category: created.category,
            expense_date: created.expense_date,
            amount_vnd: created.amount_vnd,
            funding_source: created.funding_source,
            payment_channel: created.payment_channel,
            status: created.status,
          },
          reason: validated.note,
        },
        client,
      );

      return created;
    });
  }

  async function writeApprovedExpenseCashbook({ authUser, expense, client }) {
    if (expense.funding_source !== "BRANCH_FUND") return null;
    let entry;
    try {
      entry = await cashbookRepository.insertCashbookEntry(
        {
          branchId: expense.branch_id,
          createdByUserId: Number(authUser.id),
          direction: "OUT",
          paymentChannel: expense.payment_channel,
          sourceType: "OPERATING_EXPENSE",
          sourceId: expense.id,
          amountVnd: expense.amount_vnd,
          occurredAt: null,
          note: expense.note ?? null,
        },
        client,
      );
    } catch (err) {
      if (err?.code === "23505") {
        throw new AppError("BIZ-015", [
          { field: "source_id", issue: "DUPLICATE_CASHBOOK_ENTRY" },
        ]);
      }
      throw err;
    }
    if (!entry?.id) throw new AppError("APP-000");
    return entry.id;
  }

  async function approveOperatingExpense({ authUser, id }) {
    const expenseId = Number(id);
    await assertAccessWithAudit(
      authUser,
      EXPENSE_REVIEW_ROLES,
      null,
      expenseId,
      "Chức vụ không có quyền duyệt phiếu chi vận hành (E6)",
    );

    return operatingExpenseRepository.withTransaction(async (client) => {
      const expense = await operatingExpenseRepository.findOperatingExpenseById(expenseId, client, {
        forUpdate: true,
      });
      if (!expense) throw new AppError("APP-002");
      await assertAccessWithAudit(
        authUser,
        EXPENSE_REVIEW_ROLES,
        expense.branch_id,
        expense.id,
        "Không đủ quyền duyệt phiếu chi ngoài phạm vi chi nhánh (UC-29 E6)",
      );
      if (expense.status !== "PENDING_APPROVAL") {
        throw new AppError("BIZ-015", [{ field: "status", issue: "ALREADY_PROCESSED" }]);
      }

      if (expense.funding_source === "BRANCH_FUND") {
        const balances = await cashbookRepository.getBranchBalancesForCheck(
          expense.branch_id,
          { lockBranch: true },
          client,
        );
        assertSufficientFundBalance(balances, expense.payment_channel, expense.amount_vnd);
      }

      const updated = await operatingExpenseRepository.updateOperatingExpenseReview(
        {
          id: expense.id,
          status: "APPROVED",
          reviewedByUserId: Number(authUser.id),
          rejectionReason: null,
        },
        client,
      );
      const cashbookEntryId = await writeApprovedExpenseCashbook({ authUser, expense, client });

      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: Number(authUser.id),
          branchId: expense.branch_id,
          actionType: AUDIT_ACTIONS.OPERATING_EXPENSE_APPROVED,
          entityType: "operating_expenses",
          entityId: expense.id,
          beforeValue: { status: expense.status },
          afterValue: {
            status: "APPROVED",
            cashbook_entry_id: cashbookEntryId,
            funding_source: expense.funding_source,
            payment_channel: expense.payment_channel,
            amount_vnd: expense.amount_vnd,
          },
        },
        client,
      );

      return {
        ...(updated ?? {}),
        status: "APPROVED",
        ...(cashbookEntryId != null ? { cashbook_entry_id: cashbookEntryId } : {}),
      };
    });
  }

  async function rejectOperatingExpense({ authUser, id, payload }) {
    const expenseId = Number(id);
    await assertAccessWithAudit(
      authUser,
      EXPENSE_REVIEW_ROLES,
      null,
      expenseId,
      "Chức vụ không có quyền từ chối phiếu chi vận hành (E6)",
    );

    const reason = typeof payload?.reason === "string" ? payload.reason.trim() : "";
    if (reason.length === 0) {
      throw new AppError("BIZ-010", [{ field: "reason", issue: "REQUIRED" }]);
    }

    return operatingExpenseRepository.withTransaction(async (client) => {
      const expense = await operatingExpenseRepository.findOperatingExpenseById(expenseId, client, {
        forUpdate: true,
      });
      if (!expense) throw new AppError("APP-002");
      await assertAccessWithAudit(
        authUser,
        EXPENSE_REVIEW_ROLES,
        expense.branch_id,
        expense.id,
        "Không đủ quyền từ chối phiếu chi ngoài phạm vi chi nhánh (UC-29 E6)",
      );
      if (expense.status !== "PENDING_APPROVAL") {
        throw new AppError("BIZ-015", [{ field: "status", issue: "ALREADY_PROCESSED" }]);
      }

      const updated = await operatingExpenseRepository.updateOperatingExpenseReview(
        {
          id: expense.id,
          status: "REJECTED",
          reviewedByUserId: Number(authUser.id),
          rejectionReason: reason,
        },
        client,
      );

      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: Number(authUser.id),
          branchId: expense.branch_id,
          actionType: AUDIT_ACTIONS.OPERATING_EXPENSE_REJECTED,
          entityType: "operating_expenses",
          entityId: expense.id,
          beforeValue: { status: expense.status },
          afterValue: {
            status: "REJECTED",
            rejection_reason: reason,
          },
          reason,
        },
        client,
      );

      return { ...(updated ?? {}), status: "REJECTED", rejection_reason: reason };
    });
  }

  async function updateOperatingExpense({ authUser, id, payload }) {
    const expenseId = Number(id);
    await assertAccessWithAudit(
      authUser,
      [ROLES.ADMIN],
      null,
      expenseId,
      "Chức vụ không có quyền sửa phiếu chi vận hành (E8)",
    );
    return updateOperatingExpenseFlow({
      authUser,
      id: expenseId,
      payload,
      deps: { operatingExpenseRepository, cashbookRepository, auditLogRepository, now },
    });
  }

  async function deleteOperatingExpense({ authUser, id }) {
    const expenseId = Number(id);
    await assertAccessWithAudit(
      authUser,
      [ROLES.ADMIN],
      null,
      expenseId,
      "Chức vụ không có quyền xóa phiếu chi vận hành (E8)",
    );
    return deleteOperatingExpenseFlow({
      authUser,
      id: expenseId,
      deps: { operatingExpenseRepository, cashbookRepository, auditLogRepository },
    });
  }

  return {
    listOperatingExpenses,
    createOperatingExpense,
    approveOperatingExpense,
    rejectOperatingExpense,
    updateOperatingExpense,
    deleteOperatingExpense,
  };
}

export default createOperatingExpenseService;
