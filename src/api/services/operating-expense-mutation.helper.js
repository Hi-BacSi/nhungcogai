/**
 * services/operating-expense-mutation.helper.js — Nghiệp vụ ADMIN sửa/xóa mềm phiếu chi vận hành (UC-29 Mức 2).
 *
 * Nguyên tắc:
 *  - Mọi câu SQL trong `withTransaction` đều `await` tuần tự trên cùng `client`.
 *  - Thứ tự khóa: `operating_expenses FOR UPDATE` → `branches FOR UPDATE` (khi phát sinh `OUT` mới).
 *  - Bút toán điều chỉnh/hoàn quỹ dùng `OPERATING_EXPENSE_REVERSAL` với `source_id = NULL`.
 */

import { AUDIT_ACTIONS } from "../config/roles.js";
import { AppError } from "../loi.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { formatLocalDateYmd } from "./batch.service.js";

const EXPENSE_CATEGORIES = new Set([
  "DELIVERY_FUEL",
  "FRIDGE_ELECTRICITY",
  "PACKAGING_SUPPLIES",
  "OTHER_OPERATING",
]);
const FUNDING_SOURCES = new Set(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"]);
const PAYMENT_CHANNELS = new Set(["CASH", "BANK_TRANSFER"]);

function assertSufficientChannel(balances, channel, amountVnd) {
  const available = Number(balances?.[channel] ?? 0);
  if (available < amountVnd) {
    throw new AppError("BIZ-015", [
      { field: "funding_source", issue: "INSUFFICIENT_BRANCH_FUND", available_vnd: available },
    ]);
  }
}

export function mergeAndValidateExpensePatch(existing, payload, today) {
  const category = payload?.category ?? existing.category;
  const fundingSource = payload?.funding_source ?? existing.funding_source;
  const paymentChannel = payload?.payment_channel ?? existing.payment_channel;
  const amountVnd = payload?.amount_vnd ?? existing.amount_vnd;
  const expenseDate = payload?.expense_date ?? String(existing.expense_date).slice(0, 10);
  const note =
    payload?.note !== undefined
      ? typeof payload.note === "string" && payload.note.trim().length > 0
        ? payload.note.trim()
        : null
      : existing.note;

  if (!EXPENSE_CATEGORIES.has(category)) {
    throw new AppError("VAL-001", [{ field: "category", issue: "INVALID_ENUM" }]);
  }
  if (!FUNDING_SOURCES.has(fundingSource)) {
    throw new AppError("VAL-001", [{ field: "funding_source", issue: "INVALID_ENUM" }]);
  }
  if (!PAYMENT_CHANNELS.has(paymentChannel)) {
    throw new AppError("VAL-001", [{ field: "payment_channel", issue: "INVALID_ENUM" }]);
  }
  if (!Number.isInteger(amountVnd) || amountVnd <= 0) {
    throw new AppError("VAL-003", [{ field: "amount_vnd", issue: "TOO_SMALL" }]);
  }
  if (!isValidCalendarYmd(expenseDate)) {
    throw new AppError("VAL-001", [{ field: "expense_date", issue: "INVALID_DATE" }]);
  }
  const todayYmd = today ?? formatLocalDateYmd(new Date());
  if (expenseDate > todayYmd) {
    throw new AppError("VAL-004", [{ field: "expense_date", issue: "FUTURE_DATE" }]);
  }
  return { category, fundingSource, paymentChannel, amountVnd, expenseDate, note };
}

export function buildExpenseCashbookAdjustments(existing, next) {
  const oldFund = existing.funding_source === "BRANCH_FUND";
  const newFund = next.fundingSource === "BRANCH_FUND";
  const oldAmt = Number(existing.amount_vnd);
  const newAmt = Number(next.amountVnd);
  if (!oldFund && !newFund) return [];
  if (!oldFund && newFund) {
    return [{ direction: "OUT", paymentChannel: next.paymentChannel, amountVnd: newAmt, action: "chuyển sang chi từ quỹ chi nhánh" }];
  }
  if (oldFund && !newFund) {
    return [{ direction: "IN", paymentChannel: existing.payment_channel, amountVnd: oldAmt, action: "hoàn quỹ do đổi sang chi ngoài quỹ" }];
  }
  if (existing.payment_channel !== next.paymentChannel) {
    return [
      { direction: "IN", paymentChannel: existing.payment_channel, amountVnd: oldAmt, action: "hoàn quỹ kênh cũ khi đổi kênh tiền" },
      { direction: "OUT", paymentChannel: next.paymentChannel, amountVnd: newAmt, action: "chi quỹ kênh mới khi đổi kênh tiền" },
    ];
  }
  const delta = newAmt - oldAmt;
  if (delta > 0) {
    return [{ direction: "OUT", paymentChannel: next.paymentChannel, amountVnd: delta, action: "tăng khoản chi từ quỹ chi nhánh" }];
  }
  if (delta < 0) {
    return [{ direction: "IN", paymentChannel: existing.payment_channel, amountVnd: -delta, action: "giảm khoản chi hoàn lại quỹ chi nhánh" }];
  }
  return [];
}

async function checkBalanceIfNeeded({ existing, next, adjustments, cashbookRepository, client }) {
  if (existing.status === "REJECTED") return;
  if (existing.status === "PENDING_APPROVAL") {
    if (next.fundingSource !== "BRANCH_FUND") return;
    const balances = await cashbookRepository.getBranchBalancesForCheck(
      existing.branch_id,
      { lockBranch: false },
      client,
    );
    assertSufficientChannel(balances, next.paymentChannel, next.amountVnd);
    return;
  }
  const outAdj = adjustments.find((item) => item.direction === "OUT");
  if (!outAdj) return;
  const balances = await cashbookRepository.getBranchBalancesForCheck(
    existing.branch_id,
    { lockBranch: true },
    client,
  );
  assertSufficientChannel(balances, outAdj.paymentChannel, outAdj.amountVnd);
}

async function writeReversalEntries({ authUser, existing, adjustments, cashbookRepository, client }) {
  const reversalIds = [];
  for (const adj of adjustments) {
    const entry = await cashbookRepository.insertCashbookEntry(
      {
        branchId: existing.branch_id,
        createdByUserId: Number(authUser.id),
        direction: adj.direction,
        paymentChannel: adj.paymentChannel,
        sourceType: "OPERATING_EXPENSE_REVERSAL",
        sourceId: null,
        amountVnd: adj.amountVnd,
        occurredAt: null,
        note: `Bù trừ phiếu chi vận hành #${existing.id}: ${adj.action}`,
      },
      client,
    );
    if (!entry?.id) throw new AppError("APP-000");
    reversalIds.push(entry.id);
  }
  return reversalIds;
}

export async function updateOperatingExpenseFlow({ authUser, id, payload, deps }) {
  const { operatingExpenseRepository, cashbookRepository, auditLogRepository = null, now } = deps;
  const today = formatLocalDateYmd(now ? now() : new Date());

  return operatingExpenseRepository.withTransaction(async (client) => {
    const existing = await operatingExpenseRepository.findOperatingExpenseById(id, client, { forUpdate: true });
    if (!existing) throw new AppError("APP-002");
    const next = mergeAndValidateExpensePatch(existing, payload, today);
    const adjustments = existing.status === "APPROVED" ? buildExpenseCashbookAdjustments(existing, next) : [];
    await checkBalanceIfNeeded({ existing, next, adjustments, cashbookRepository, client });
    const updated = await operatingExpenseRepository.updateOperatingExpenseDetails({ id: existing.id, ...next }, client);
    const reversalIds = await writeReversalEntries({ authUser, existing, adjustments, cashbookRepository, client });
    await auditLogRepository?.recordAuditLog(
      {
        actorUserId: Number(authUser.id),
        branchId: existing.branch_id,
        actionType: AUDIT_ACTIONS.OPERATING_EXPENSE_UPDATED,
        entityType: "operating_expenses",
        entityId: existing.id,
        beforeValue: {
          category: existing.category, expense_date: existing.expense_date, amount_vnd: existing.amount_vnd,
          funding_source: existing.funding_source, payment_channel: existing.payment_channel, note: existing.note,
        },
        afterValue: {
          category: next.category, expense_date: next.expenseDate, amount_vnd: next.amountVnd,
          funding_source: next.fundingSource, payment_channel: next.paymentChannel, note: next.note,
          reversal_cashbook_entry_ids: reversalIds,
        },
      },
      client,
    );
    return { ...(updated ?? {}), ...(reversalIds.length > 0 ? { reversal_cashbook_entry_ids: reversalIds } : {}) };
  });
}

export async function deleteOperatingExpenseFlow({ authUser, id, deps }) {
  const { operatingExpenseRepository, cashbookRepository, auditLogRepository = null } = deps;

  return operatingExpenseRepository.withTransaction(async (client) => {
    const existing = await operatingExpenseRepository.findOperatingExpenseById(id, client, {
      forUpdate: true,
    });
    if (!existing) throw new AppError("APP-002");

    const deleted = await operatingExpenseRepository.softDeleteOperatingExpense(id, client);
    if (!deleted) throw new AppError("APP-002");

    let reversalEntryId = null;
    if (existing.status === "APPROVED" && existing.funding_source === "BRANCH_FUND") {
      const entry = await cashbookRepository.insertCashbookEntry(
        {
          branchId: existing.branch_id,
          createdByUserId: Number(authUser.id),
          direction: "IN",
          paymentChannel: existing.payment_channel,
          sourceType: "OPERATING_EXPENSE_REVERSAL",
          sourceId: null,
          amountVnd: existing.amount_vnd,
          occurredAt: null,
          note: `Hoàn quỹ do xóa mềm phiếu chi vận hành #${existing.id}`,
        },
        client,
      );
      if (!entry?.id) throw new AppError("APP-000");
      reversalEntryId = entry.id;
    }

    await auditLogRepository?.recordAuditLog(
      {
        actorUserId: Number(authUser.id),
        branchId: existing.branch_id,
        actionType: AUDIT_ACTIONS.OPERATING_EXPENSE_DELETED,
        entityType: "operating_expenses",
        entityId: existing.id,
        beforeValue: {
          status: existing.status,
          category: existing.category,
          amount_vnd: existing.amount_vnd,
          funding_source: existing.funding_source,
          payment_channel: existing.payment_channel,
        },
        afterValue: {
          deleted: true,
          reversal_cashbook_entry_id: reversalEntryId,
        },
      },
      client,
    );

    return { id: existing.id, deleted: true, reversal_cashbook_entry_id: reversalEntryId };
  });
}
