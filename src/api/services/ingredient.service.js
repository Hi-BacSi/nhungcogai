/**
 * services/ingredient.service.js — Nghiệp vụ Kho nguyên liệu theo chi nhánh (UC-38, SCR-19).
 *
 * Ranh giới 3 lớp: không biết HTTP; chỉ nhận dữ liệu thuần và ném `AppError`.
 * Quy tắc đã chốt:
 *  - 3A: phiếu nhập từ `BRANCH_FUND` ghi đúng 1 dòng `cashbook_entries` `OUT`
 *    (`source_type = INGREDIENT_RECEIPT`, `source_id = receipt.id`); `EXTERNAL_OUT_OF_POCKET` không ghi quỹ.
 *  - 4A: ADMIN toàn quyền + quản lý danh mục; BRANCH_OPS đúng 1 chi nhánh được nhập/kiểm kê;
 *    ACCOUNTANT đúng 1 chi nhánh chỉ xem; SALE_CSKH & SHIPPER chặn `AUTH-002`.
 *  - 1B/2A/8A: lô FIFO theo phiếu nhập (không quản lý hạn dùng nguyên liệu), kiểm kê điều chỉnh
 *    giảm trừ lô cũ nhất trước, tăng tạo lô điều chỉnh với đơn giá bắt buộc.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { isValidCalendarYmd, formatLocalDateYmd } from "../lib/date-vn.js";
import { pickFields, parseSort } from "../lib/query-helpers.js";
import { assertBranchAccess, resolveAllowedBranchIds } from "../lib/scope.js";
import { createReceiptMutationHelper } from "./ingredient-receipt-mutation.helper.js";

export const IDENTITY_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
export const RECIPE_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
export const INGREDIENT_STOCK_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
export const INGREDIENT_STOCK_WRITE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
export const ADMIN_ONLY_ROLES = [ROLES.ADMIN];

export const INGREDIENT_ALLOWED_FIELDS = new Set([
  "id",
  "code",
  "name",
  "unit",
  "is_active",
  "created_at",
  "updated_at",
]);
export const RECEIPT_ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "ingredient_id",
  "ingredient_code",
  "ingredient_name",
  "unit",
  "created_by_user_id",
  "created_by_name",
  "receipt_code",
  "received_date",
  "quantity_received",
  "remaining_quantity",
  "unit_cost_vnd",
  "total_cost_vnd",
  "funding_source",
  "payment_channel",
  "note",
  "created_at",
  "is_within_edit_window",
]);
export const STOCK_SORT_FIELDS = new Set([
  "received_date",
  "unit_cost_vnd",
  "created_at",
  "remaining_quantity",
]);
export const RECEIPT_SORT_FIELDS = STOCK_SORT_FIELDS;

const FUNDING_SOURCES = new Set(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"]);
const PAYMENT_CHANNELS = new Set(["CASH", "BANK_TRANSFER"]);
const CODE_REGEX = /^[A-Z0-9_]{2,40}$/;
const MAX_SPAN_DAYS = 366;

function normalizeCode(raw) {
  const text = String(raw ?? "").trim().toUpperCase();
  if (!text) throw new AppError("VAL-001", [{ field: "code", issue: "THIEU_TRUONG" }]);
  if (!CODE_REGEX.test(text)) {
    throw new AppError("VAL-001", [{ field: "code", issue: "SAI_DINH_DANG" }]);
  }
  return text;
}

function normalizeText(raw, field, max = 150) {
  const text = String(raw ?? "").trim();
  if (!text) throw new AppError("VAL-001", [{ field, issue: "THIEU_TRUONG" }]);
  if (text.length > max) throw new AppError("VAL-001", [{ field, issue: "QUA_DAI" }]);
  return text;
}

function normalizeOptionalNote(raw) {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim();
  return text.length ? text.slice(0, 500) : null;
}

function assertPositiveNumber(value, field, { allowZero = false } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num) || (allowZero ? num < 0 : num <= 0)) {
    throw new AppError("VAL-003", [{ field, issue: "TOO_SMALL" }]);
  }
  return Math.round(num * 1000) / 1000;
}

function assertPositiveInt(value, field) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError("VAL-003", [{ field, issue: "TOO_SMALL" }]);
  }
  return num;
}

function normalizeDateRange(from, to) {
  const today = formatLocalDateYmd(new Date());
  const fromDate = from || `${today.slice(0, 7)}-01`;
  const toDate = to || today;
  if (!isValidCalendarYmd(fromDate) || !isValidCalendarYmd(toDate)) {
    throw new AppError("VAL-004", [{ field: "from", issue: "INVALID_DATE" }]);
  }
  const diff = Math.round(
    (Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86400000,
  );
  if (diff < 0 || diff > MAX_SPAN_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "INVALID_RANGE" }]);
  }
  return { fromDate, toDate };
}

function buildReceiptCode(branchCode, prefixCount) {
  const today = formatLocalDateYmd(new Date()).replace(/-/g, "");
  return `PN-${branchCode}-${today}-${String(prefixCount + 1).padStart(2, "0")}`;
}

/**
 * Tạo service kho nguyên liệu (UC-38).
 * @param {{ ingredientRepository: object, auditLogRepository?: object | null, cashbookRepository?: object | null }} deps
 */
