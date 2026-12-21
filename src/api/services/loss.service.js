/**
 * services/loss.service.js — Nghiệp vụ ghi nhận hao hụt & xuất không thu tiền (UC-07, v1.1).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Validate hình thức (`VAL-001`, `VAL-003`, `BIZ-010`) TRƯỚC khi mở `withTransaction`.
 *  - Bản ghi gốc là append-only (E5): điều chỉnh tạo dòng mới `adjustment_of_loss_id`,
 *    chỉ cho phép điều chỉnh bản ghi gốc (`adjustment_of_loss_id IS NULL`) và tổng
 *    `quantity` của nhóm bản ghi gốc + các dòng điều chỉnh luôn `>= 0`.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { assertBranchAccess } from "../lib/scope.js";
import {
  addDaysToYmd,
  formatLocalDateYmd,
} from "./batch.service.js";

const LOSS_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const LOSS_WRITE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
const MAX_LIST_SPAN_DAYS = 366;
const DEFAULT_FROM_OFFSET_DAYS = 30;

const REASON_CODES = new Set([
  "EXPIRED_DISPOSAL",
  "CUSTOMER_SAMPLE",
  "INTERNAL_CONSUMPTION",
  "DAMAGED_STORAGE_TRANSIT",
]);

const ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "production_batch_id",
  "batch_code",
  "product_id",
  "product_name",
  "recorded_by_user_id",
  "recorded_by_name",
  "adjustment_of_loss_id",
  "quantity",
  "reason_code",
  "unit_actual_cost_vnd",
  "total_loss_value_vnd",
  "note",
  "recorded_at",
  "created_at",
]);

function filterFields(rows, fields) {
  if (!fields || fields.length === 0) return rows;
  return rows.map((row) => {
    const out = {};
    for (const key of fields) {
      if (!ALLOWED_FIELDS.has(key)) continue;
      if (Object.prototype.hasOwnProperty.call(row, key)) out[key] = row[key];
    }
    return out;
  });
}

/**
 * Khoảng ngày mặc định cho lịch sử hao hụt: hôm nay − 30 ngày → hôm nay.
 * `from > to` hoặc vượt 366 ngày → `422 VAL-005`.
 */
