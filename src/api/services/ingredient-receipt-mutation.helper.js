/**
 * services/ingredient-receipt-mutation.helper.js — Nghiệp vụ Sửa / Xóa mềm phiếu nhập kho (UC-38 Mức 2).
 *
 * Nguyên tắc:
 *  - Mọi truy vấn trong `withTransaction` đều `await` tuần tự trên cùng `client`.
 *  - Giới hạn 60 phút tính bằng giờ DB (`is_within_edit_window = NOW() - created_at <= 60 phút`).
 *  - Sau 60 phút: cấm xóa (`BIZ-028`), cấm sửa trường số liệu/nguyên liệu (`BIZ-028`), chỉ mở `note`.
 *  - Lô đã xuất dùng: cấm xóa (`BIZ-027`), khóa `ingredient_id`/`unit_cost_vnd`/`received_date`,
 *    cấm giảm `quantity_received < phần đã xuất` (`BIZ-027`).
 *  - Bù trừ append-only sổ quỹ (`INGREDIENT_RECEIPT_REVERSAL`, `source_id = NULL`) và sổ kho
 *    (`ADJUSTMENT`, `reason_code = 'RECEIPT_UPDATED' | 'RECEIPT_DELETED'`).
 */

import { AUDIT_ACTIONS } from "../config/roles.js";
import { AppError } from "../loi.js";
import { formatLocalDateYmd, isValidCalendarYmd } from "../lib/date-vn.js";