export function createIngredientService({ ingredientRepository, auditLogRepository = null, cashbookRepository = null }) {
  async function recordAuthDenied(authUser, branchId, entityType, entityId = null, reason) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog({
        actorUserId: authUser?.id ?? null,
        branchId: branchId ?? null,
        actionType: AUDIT_ACTIONS.AUTH_DENIED,
        entityType,
        entityId,
        reason: reason ?? "Vi phạm phân quyền theo chức vụ hoặc phạm vi chi nhánh",
      });
    } catch {
      // Không che lỗi 403 gốc.
    }
  }

  async function assertAccess(authUser, roles, branchId, entityType, entityId = null) {
    try {
      return assertBranchAccess(authUser, roles, branchId);
    } catch (err) {
      if (err?.code === "AUTH-002") {
        await recordAuthDenied(authUser, branchId, entityType, entityId);
      }
      throw err;
    }
  }

  function resolveTargetBranch(authUser, requestedBranchId, roles) {
    if (requestedBranchId != null) {
      return assertBranchAccess(authUser, roles, requestedBranchId);
    }
    const scope = resolveAllowedBranchIds(authUser, roles);
    if (!scope.hasAccess) throw new AppError("AUTH-002");
    if (!scope.isGlobal) {
      if (scope.branchIds.length !== 1) throw new AppError("AUTH-002");
      return scope;
    }
    return scope;
  }

  async function listIngredients({ authUser, query = {} }) {
    await assertAccess(authUser, IDENTITY_READ_ROLES, null, "ingredients");
    const { data, total } = await ingredientRepository.listIngredients({
      q: query.q ?? null,
      isActive: query.isActive ?? null,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    return {
      data: pickFields(data, query.fields, INGREDIENT_ALLOWED_FIELDS),
      meta: { page, limit, total, total_pages: total === 0 ? 0 : Math.ceil(total / limit) },
    };
  }

  async function createIngredient({ authUser, payload }) {
    await assertAccess(authUser, ADMIN_ONLY_ROLES, null, "ingredients");
    const code = normalizeCode(payload.code);
    const name = normalizeText(payload.name, "name");
    const unit = normalizeText(payload.unit, "unit", 30);
    try {
      return await ingredientRepository.withTransaction(async (client) => {
        const created = await ingredientRepository.insertIngredient({ code, name, unit }, client);
        await auditLogRepository?.recordAuditLog(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.INGREDIENT_CREATED,
            entityType: "ingredients",
            entityId: created.id,
            afterValue: created,
          },
          client,
        );
        return created;
      });
    } catch (err) {
      if (err?.code === "23505") {
        throw new AppError("BIZ-025", [{ field: "code", issue: "DUPLICATE_INGREDIENT" }]);
      }
      throw err;
    }
  }

  async function updateIngredient({ authUser, ingredientId, payload }) {
    await assertAccess(authUser, ADMIN_ONLY_ROLES, null, "ingredients", ingredientId);
    const patch = {};
    if (payload.name !== undefined) patch.name = normalizeText(payload.name, "name");
    if (payload.unit !== undefined) patch.unit = normalizeText(payload.unit, "unit", 30);
    if (payload.is_active !== undefined) patch.is_active = Boolean(payload.is_active);
    if (Object.keys(patch).length === 0) {
      throw new AppError("VAL-001", [{ field: "body", issue: "THIEU_TRUONG" }]);
    }
    try {
      return await ingredientRepository.withTransaction(async (client) => {
        const existing = await ingredientRepository.findIngredientById(ingredientId, client);
        if (!existing) throw new AppError("APP-002");
        const updated = await ingredientRepository.updateIngredient(ingredientId, patch, client);
        await auditLogRepository?.recordAuditLog(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.INGREDIENT_CREATED,
            entityType: "ingredients",
            entityId: ingredientId,
            beforeValue: existing,
            afterValue: updated,
          },
          client,
        );
        return updated;
      });
    } catch (err) {
      if (err?.code === "23505") {
        throw new AppError("BIZ-025", [{ field: "name", issue: "DUPLICATE_INGREDIENT" }]);
      }
      throw err;
    }
  }

  async function listReceipts({ authUser, query = {} }) {
    const branchId = query.branchId ?? null;
    const scope = await assertAccess(authUser, IDENTITY_READ_ROLES, branchId, "ingredient_receipts");
    const sort = parseSort(query.sortRaw, RECEIPT_SORT_FIELDS, {
      sortBy: "received_date",
      sortDir: "DESC",
    }) ?? { sortBy: "received_date", sortDir: "DESC" };
    const { fromDate, toDate } = normalizeDateRange(query.from, query.to);
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { data, total } = await ingredientRepository.listReceipts({
      branchId,
      isGlobal,
      branchIds: allowedBranchIds,
      ingredientId: query.ingredientId ?? null,
      fromDate,
      toDate,
      sortBy: sort.sortBy,
      sortDir: sort.sortDir,
      page,
      limit,
    });
    return {
      data: pickFields(data, query.fields, RECEIPT_ALLOWED_FIELDS),
      meta: { page, limit, total, total_pages: total === 0 ? 0 : Math.ceil(total / limit) },
    };
  }

  function validateReceiptPayload(payload) {
    if (!Number.isInteger(payload.ingredient_id) || payload.ingredient_id <= 0) {
      throw new AppError("VAL-001", [{ field: "ingredient_id", issue: "INVALID" }]);
    }
    if (!isValidCalendarYmd(payload.received_date)) {
      throw new AppError("VAL-001", [{ field: "received_date", issue: "SAI_DINH_DANG" }]);
    }
    const today = formatLocalDateYmd(new Date());
    if (payload.received_date > today) {
      throw new AppError("VAL-004", [{ field: "received_date", issue: "TUONG_LAI" }]);
    }
    const quantityReceived = assertPositiveNumber(payload.quantity_received, "quantity_received");
    const unitCostVnd = assertPositiveInt(payload.unit_cost_vnd, "unit_cost_vnd");
    const fundingSource = payload.funding_source ?? "BRANCH_FUND";
    const paymentChannel = payload.payment_channel ?? "CASH";
    if (!FUNDING_SOURCES.has(fundingSource)) {
      throw new AppError("VAL-001", [{ field: "funding_source", issue: "INVALID_ENUM" }]);
    }
    if (!PAYMENT_CHANNELS.has(paymentChannel)) {
      throw new AppError("VAL-001", [{ field: "payment_channel", issue: "INVALID_ENUM" }]);
    }
    return {
      ingredientId: payload.ingredient_id,
      receivedDate: payload.received_date,
      quantityReceived,
      unitCostVnd,
      fundingSource,
      paymentChannel,
      note: normalizeOptionalNote(payload.note),
      totalCostVnd: Math.round(quantityReceived * unitCostVnd),
    };
  }

  async function resolveWriteBranch(authUser, requestedBranchId, entityId = null) {
    const scope = await assertAccess(authUser, INGREDIENT_STOCK_WRITE_ROLES, requestedBranchId, "ingredient_receipts", entityId);
    const branchId = requestedBranchId ?? (scope.isGlobal ? null : Number(scope.branchIds[0]));
    if (branchId == null) {
      throw new AppError("VAL-001", [{ field: "branch_id", issue: "THIEU_TRUONG" }]);
    }
    return { branchId, scope };
  }

  async function createReceipt({ authUser, payload }) {
    const { branchId } = await resolveWriteBranch(authUser, payload.branch_id ?? null);
    const input = validateReceiptPayload(payload);
    return ingredientRepository.withTransaction(async (client) => {
      const branch = await ingredientRepository.findBranchById(branchId, client);
      if (!branch) throw new AppError("APP-002");
      if (branch.status !== "ACTIVE") throw new AppError("BIZ-003");
      const ingredient = await ingredientRepository.findIngredientById(input.ingredientId, client);
      if (!ingredient) throw new AppError("APP-002");
      if (!ingredient.is_active) {
        throw new AppError("VAL-001", [{ field: "ingredient_id", issue: "NGUNG_HOAT_DONG" }]);
      }
      const receiptId = await insertReceiptWithCode({ authUser, branchId, branch, ingredient, input }, client);
      const created = await ingredientRepository.findReceiptById(receiptId, client);
      await recordReceiptAudit({ authUser, branchId, receiptId, input, receiptCode: created.receipt_code }, client);
      return created;
    });
  }

  async function insertReceiptWithCode({ authUser, branchId, branch, ingredient, input }, client) {
    const prefix = `PN-${branch.code}-${formatLocalDateYmd(new Date()).replace(/-/g, "")}`;
    const prefixCount = await ingredientRepository.countReceiptPrefix(prefix, client);
    const receiptCode = buildReceiptCode(branch.code, prefixCount);
    const receiptId = await ingredientRepository.insertReceipt(
      {
        branchId,
        ingredientId: input.ingredientId,
        createdByUserId: authUser.id,
        receiptCode,
        receivedDate: input.receivedDate,
        quantityReceived: input.quantityReceived,
        unitCostVnd: input.unitCostVnd,
        totalCostVnd: input.totalCostVnd,
        fundingSource: input.fundingSource,
        paymentChannel: input.paymentChannel,
        note: input.note,
      },
      client,
    );
    await ingredientRepository.insertMovements(
      [
        {
          branchId,
          ingredientId: input.ingredientId,
          ingredientReceiptId: receiptId,
          createdByUserId: authUser.id,
          movementType: "RECEIPT",
          quantityDelta: input.quantityReceived,
          unitCostVnd: input.unitCostVnd,
          totalValueVnd: input.totalCostVnd,
          note: input.note,
        },
      ],
      client,
    );
    if (input.fundingSource === "BRANCH_FUND" && cashbookRepository?.insertCashbookEntry) {
      await cashbookRepository.insertCashbookEntry(
        {
          branchId,
          createdByUserId: authUser.id,
          direction: "OUT",
          paymentChannel: input.paymentChannel,
          sourceType: "INGREDIENT_RECEIPT",
          sourceId: receiptId,
          amountVnd: input.totalCostVnd,
          occurredAt: `${input.receivedDate}T12:00:00+07:00`,
          note: `Nhập kho nguyên liệu ${ingredient.name} (${receiptCode})`,
        },
        client,
      );
    }
    return receiptId;
  }

  async function recordReceiptAudit({ authUser, branchId, receiptId, input, receiptCode }, client) {
    await auditLogRepository?.recordAuditLog(
      {
        actorUserId: authUser.id,
        branchId,
        actionType: AUDIT_ACTIONS.INGREDIENT_RECEIPT_RECORDED,
        entityType: "ingredient_receipts",
        entityId: receiptId,
        afterValue: {
          receipt_code: receiptCode,
          ingredient_id: input.ingredientId,
          quantity_received: input.quantityReceived,
          total_cost_vnd: input.totalCostVnd,
        },
      },
      client,
    );
  }

  async function listStock({ authUser, query = {} }) {
    const branchId = query.branchId ?? null;
    const scope = await assertAccess(authUser, INGREDIENT_STOCK_READ_ROLES, branchId, "ingredient_stock");
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;
    const rows = await ingredientRepository.listStockRows({
      branchId,
      isGlobal,
      branchIds: allowedBranchIds,
      ingredientId: query.ingredientId ?? null,
    });
    const lots = await ingredientRepository.listActiveLots({
      branchId,
      isGlobal,
      branchIds: allowedBranchIds,
      ingredientId: query.ingredientId ?? null,
    });
    const lotMap = new Map();
    for (const lot of lots) {
      const key = `${lot.branch_id}:${lot.ingredient_id}`;
      if (!lotMap.has(key)) lotMap.set(key, []);
      lotMap.get(key).push(lot);
    }
    const data = rows.map((row) => ({
      ...row,
      lots: lotMap.get(`${row.branch_id}:${row.ingredient_id}`) ?? [],
    }));
    return { data };
  }

  async function adjustStock({ authUser, payload }) {
    const { branchId } = await resolveWriteBranch(authUser, payload.branch_id ?? null);
    const ingredientId = Number(payload.ingredient_id);
    if (!Number.isInteger(ingredientId) || ingredientId <= 0) {
      throw new AppError("VAL-001", [{ field: "ingredient_id", issue: "INVALID" }]);
    }
    const actualQuantity = assertPositiveNumber(payload.actual_quantity, "actual_quantity", { allowZero: true });
    const reasonText = String(payload.reason ?? "").trim();
    if (!reasonText) {
      throw new AppError("BIZ-010", [{ field: "reason", issue: "REQUIRED" }]);
    }
    if (reasonText.length > 500) {
      throw new AppError("VAL-001", [{ field: "reason", issue: "QUA_DAI" }]);
    }
    const reason = reasonText;
    const unitCostOverride = payload.unit_cost_vnd !== undefined && payload.unit_cost_vnd !== null
      ? assertPositiveInt(payload.unit_cost_vnd, "unit_cost_vnd")
      : null;

    return ingredientRepository.withTransaction(async (client) => {
      const ingredient = await ingredientRepository.findIngredientById(ingredientId, client);
      if (!ingredient) throw new AppError("APP-002");
      const stockRows = await ingredientRepository.listStockRows({
        branchId,
        isGlobal: false,
        branchIds: [String(branchId)],
        ingredientId,
      });
      const previous = Number(stockRows[0]?.on_hand ?? 0);
      const delta = Math.round((actualQuantity - previous) * 1000) / 1000;
      if (Math.abs(delta) < 0.0005) {
        throw new AppError("VAL-003", [{ field: "actual_quantity", issue: "KHONG_THAY_DOI" }]);
      }
      const movements = delta < 0
        ? await applyStockDecrease({ authUser, branchId, ingredientId, need: Math.abs(delta), reason, receiptId: payload.ingredient_receipt_id ?? null }, client)
        : await applyStockIncrease({ authUser, branchId, ingredientId, delta, reason, unitCostOverride }, client);
      const inserted = await ingredientRepository.insertMovements(movements, client);
      await recordAdjustAudit({ authUser, branchId, inserted, previous, actualQuantity, delta, reason }, client);
      return {
        ingredient_id: ingredientId,
        branch_id: branchId,
        previous_on_hand: previous,
        actual_quantity: actualQuantity,
        delta,
        movements: inserted,
        audit_logged: true,
      };
    });
  }

  async function applyStockDecrease({ authUser, branchId, ingredientId, need, reason, receiptId }, client) {
    const lots = await ingredientRepository.findReceiptsForUpdate({ branchId, ingredientId, receiptId }, client);
    let remain = need;
    const updates = [];
    const movements = [];
    for (const lot of lots) {
      if (remain <= 0) break;
      const take = Math.min(lot.remaining_quantity, remain);
      lot.remaining_quantity -= take;
      remain -= take;
      updates.push({ id: lot.id, remainingQuantity: lot.remaining_quantity });
      movements.push({
        branchId, ingredientId, ingredientReceiptId: lot.id, createdByUserId: authUser.id,
        movementType: "ADJUSTMENT", quantityDelta: -take, unitCostVnd: lot.unit_cost_vnd,
        totalValueVnd: Math.round(take * lot.unit_cost_vnd), reasonCode: "STOCKTAKE", note: reason,
      });
    }
    if (remain > 0.0005) {
      throw new AppError("BIZ-027", [{ field: "actual_quantity", issue: "VUOT_TON_KHO" }]);
    }
    await ingredientRepository.updateReceiptRemainingBatch(updates, client);
    return movements;
  }

  async function applyStockIncrease({ authUser, branchId, ingredientId, delta, reason, unitCostOverride }, client) {
    const unitCostVnd = unitCostOverride ?? (await ingredientRepository.findLatestUnitCost(branchId, ingredientId, client));
    if (!unitCostVnd) throw new AppError("VAL-001", [{ field: "unit_cost_vnd", issue: "THIEU_TRUONG" }]);
    const branch = await ingredientRepository.findBranchById(branchId, client);
    const total = Math.round(delta * unitCostVnd);
    const prefix = `PN-${branch?.code ?? "SG"}-${formatLocalDateYmd(new Date()).replace(/-/g, "")}`;
    const prefixCount = await ingredientRepository.countReceiptPrefix(prefix, client);
    const receiptId = await ingredientRepository.insertReceipt(
      {
        branchId, ingredientId, createdByUserId: authUser.id,
        receiptCode: buildReceiptCode(branch?.code ?? "SG", prefixCount),
        receivedDate: formatLocalDateYmd(new Date()), quantityReceived: delta,
        unitCostVnd, totalCostVnd: total, fundingSource: "EXTERNAL_OUT_OF_POCKET",
        paymentChannel: "CASH", note: `Kiểm kê điều chỉnh: ${reason}`,
      },
      client,
    );
    return [{
      branchId, ingredientId, ingredientReceiptId: receiptId, createdByUserId: authUser.id,
      movementType: "ADJUSTMENT", quantityDelta: delta, unitCostVnd, totalValueVnd: total,
      reasonCode: "STOCKTAKE", note: reason,
    }];
  }

  async function recordAdjustAudit({ authUser, branchId, inserted, previous, actualQuantity, delta, reason }, client) {
    await auditLogRepository?.recordAuditLog(
      {
        actorUserId: authUser.id,
        branchId,
        actionType: AUDIT_ACTIONS.INGREDIENT_STOCK_ADJUSTED,
        entityType: "ingredient_stock_movements",
        entityId: inserted[0]?.id ?? null,
        beforeValue: { on_hand: previous },
        afterValue: { actual_quantity: actualQuantity, delta, reason },
      },
      client,
    );
  }

  const receiptMutation = createReceiptMutationHelper({
    ingredientRepository,
    auditLogRepository,
    cashbookRepository,
    assertAccess,
    writeRoles: INGREDIENT_STOCK_WRITE_ROLES,
  });

  return {
    listIngredients,
    createIngredient,
    updateIngredient,
    listReceipts,
    createReceipt,
    updateReceipt: receiptMutation.updateReceipt,
    deleteReceipt: receiptMutation.deleteReceipt,
    listStock,
    adjustStock,
    // Dùng tạm cho chặng 3b nếu cần đọc thông tin nguyên liệu.
    resolveTargetBranch,
  };
}

export default createIngredientService;