export function normalizeLossDateRange(rawFrom, rawTo, now = new Date()) {
  const today = formatLocalDateYmd(now);
  const from = rawFrom || addDaysToYmd(today, -DEFAULT_FROM_OFFSET_DAYS);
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

function validateRecordPayload(payload) {
  if (!Number.isInteger(payload.production_batch_id) || payload.production_batch_id <= 0) {
    throw new AppError("VAL-001", [{ field: "production_batch_id", issue: "INVALID" }]);
  }
  if (!REASON_CODES.has(payload.reason_code)) {
    throw new AppError("VAL-001", [{ field: "reason_code", issue: "INVALID_ENUM" }]);
  }
  if (!Number.isInteger(payload.quantity) || payload.quantity <= 0) {
    throw new AppError("VAL-003", [{ field: "quantity", issue: "TOO_SMALL" }]);
  }
}

function validateAdjustPayload(payload) {
  const note = typeof payload.note === "string" ? payload.note.trim() : "";
  if (note.length === 0) {
    throw new AppError("BIZ-010", [{ field: "note", issue: "REQUIRED" }]);
  }
  if (!REASON_CODES.has(payload.reason_code)) {
    throw new AppError("VAL-001", [{ field: "reason_code", issue: "INVALID_ENUM" }]);
  }
  if (!Number.isInteger(payload.quantity) || payload.quantity === 0) {
    throw new AppError("VAL-003", [{ field: "quantity", issue: "ZERO_NOT_ALLOWED" }]);
  }
  return note;
}

/**
 * Tạo service hao hụt.
 * @param {{ lossRepository: object, auditLogRepository?: object }} deps
 */
export function createLossService({ lossRepository, auditLogRepository }) {
  async function assertBranchAccessWithAudit(
    authUser,
    allowedRoles,
    targetBranchId,
    entityId = null,
  ) {
    try {
      return assertBranchAccess(authUser, allowedRoles, targetBranchId);
    } catch (err) {
      if (err instanceof AppError && err.code === "AUTH-002") {
        await auditLogRepository?.recordAuditLog({
          actorUserId: authUser?.id ?? null,
          branchId: targetBranchId ?? null,
          actionType: AUDIT_ACTIONS.AUTH_DENIED,
          entityType: "inventory_losses",
          entityId,
        });
      }
      throw err;
    }
  }

  async function listLosses({ authUser, query = {} }) {
    const {
      branchId = null,
      reasonCode = null,
      q = null,
      from: rawFrom,
      to: rawTo,
      sortBy = "recorded_at",
      sortDir = "DESC",
      fields = null,
      page = 1,
      limit = 20,
    } = query;

    const scope = await assertBranchAccessWithAudit(
      authUser,
      LOSS_READ_ROLES,
      branchId ?? null,
    );
    const { from, to } = normalizeLossDateRange(rawFrom, rawTo);
    const fromIso = `${from}T00:00:00+07:00`;
    const toExclusiveIso = `${addDaysToYmd(to, 1)}T00:00:00+07:00`;
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const { data, total, summary } = await lossRepository.listLosses({
      branchIds: allowedBranchIds,
      isGlobal,
      branchId: branchId ?? null,
      reasonCode: reasonCode ?? null,
      q: q ?? null,
      fromIso,
      toExclusiveIso,
      sortBy,
      sortDir,
      page,
      limit,
    });

    return {
      data: filterFields(data, fields),
      meta: {
        page,
        limit,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / limit),
      },
      summary,
    };
  }

  async function recordLoss({ authUser, payload }) {
    await assertBranchAccessWithAudit(authUser, LOSS_WRITE_ROLES, null);
    validateRecordPayload(payload);

    return lossRepository.withTransaction(async (client) => {
      const batch = await lossRepository.findBatchForUpdate(payload.production_batch_id, client);
      if (!batch) throw new AppError("APP-002");
      await assertBranchAccessWithAudit(authUser, LOSS_WRITE_ROLES, batch.branch_id, batch.id);

      if (batch.remaining_quantity <= 0 || payload.quantity > batch.remaining_quantity) {
        throw new AppError("BIZ-014", [
          {
            field: "quantity",
            issue: batch.remaining_quantity <= 0 ? "BATCH_EMPTY" : "VUOT_TON_LO",
            max_available_quantity: batch.remaining_quantity,
          },
        ]);
      }

      const newRemaining = batch.remaining_quantity - payload.quantity;
      const updatedBatch = await lossRepository.updateBatchRemaining(batch.id, newRemaining, client);
      if (!updatedBatch) throw new AppError("BIZ-005");

      const created = await lossRepository.insertLoss(
        {
          branchId: batch.branch_id,
          productionBatchId: batch.id,
          productId: batch.product_id,
          recordedByUserId: authUser.id,
          adjustmentOfLossId: null,
          quantity: payload.quantity,
          reasonCode: payload.reason_code,
          unitActualCostVnd: batch.unit_actual_cost_vnd,
          note: payload.note ?? null,
        },
        client,
      );

      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: batch.branch_id,
          actionType: AUDIT_ACTIONS.INVENTORY_LOSS_RECORDED,
          entityType: "inventory_losses",
          entityId: created.id,
          afterValue: {
            batch_id: batch.id,
            batch_code: batch.batch_code,
            quantity: created.quantity,
            reason_code: created.reason_code,
            unit_actual_cost_vnd: created.unit_actual_cost_vnd,
            total_loss_value_vnd: created.total_loss_value_vnd,
            remaining_quantity_after: newRemaining,
          },
          reason: payload.note ?? null,
        },
        client,
      );

      return {
        ...created,
        batch_code: batch.batch_code,
        remaining_quantity_after: newRemaining,
        estimated_loss_value_vnd: created.total_loss_value_vnd,
      };
    });
  }

  async function adjustLoss({ authUser, lossId, payload }) {
    await assertBranchAccessWithAudit(authUser, LOSS_WRITE_ROLES, null);
    const trimmedNote = validateAdjustPayload(payload);

    return lossRepository.withTransaction(async (client) => {
      const original = await lossRepository.findLossById(lossId, client);
      if (!original) throw new AppError("APP-002");
      await assertBranchAccessWithAudit(
        authUser,
        LOSS_WRITE_ROLES,
        original.branch_id,
        original.id,
      );

      if (original.adjustment_of_loss_id != null) {
        throw new AppError("BIZ-014", [
          { field: "loss_id", issue: "CHI_DIEU_CHINH_BAN_GHI_GOC" },
        ]);
      }

      const batch = await lossRepository.findBatchForUpdate(original.production_batch_id, client);
      if (!batch) throw new AppError("APP-002");

      const currentNetQty = await lossRepository.sumLossGroupQuantity(original.id, client);
      if (currentNetQty + payload.quantity < 0) {
        throw new AppError("BIZ-014", [
          {
            field: "quantity",
            issue: "HOAN_VUOT_SO_HAO_HUT_GOC",
            max_refundable_quantity: currentNetQty,
          },
        ]);
      }

      if (payload.quantity > 0 && payload.quantity > batch.remaining_quantity) {
        throw new AppError("BIZ-014", [
          {
            field: "quantity",
            issue: "VUOT_TON_LO",
            max_available_quantity: batch.remaining_quantity,
          },
        ]);
      }
      if (
        payload.quantity < 0 &&
        batch.remaining_quantity + Math.abs(payload.quantity) > batch.initial_quantity
      ) {
        throw new AppError("BIZ-014", [
          {
            field: "quantity",
            issue: "VUOT_TON_LO_GOC",
            max_available_quantity: batch.initial_quantity - batch.remaining_quantity,
          },
        ]);
      }

      const newRemaining = batch.remaining_quantity - payload.quantity;
      const updatedBatch = await lossRepository.updateBatchRemaining(batch.id, newRemaining, client);
      if (!updatedBatch) throw new AppError("BIZ-005");

      const created = await lossRepository.insertLoss(
        {
          branchId: original.branch_id,
          productionBatchId: original.production_batch_id,
          productId: original.product_id,
          recordedByUserId: authUser.id,
          adjustmentOfLossId: original.id,
          quantity: payload.quantity,
          reasonCode: payload.reason_code,
          unitActualCostVnd: original.unit_actual_cost_vnd,
          note: trimmedNote,
        },
        client,
      );

      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: original.branch_id,
          actionType: AUDIT_ACTIONS.INVENTORY_LOSS_ADJUSTED,
          entityType: "inventory_losses",
          entityId: created.id,
          afterValue: {
            adjustment_of_loss_id: original.id,
            batch_id: batch.id,
            batch_code: original.batch_code,
            quantity: created.quantity,
            reason_code: created.reason_code,
            total_loss_value_vnd: created.total_loss_value_vnd,
            net_group_quantity: currentNetQty + payload.quantity,
            remaining_quantity_after: newRemaining,
          },
          reason: trimmedNote,
        },
        client,
      );

      return {
        ...created,
        batch_code: original.batch_code,
        adjustment_of_loss_id: original.id,
        remaining_quantity_after: newRemaining,
        estimated_loss_value_vnd: created.total_loss_value_vnd,
      };
    });
  }

  return { listLosses, recordLoss, adjustLoss };
}

export default createLossService;