const INT4_MAX = 2147483647;
const LOCKED_AFTER_WINDOW_FIELDS = [
  "ingredient_id",
  "received_date",
  "quantity_received",
  "unit_cost_vnd",
  "funding_source",
  "payment_channel",
];
const FUNDING_SOURCES = new Set(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"]);
const PAYMENT_CHANNELS = new Set(["CASH", "BANK_TRANSFER"]);

function roundQty(n) {
  return Math.round(Number(n) * 1000) / 1000;
}

function normalizeNoteDefault(raw) {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim();
  return text.length ? text.slice(0, 500) : null;
}

function parseDateYmd(value) {
  if (value instanceof Date) return formatLocalDateYmd(value);
  return String(value ?? "").slice(0, 10);
}

function mergeAndValidateReceipt(existing, payload) {
  const ingredientId = payload.ingredient_id ?? existing.ingredient_id;
  const receivedDate = payload.received_date ?? parseDateYmd(existing.received_date);
  const quantityReceived = roundQty(payload.quantity_received ?? existing.quantity_received);
  const unitCostVnd = payload.unit_cost_vnd ?? existing.unit_cost_vnd;
  const fundingSource = payload.funding_source ?? existing.funding_source;
  const paymentChannel = payload.payment_channel ?? existing.payment_channel;
  const note = payload.note !== undefined ? normalizeNoteDefault(payload.note) : existing.note;
  if (!isValidCalendarYmd(receivedDate)) {
    throw new AppError("VAL-001", [{ field: "received_date", issue: "SAI_DINH_DANG" }]);
  }
  if (receivedDate > formatLocalDateYmd(new Date())) {
    throw new AppError("VAL-004", [{ field: "received_date", issue: "TUONG_LAI" }]);
  }
  if (!Number.isFinite(quantityReceived) || quantityReceived <= 0) {
    throw new AppError("VAL-003", [{ field: "quantity_received", issue: "TOO_SMALL" }]);
  }
  if (!Number.isInteger(unitCostVnd) || unitCostVnd <= 0 || unitCostVnd > INT4_MAX) {
    throw new AppError("VAL-003", [{ field: "unit_cost_vnd", issue: "TOO_SMALL" }]);
  }
  const totalCostVnd = Math.round(quantityReceived * unitCostVnd);
  if (!Number.isFinite(totalCostVnd) || totalCostVnd <= 0 || totalCostVnd > INT4_MAX) {
    throw new AppError("VAL-003", [{ field: "total_cost_vnd", issue: "TOO_LARGE" }]);
  }
  if (!FUNDING_SOURCES.has(fundingSource)) {
    throw new AppError("VAL-001", [{ field: "funding_source", issue: "INVALID_ENUM" }]);
  }
  if (!PAYMENT_CHANNELS.has(paymentChannel)) {
    throw new AppError("VAL-001", [{ field: "payment_channel", issue: "INVALID_ENUM" }]);
  }
  return {
    ingredientId: Number(ingredientId),
    receivedDate,
    quantityReceived,
    unitCostVnd,
    totalCostVnd,
    fundingSource,
    paymentChannel,
    note,
  };
}

function buildCashbookAdjustments(existing, next) {
  const oldFund = existing.funding_source === "BRANCH_FUND";
  const newFund = next.fundingSource === "BRANCH_FUND";
  const oldTotal = Number(existing.total_cost_vnd);
  const newTotal = next.totalCostVnd;
  if (oldFund && !newFund) {
    return [{ direction: "IN", paymentChannel: existing.payment_channel, amountVnd: oldTotal, action: "hoàn quỹ do đổi sang chi ngoài quỹ" }];
  }
  if (!oldFund && newFund) {
    return [{ direction: "OUT", paymentChannel: next.paymentChannel, amountVnd: newTotal, action: "ghi chi quỹ do đổi sang quỹ chi nhánh" }];
  }
  if (!oldFund && !newFund) return [];
  if (existing.payment_channel !== next.paymentChannel) {
    return [
      { direction: "IN", paymentChannel: existing.payment_channel, amountVnd: oldTotal, action: "hoàn quỹ do đổi kênh tiền" },
      { direction: "OUT", paymentChannel: next.paymentChannel, amountVnd: newTotal, action: "ghi chi quỹ sang kênh mới" },
    ];
  }
  const delta = newTotal - oldTotal;
  if (delta > 0) return [{ direction: "OUT", paymentChannel: next.paymentChannel, amountVnd: delta, action: "tăng chi quỹ do sửa số tiền" }];
  if (delta < 0) return [{ direction: "IN", paymentChannel: next.paymentChannel, amountVnd: -delta, action: "giảm chi quỹ hoàn lại" }];
  return [];
}

function buildStockAdjustmentMovements({ authUser, existing, next }) {
  const base = {
    branchId: existing.branch_id,
    ingredientReceiptId: existing.id,
    createdByUserId: authUser.id,
    movementType: "ADJUSTMENT",
    reasonCode: "RECEIPT_UPDATED",
  };
  if (next.ingredientId !== existing.ingredient_id) {
    return [
      { ...base, ingredientId: existing.ingredient_id, quantityDelta: -existing.quantity_received,
        unitCostVnd: existing.unit_cost_vnd, totalValueVnd: Math.max(1, Number(existing.total_cost_vnd)),
        note: `Giảm lô cũ khi đổi nguyên liệu phiếu ${existing.receipt_code}` },
      { ...base, ingredientId: next.ingredientId, quantityDelta: next.quantityReceived,
        unitCostVnd: next.unitCostVnd, totalValueVnd: next.totalCostVnd,
        note: `Tăng lô mới khi đổi nguyên liệu phiếu ${existing.receipt_code}` },
    ];
  }
  const qtyDelta = roundQty(next.quantityReceived - existing.quantity_received);
  if (qtyDelta === 0) return [];
  return [
    { ...base, ingredientId: next.ingredientId, quantityDelta: qtyDelta,
      unitCostVnd: next.unitCostVnd,
      totalValueVnd: Math.max(1, Math.round(Math.abs(qtyDelta) * next.unitCostVnd)),
      note: `Điều chỉnh số lượng phiếu ${existing.receipt_code}` },
  ];
}

function validateUsageProtectedFields(existing, next, usedQty) {
  if (next.ingredientId !== existing.ingredient_id) {
    throw new AppError("BIZ-027", [{ field: "ingredient_id", issue: "RECEIPT_USED" }]);
  }
  if (next.unitCostVnd !== existing.unit_cost_vnd) {
    throw new AppError("BIZ-027", [{ field: "unit_cost_vnd", issue: "RECEIPT_USED" }]);
  }
  if (next.receivedDate !== parseDateYmd(existing.received_date)) {
    throw new AppError("BIZ-027", [{ field: "received_date", issue: "RECEIPT_USED" }]);
  }
  if (roundQty(next.quantityReceived) < roundQty(usedQty)) {
    throw new AppError("BIZ-027", [{ field: "quantity_received", issue: "BELOW_USED" }]);
  }
}

async function assertSufficientFundIfOut(branchId, entries, client, cashbookRepository) {
  const outEntry = entries.find((e) => e.direction === "OUT");
  if (!outEntry || !cashbookRepository?.getBranchBalancesForCheck) return;
  const balances = await cashbookRepository.getBranchBalancesForCheck(
    branchId,
    { lockBranch: true },
    client,
  );
  const available = Number(balances?.[outEntry.paymentChannel] ?? 0);
  if (available < outEntry.amountVnd) {
    throw new AppError("BIZ-015", [{ field: "funding_source", issue: "INSUFFICIENT_FUND" }]);
  }
}

async function insertCashbookAdjustments({ authUser, branchId, receiptCode, receiptId, entries }, client, cashbookRepository) {
  const inserted = [];
  if (!cashbookRepository?.insertCashbookEntry) return inserted;
  for (const entry of entries) {
    const row = await cashbookRepository.insertCashbookEntry(
      {
        branchId,
        createdByUserId: authUser.id,
        direction: entry.direction,
        paymentChannel: entry.paymentChannel,
        sourceType: "INGREDIENT_RECEIPT_REVERSAL",
        sourceId: null,
        amountVnd: entry.amountVnd,
        occurredAt: null,
        note: `Sửa phiếu nhập ${receiptCode} (#${receiptId}): ${entry.action}`,
      },
      client,
    );
    if (row) inserted.push(row);
  }
  return inserted;
}

async function recordMutationAudit({ authUser, existing, actionType, beforeValue, afterValue, deps, client }) {
  await deps.auditLogRepository?.recordAuditLog(
    {
      actorUserId: authUser.id,
      branchId: existing.branch_id,
      actionType,
      entityType: "ingredient_receipts",
      entityId: existing.id,
      beforeValue: beforeValue ?? null,
      afterValue: afterValue ?? null,
    },
    client,
  );
}

async function applyPostWindowNoteOnly({ authUser, existing, payload, deps, client }) {
  if (LOCKED_AFTER_WINDOW_FIELDS.some((field) => payload[field] !== undefined)) {
    throw new AppError("BIZ-028");
  }
  const note = normalizeNoteDefault(payload.note);
  await deps.ingredientRepository.updateReceipt(existing.id, { note }, client);
  const updated = await deps.ingredientRepository.findReceiptById(existing.id, client);
  await recordMutationAudit({
    authUser,
    existing,
    actionType: AUDIT_ACTIONS.INGREDIENT_RECEIPT_UPDATED,
    beforeValue: { note: existing.note },
    afterValue: { note: updated?.note ?? null },
    deps,
    client,
  });
  return { receipt: updated, audit_logged: true };
}

async function persistReceiptUpdate({ authUser, existing, next, deps, client }) {
  const newRemaining = Math.max(
    0,
    roundQty(existing.remaining_quantity + (next.quantityReceived - existing.quantity_received)),
  );
  const entries = buildCashbookAdjustments(existing, next);
  await assertSufficientFundIfOut(existing.branch_id, entries, client, deps.cashbookRepository);
  await insertCashbookAdjustments(
    { authUser, branchId: existing.branch_id, receiptCode: existing.receipt_code, receiptId: existing.id, entries },
    client,
    deps.cashbookRepository,
  );
  const patch = {
    ingredient_id: next.ingredientId,
    received_date: next.receivedDate,
    quantity_received: next.quantityReceived,
    remaining_quantity: newRemaining,
    unit_cost_vnd: next.unitCostVnd,
    total_cost_vnd: next.totalCostVnd,
    funding_source: next.fundingSource,
    payment_channel: next.paymentChannel,
    note: next.note,
  };
  await deps.ingredientRepository.updateReceipt(existing.id, patch, client);
  const movements = buildStockAdjustmentMovements({ authUser, existing, next });
  if (movements.length > 0) {
    await deps.ingredientRepository.insertMovements(movements, client);
  }
  const updated = await deps.ingredientRepository.findReceiptById(existing.id, client);
  await recordMutationAudit({
    authUser,
    existing,
    actionType: AUDIT_ACTIONS.INGREDIENT_RECEIPT_UPDATED,
    beforeValue: {
      ingredient_id: existing.ingredient_id,
      received_date: parseDateYmd(existing.received_date),
      quantity_received: existing.quantity_received,
      unit_cost_vnd: existing.unit_cost_vnd,
      total_cost_vnd: existing.total_cost_vnd,
      funding_source: existing.funding_source,
      payment_channel: existing.payment_channel,
      note: existing.note,
    },
    afterValue: updated ?? patch,
    deps,
    client,
  });
  return { receipt: updated, audit_logged: true };
}

async function persistReceiptDelete({ authUser, existing, receiptId, deps, client }) {
  await deps.ingredientRepository.softDeleteReceipt(receiptId, client);
  await deps.ingredientRepository.insertMovements(
    [
      {
        branchId: existing.branch_id,
        ingredientId: existing.ingredient_id,
        ingredientReceiptId: receiptId,
        createdByUserId: authUser.id,
        movementType: "ADJUSTMENT",
        quantityDelta: -existing.quantity_received,
        unitCostVnd: existing.unit_cost_vnd,
        totalValueVnd: Math.max(1, Number(existing.total_cost_vnd)),
        reasonCode: "RECEIPT_DELETED",
        note: `Xóa mềm phiếu nhập ${existing.receipt_code}`,
      },
    ],
    client,
  );
  let reversal = null;
  if (existing.funding_source === "BRANCH_FUND" && deps.cashbookRepository?.insertCashbookEntry) {
    reversal = await deps.cashbookRepository.insertCashbookEntry(
      {
        branchId: existing.branch_id,
        createdByUserId: authUser.id,
        direction: "IN",
        paymentChannel: existing.payment_channel,
        sourceType: "INGREDIENT_RECEIPT_REVERSAL",
        sourceId: null,
        amountVnd: Number(existing.total_cost_vnd),
        occurredAt: null,
        note: `Hoàn quỹ do xóa phiếu nhập ${existing.receipt_code} (#${receiptId})`,
      },
      client,
    );
  }
  await recordMutationAudit({
    authUser,
    existing,
    actionType: AUDIT_ACTIONS.INGREDIENT_RECEIPT_DELETED,
    beforeValue: existing,
    afterValue: { deleted_at: new Date().toISOString() },
    deps,
    client,
  });
  return {
    deleted: true,
    id: receiptId,
    receipt_code: existing.receipt_code,
    reversed_cashbook_entry_id: reversal?.id ? Number(reversal.id) : null,
    audit_logged: true,
  };
}

/**
 * Tạo helper đột biến phiếu nhập kho (UC-38 Mức 2).
 */
export function createReceiptMutationHelper({
  ingredientRepository,
  auditLogRepository = null,
  cashbookRepository = null,
  assertAccess,
  writeRoles,
}) {
  const deps = { ingredientRepository, auditLogRepository, cashbookRepository };

  async function checkReceiptAccessAndBranch(authUser, existing, client) {
    await assertAccess(authUser, writeRoles, existing.branch_id, "ingredient_receipts", existing.id);
    const branch = await ingredientRepository.findBranchById(existing.branch_id, client);
    if (!branch) throw new AppError("APP-002");
    if (branch.status !== "ACTIVE") throw new AppError("BIZ-003");
  }

  async function updateReceipt({ authUser, receiptId, payload }) {
    return ingredientRepository.withTransaction(async (client) => {
      const existing = await ingredientRepository.findReceiptByIdForUpdate(receiptId, client);
      if (!existing) throw new AppError("APP-002");
      await checkReceiptAccessAndBranch(authUser, existing, client);
      if (!existing.is_within_edit_window) {
        return applyPostWindowNoteOnly({ authUser, existing, payload, deps, client });
      }
      const next = mergeAndValidateReceipt(existing, payload);
      const usedQty = roundQty(existing.quantity_received - existing.remaining_quantity);
      const hasUsage = usedQty > 0 || (await ingredientRepository.hasReceiptUsage(receiptId, client));
      if (hasUsage) validateUsageProtectedFields(existing, next, usedQty);
      if (next.ingredientId !== existing.ingredient_id) {
        const ing = await ingredientRepository.findIngredientById(next.ingredientId, client);
        if (!ing) throw new AppError("APP-002");
        if (!ing.is_active) throw new AppError("VAL-001", [{ field: "ingredient_id", issue: "NGUNG_HOAT_DONG" }]);
      }
      return persistReceiptUpdate({ authUser, existing, next, deps, client });
    });
  }

  async function deleteReceipt({ authUser, receiptId }) {
    return ingredientRepository.withTransaction(async (client) => {
      const existing = await ingredientRepository.findReceiptByIdForUpdate(receiptId, client);
      if (!existing) throw new AppError("APP-002");
      await checkReceiptAccessAndBranch(authUser, existing, client);
      if (!existing.is_within_edit_window) throw new AppError("BIZ-028");
      if (
        roundQty(existing.remaining_quantity) < roundQty(existing.quantity_received) ||
        (await ingredientRepository.hasReceiptUsage(receiptId, client))
      ) {
        throw new AppError("BIZ-027");
      }
      return persistReceiptDelete({ authUser, existing, receiptId, deps, client });
    });
  }

  return { updateReceipt, deleteReceipt };
}

export default createReceiptMutationHelper;
