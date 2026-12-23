/**
 * services/marketing-expense.service.js — Nghiệp vụ chi phí marketing theo chi nhánh (UC-30, v1.1).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Chỉ `ADMIN` và `ACCOUNTANT` (theo chốt OQ-002) được xem và ghi nhận; vai trò khác
 *    ghi `audit_logs.AUTH_DENIED` rồi ném `AUTH-002` trước mọi bước validate dữ liệu (`E4`).
 *  - Validate hình thức & nghiệp vụ (`VAL-001`, `VAL-003`, `VAL-004`, `BIZ-016`) trước khi mở transaction.
 *  - Mọi thao tác ghi nhiều bảng (`marketing_expenses` → `marketing_expense_allocations` →
 *    `cashbook_entries` nếu `BRANCH_FUND` → `audit_logs.MARKETING_EXPENSE_RECORDED`) bọc trong 1 transaction.
 *  - Sổ quỹ ghi theo `source_type = 'MARKETING_EXPENSE'`, `source_id = marketing_expense_allocations.id`
 *    để phân bổ nhiều chi nhánh không đụng `uq_cashbook_entries_source`.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { pickFields } from "../lib/query-helpers.js";
import { assertBranchAccess } from "../lib/scope.js";
import { formatLocalDateYmd } from "./batch.service.js";

export const MARKETING_EXPENSE_ROLES = Object.freeze([ROLES.ADMIN, ROLES.ACCOUNTANT]);
export const MARKETING_CATEGORIES = Object.freeze([
  "ADS",
  "LABELS",
  "PACKAGING",
  "PHOTOGRAPHY",
  "OTHER_MARKETING",
]);

const CATEGORY_SET = new Set(MARKETING_CATEGORIES);
const FUNDING_SOURCES = new Set(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"]);
const PAYMENT_CHANNELS = new Set(["CASH", "BANK_TRANSFER"]);
const MAX_LIST_SPAN_DAYS = 366;

export const MARKETING_EXPENSE_ALLOWED_FIELDS = new Set([
  "id",
  "created_by_user_id",
  "created_by_name",
  "category",
  "expense_date",
  "total_amount_vnd",
  "funding_source",
  "payment_channel",
  "note",
  "allocations",
  "created_at",
  "updated_at",
]);

function getMonthBounds(now = new Date()) {
  const today = formatLocalDateYmd(now);
  const [year, month] = today.slice(0, 7).split("-").map(Number);
  const mm = String(month).padStart(2, "0");
  return {
    today,
    currentMonthStart: `${year}-${mm}-01`,
  };
}

/**
 * Chuẩn hóa khoảng ngày lọc chi phí marketing: mặc định đầu tháng hiện tại → hôm nay (UTC+7).
 * `from > to` hoặc vượt 366 ngày → `422 VAL-005`.
 */
export function normalizeMarketingExpenseDateRange(rawFrom, rawTo, now = new Date()) {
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

function validateAllocations(rawAllocations, totalAmountVnd) {
  if (!Array.isArray(rawAllocations)) {
    throw new AppError("VAL-001", [{ field: "allocations", issue: "INVALID_TYPE" }]);
  }
  if (rawAllocations.length === 0) {
    throw new AppError("BIZ-016", [
      {
        field: "allocations",
        issue: "MISSING_ALLOCATIONS",
        expected_vnd: totalAmountVnd,
        allocated_vnd: 0,
        difference_vnd: totalAmountVnd,
      },
    ]);
  }

  const seenBranches = new Set();
  const normalized = [];
  let sum = 0;

  for (const item of rawAllocations) {
    const branchId = item?.branch_id;
    if (!Number.isInteger(branchId) || branchId <= 0) {
      throw new AppError("VAL-001", [{ field: "allocations.branch_id", issue: "INVALID_BRANCH" }]);
    }
    if (seenBranches.has(branchId)) {
      throw new AppError("VAL-001", [{ field: "allocations.branch_id", issue: "DUPLICATE_BRANCH" }]);
    }
    seenBranches.add(branchId);

    const allocatedAmount = item?.allocated_amount_vnd;
    if (!Number.isInteger(allocatedAmount) || allocatedAmount < 0) {
      throw new AppError("VAL-003", [
        { field: "allocations.allocated_amount_vnd", issue: "TOO_SMALL", branch_id: branchId },
      ]);
    }
    if (allocatedAmount === 0) continue;
    sum += allocatedAmount;
    normalized.push({ branch_id: branchId, allocated_amount_vnd: allocatedAmount });
  }

  if (normalized.length === 0) {
    throw new AppError("BIZ-016", [
      {
        field: "allocations",
        issue: "MISSING_ALLOCATIONS",
        expected_vnd: totalAmountVnd,
        allocated_vnd: 0,
        difference_vnd: totalAmountVnd,
      },
    ]);
  }

  if (sum !== totalAmountVnd) {
    throw new AppError("BIZ-016", [
      {
        field: "allocations",
        issue: "ALLOCATION_SUM_MISMATCH",
        expected_vnd: totalAmountVnd,
        allocated_vnd: sum,
        difference_vnd: totalAmountVnd - sum,
      },
    ]);
  }

  return normalized;
}

function validateCreatePayload(payload, today) {
  const category = payload?.category;
  if (!CATEGORY_SET.has(category)) {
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
  const totalAmountVnd = payload?.total_amount_vnd;
  if (!Number.isInteger(totalAmountVnd) || totalAmountVnd <= 0) {
    throw new AppError("VAL-003", [{ field: "total_amount_vnd", issue: "TOO_SMALL" }]);
  }
  const expenseDate = payload?.expense_date;
  if (!isValidCalendarYmd(expenseDate)) {
    throw new AppError("VAL-001", [{ field: "expense_date", issue: "INVALID_DATE" }]);
  }
  if (expenseDate > today) {
    throw new AppError("VAL-004", [{ field: "expense_date", issue: "FUTURE_DATE" }]);
  }
  const allocations = validateAllocations(payload?.allocations, totalAmountVnd);
  const note =
    typeof payload?.note === "string" && payload.note.trim().length > 0
      ? payload.note.trim()
      : null;

  return {
    category,
    fundingSource,
    paymentChannel,
    totalAmountVnd,
    expenseDate,
    note,
    allocations,
  };
}

function assertSufficientFundBalance(balances, paymentChannel, amountVnd, branchId) {
  const available = Number(balances?.[paymentChannel] ?? 0);
  if (available < amountVnd) {
    throw new AppError("BIZ-015", [
      {
        field: "funding_source",
        issue: "INSUFFICIENT_BRANCH_FUND",
        branch_id: branchId,
        available_vnd: available,
      },
    ]);
  }
}

/**
 * Tạo service chi phí marketing theo chi nhánh (UC-30).
 * @param {{
 *   marketingExpenseRepository: object,
 *   cashbookRepository: object,
 *   auditLogRepository?: object | null,
 *   now?: () => Date,
 * }} deps
 */
export function createMarketingExpenseService({
  marketingExpenseRepository,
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
          entityType: "marketing_expenses",
          entityId,
          reason,
        },
        null,
      );
    } catch {
      // Không để lỗi ghi log phụ che mất mã 403 AUTH-002.
    }
  }

  async function assertMarketingAccess(
    authUser,
    { branchId = null, entityId = null, reason = "Không đủ quyền truy cập chi phí marketing (UC-30 E4)" } = {},
  ) {
    try {
      return assertBranchAccess(authUser, MARKETING_EXPENSE_ROLES, branchId);
    } catch (err) {
      if (err?.code === "AUTH-002") {
        await recordAuthDenied({
          authUser,
          branchId: branchId ?? null,
          entityId,
          reason,
        });
      }
      throw err;
    }
  }

  async function listMarketingExpenses({ authUser, query = {} }) {
    const {
      branchId = null,
      category = null,
      from: rawFrom,
      to: rawTo,
      sortBy = "expense_date",
      sortDir = "DESC",
      fields = null,
      page = 1,
      limit = 20,
    } = query;

    const scope = await assertMarketingAccess(authUser, { branchId });
    const effectiveBranchId = scope.isGlobal ? (branchId ?? null) : Number(scope.branchIds[0]);
    const { from, to } = normalizeMarketingExpenseDateRange(rawFrom, rawTo, now());

    const result = await marketingExpenseRepository.listMarketingExpenses({
      branchId: effectiveBranchId,
      category: category ?? null,
      fromYmd: from,
      toYmd: to,
      sortBy,
      sortDir,
      page,
      limit,
      restrictToBranch: !scope.isGlobal,
    });

    return {
      data: pickFields(result.data, fields, MARKETING_EXPENSE_ALLOWED_FIELDS),
      meta: {
        page,
        limit,
        total: result.total,
        total_pages: result.total === 0 ? 0 : Math.ceil(result.total / limit),
      },
      summary: result.summary,
    };
  }

  async function assertBranchesFundBalances({ sortedAllocations, validated, client }) {
    if (validated.fundingSource !== "BRANCH_FUND") return;
    for (const alloc of sortedAllocations) {
      const balances = await cashbookRepository.getBranchBalancesForCheck(
        alloc.branch_id,
        { lockBranch: true },
        client,
      );
      assertSufficientFundBalance(
        balances,
        validated.paymentChannel,
        alloc.allocated_amount_vnd,
        alloc.branch_id,
      );
    }
  }

  async function recordMarketingCashbookEntries({ authUser, insertedAllocations, validated, client }) {
    const cashbookEntryIds = [];
    if (validated.fundingSource !== "BRANCH_FUND") return cashbookEntryIds;
    for (const alloc of insertedAllocations) {
      let entry;
      try {
        entry = await cashbookRepository.insertCashbookEntry(
          {
            branchId: Number(alloc.branch_id),
            createdByUserId: Number(authUser.id),
            direction: "OUT",
            paymentChannel: validated.paymentChannel,
            sourceType: "MARKETING_EXPENSE",
            sourceId: Number(alloc.id),
            amountVnd: Number(alloc.allocated_amount_vnd),
            occurredAt: null,
            note: validated.note,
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
      cashbookEntryIds.push(Number(entry.id));
    }
    return cashbookEntryIds;
  }

  function enrichAllocations(insertedAllocations, existingBranches) {
    const branchMap = new Map(existingBranches.map((b) => [Number(b.id), b]));
    return insertedAllocations
      .map((alloc) => {
        const b = branchMap.get(Number(alloc.branch_id));
        return {
          id: Number(alloc.id),
          marketing_expense_id: Number(alloc.marketing_expense_id),
          branch_id: Number(alloc.branch_id),
          branch_code: b?.code ?? null,
          branch_name: b?.name ?? null,
          allocated_amount_vnd: Number(alloc.allocated_amount_vnd),
          created_at: alloc.created_at,
        };
      })
      .sort((a, b) => {
        const order = { SG: 1, BL: 2 };
        return (order[a.branch_code] ?? 3) - (order[b.branch_code] ?? 3) || a.branch_id - b.branch_id;
      });
  }

  async function createMarketingExpense({ authUser, payload }) {
    // Kiểm quyền trước mọi bước validate dữ liệu (E4)
    await assertMarketingAccess(authUser, {
      reason: "Chức vụ không được ghi nhận chi phí marketing (OQ-002)",
    });

    const { today } = getMonthBounds(now());
    const validated = validateCreatePayload(payload, today);

    for (const alloc of validated.allocations) {
      await assertMarketingAccess(authUser, {
        branchId: alloc.branch_id,
        reason: "Không đủ quyền phân bổ chi phí marketing cho chi nhánh ngoài phạm vi (UC-30 E4a)",
      });
    }

    return marketingExpenseRepository.withTransaction(async (client) => {
      const branchIds = validated.allocations.map((item) => item.branch_id);
      const existingBranches = await marketingExpenseRepository.findBranchesByIds(
        branchIds,
        client,
      );
      if (existingBranches.length !== branchIds.length) {
        throw new AppError("APP-002");
      }
      const sortedAllocations = [...validated.allocations].sort(
        (a, b) => a.branch_id - b.branch_id,
      );
      await assertBranchesFundBalances({ sortedAllocations, validated, client });

      const created = await marketingExpenseRepository.insertMarketingExpense(
        {
          createdByUserId: Number(authUser.id),
          category: validated.category,
          expenseDate: validated.expenseDate,
          totalAmountVnd: validated.totalAmountVnd,
          fundingSource: validated.fundingSource,
          paymentChannel: validated.paymentChannel,
          note: validated.note,
        },
        client,
      );
      if (!created?.id) throw new AppError("APP-000");

      const insertedAllocations = await marketingExpenseRepository.insertAllocations(
        { marketingExpenseId: created.id, allocations: sortedAllocations },
        client,
      );
      const cashbookEntryIds = await recordMarketingCashbookEntries({
        authUser,
        insertedAllocations,
        validated,
        client,
      });
      const enrichedAllocations = enrichAllocations(insertedAllocations, existingBranches);

      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: Number(authUser.id),
          branchId: enrichedAllocations.length === 1 ? enrichedAllocations[0].branch_id : null,
          actionType: AUDIT_ACTIONS.MARKETING_EXPENSE_RECORDED,
          entityType: "marketing_expenses",
          entityId: created.id,
          afterValue: {
            category: created.category,
            expense_date: created.expense_date,
            total_amount_vnd: created.total_amount_vnd,
            funding_source: created.funding_source,
            payment_channel: created.payment_channel,
            allocations: enrichedAllocations.map((item) => ({
              branch_id: item.branch_id,
              branch_code: item.branch_code,
              allocated_amount_vnd: item.allocated_amount_vnd,
            })),
            cashbook_entry_ids: cashbookEntryIds,
          },
          reason: validated.note ?? "Ghi nhận chi phí marketing",
        },
        client,
      );

      return {
        ...created,
        allocations: enrichedAllocations,
        cashbook_entry_ids: cashbookEntryIds,
      };
    });
  }

  return { listMarketingExpenses, createMarketingExpense };
}

export default createMarketingExpenseService;
