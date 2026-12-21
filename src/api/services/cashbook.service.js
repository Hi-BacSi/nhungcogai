/**
 * services/cashbook.service.js — Nghiệp vụ Sổ quỹ & Nộp tiền thu hộ (UC-31, v1.1).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Validate hình thức TRƯỚC khi mở `withTransaction`.
 *  - Chặn mọi thao tác ghi tay vào số dư quỹ (`E7` → `AUTH-002` + `AUTH_DENIED`).
 *  - `recordCodRemittance` chạy trọn trong 1 transaction (khóa `branches FOR UPDATE`,
 *    tính tổng đã thu chờ nộp theo kênh, bắt buộc ghi chú khi lệch tiền `E4`, ghi
 *    `cod_remittances` + `audit_logs.COD_REMITTANCE_RECORDED`).
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { pickFields } from "../lib/query-helpers.js";
import { assertBranchAccess, hasAnyRole } from "../lib/scope.js";
import { addDaysToYmd, formatLocalDateYmd } from "./batch.service.js";

const CASHBOOK_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const COD_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS, ROLES.SHIPPER];
const COD_BROAD_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const PAYMENT_CHANNELS = new Set(["CASH", "BANK_TRANSFER"]);
const MAX_LIST_SPAN_DAYS = 366;
const DEFAULT_COD_OFFSET_DAYS = 30;

export const CASHBOOK_ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "created_by_user_id",
  "created_by_name",
  "direction",
  "payment_channel",
  "source_type",
  "source_id",
  "amount_vnd",
  "occurred_at",
  "note",
  "created_at",
]);

export const COD_ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "shipper_user_id",
  "shipper_name",
  "recorded_by_user_id",
  "recorded_by_name",
  "payment_channel",
  "expected_amount_vnd",
  "remitted_amount_vnd",
  "variance_vnd",
  "note",
  "remitted_at",
  "created_at",
]);

/**
 * Chuẩn hóa khoảng ngày lọc sổ quỹ / nộp thu hộ.
 *  - `month_start` (mặc định `/api/cashbook/*`): đầu tháng hiện tại → hôm nay.
 *  - `last_30_days` (mặc định `/api/cod-remittances`): hôm nay − 30 ngày → hôm nay.
 * `from > to` hoặc vượt quá 366 ngày → `422 VAL-005`.
 */
export function normalizeCashbookDateRange(
  rawFrom,
  rawTo,
  { defaultMode = "month_start", now = new Date() } = {},
) {
  const today = formatLocalDateYmd(now);
  let defaultFrom;
  if (defaultMode === "last_30_days") {
    defaultFrom = addDaysToYmd(today, -DEFAULT_COD_OFFSET_DAYS);
  } else {
    defaultFrom = `${today.slice(0, 7)}-01`;
  }
  const from = rawFrom || defaultFrom;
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

/** Đổi khoảng ngày `YYYY-MM-DD` (giờ Việt Nam UTC+7) sang mốc timestamptz nửa mở `[from, toExclusive)`. */
function toVnDayBounds(from, to) {
  return {
    fromIso: `${from}T00:00:00+07:00`,
    toExclusiveIso: `${addDaysToYmd(to, 1)}T00:00:00+07:00`,
  };
}

function validateCodRemittancePayload(payload) {
  if (!PAYMENT_CHANNELS.has(payload?.payment_channel)) {
    throw new AppError("VAL-001", [{ field: "payment_channel", issue: "INVALID_ENUM" }]);
  }
  if (!Number.isInteger(payload?.remitted_amount_vnd) || payload.remitted_amount_vnd <= 0) {
    throw new AppError("VAL-003", [{ field: "remitted_amount_vnd", issue: "TOO_SMALL" }]);
  }
}

/**
 * Tạo service sổ quỹ & nộp tiền thu hộ (UC-31).
 * @param {{ cashbookRepository: object, auditLogRepository?: object | null }} deps
 */
export function createCashbookService({ cashbookRepository, auditLogRepository = null }) {
  /** Ghi `AUTH_DENIED` ngoài transaction để không mất dấu khi rollback. */
  async function recordAuthDenied({ authUser, branchId = null, entityType, entityId = null, reason }) {
    if (!auditLogRepository?.recordAuditLog) return;
    try {
      await auditLogRepository.recordAuditLog(
        {
          actorUserId: authUser?.id ?? null,
          branchId,
          actionType: AUDIT_ACTIONS.AUTH_DENIED,
          entityType,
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
    entityType,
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
          entityType,
          entityId,
          reason,
        });
      }
      throw err;
    }
  }

  async function getSummary({ authUser, query = {} }) {
    const {
      branchId = null,
      from: rawFrom,
      to: rawTo,
    } = query;

    const scope = await assertAccessWithAudit(
      authUser,
      CASHBOOK_READ_ROLES,
      branchId ?? null,
      "cashbook_entries",
    );
    const { from, to } = normalizeCashbookDateRange(rawFrom, rawTo, {
      defaultMode: "month_start",
    });
    const { fromIso, toExclusiveIso } = toVnDayBounds(from, to);
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const res = await cashbookRepository.getCashbookSummary({
      branchIds: allowedBranchIds,
      isGlobal,
      branchId: branchId ?? null,
      fromIso,
      toExclusiveIso,
    });

    return {
      period: { from, to },
      branch_code: res.branch_code ?? null,
      balances: res.balances,
      period_totals: res.period_totals,
      latest_remittance_variance_vnd: res.latest_remittance_variance_vnd ?? 0,
    };
  }

  async function listEntries({ authUser, query = {} }) {
    const {
      branchId = null,
      direction = null,
      paymentChannel = null,
      sourceType = null,
      from: rawFrom,
      to: rawTo,
      sortBy = "occurred_at",
      sortDir = "DESC",
      fields = null,
      page = 1,
      limit = 20,
    } = query;

    const scope = await assertAccessWithAudit(
      authUser,
      CASHBOOK_READ_ROLES,
      branchId ?? null,
      "cashbook_entries",
    );
    const { from, to } = normalizeCashbookDateRange(rawFrom, rawTo, {
      defaultMode: "month_start",
    });
    const { fromIso, toExclusiveIso } = toVnDayBounds(from, to);
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const { data, total } = await cashbookRepository.listCashbookEntries({
      branchIds: allowedBranchIds,
      isGlobal,
      branchId: branchId ?? null,
      direction: direction ?? null,
      paymentChannel: paymentChannel ?? null,
      sourceType: sourceType ?? null,
      fromIso,
      toExclusiveIso,
      sortBy,
      sortDir,
      page,
      limit,
    });

    return {
      data: pickFields(data, fields, CASHBOOK_ALLOWED_FIELDS),
      meta: {
        page,
        limit,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async function resolvePendingCodMap({
    authUser,
    hasBroadAccess,
    branchId,
    scope,
    effectiveShipperUserId,
  }) {
    const EMPTY = { CASH: 0, BANK_TRANSFER: 0, total_vnd: 0 };
    if (!cashbookRepository.getShipperPendingCodByChannel) return EMPTY;

    let targetBranchId = branchId ?? null;
    if (targetBranchId == null && !scope.isGlobal && scope.branchIds?.length === 1) {
      targetBranchId = Number(scope.branchIds[0]);
    }
    const targetShipperId = hasBroadAccess ? effectiveShipperUserId : Number(authUser.id);
    if (targetBranchId == null || targetShipperId == null) return EMPTY;

    return cashbookRepository.getShipperPendingCodByChannel({
      branchId: Number(targetBranchId),
      shipperUserId: Number(targetShipperId),
    });
  }

  async function resolveCodListShipperFilter({ authUser, hasBroadAccess, shipperUserId, branchId }) {
    if (hasBroadAccess) return shipperUserId ?? null;
    if (shipperUserId != null && String(shipperUserId) !== String(authUser.id)) {
      await recordAuthDenied({
        authUser,
        branchId: branchId ?? null,
        entityType: "cod_remittances",
        reason: "Shipper cố xem phiếu nộp thu hộ của shipper khác (E8)",
      });
      throw new AppError("AUTH-002");
    }
    return Number(authUser.id);
  }

  async function listCodRemittances({ authUser, query = {} }) {
    const {
      branchId = null,
      shipperUserId = null,
      paymentChannel = null,
      from: rawFrom,
      to: rawTo,
      sortBy = "remitted_at",
      sortDir = "DESC",
      fields = null,
      page = 1,
      limit = 20,
    } = query;

    const scope = await assertAccessWithAudit(
      authUser,
      COD_READ_ROLES,
      branchId ?? null,
      "cod_remittances",
    );
    const hasBroadAccess = hasAnyRole(authUser, COD_BROAD_ROLES);
    const effectiveShipperUserId = await resolveCodListShipperFilter({
      authUser,
      hasBroadAccess,
      shipperUserId,
      branchId,
    });
    const { from, to } = normalizeCashbookDateRange(rawFrom, rawTo, {
      defaultMode: "last_30_days",
    });
    const { fromIso, toExclusiveIso } = toVnDayBounds(from, to);
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const [{ data, total, summary }, pending_by_channel] = await Promise.all([
      cashbookRepository.listCodRemittances({
        branchIds: allowedBranchIds,
        isGlobal,
        branchId: branchId ?? null,
        shipperUserId: effectiveShipperUserId,
        paymentChannel: paymentChannel ?? null,
        fromIso,
        toExclusiveIso,
        sortBy,
        sortDir,
        page,
        limit,
      }),
      resolvePendingCodMap({
        authUser,
        hasBroadAccess,
        branchId,
        scope,
        effectiveShipperUserId,
      }),
    ]);

    return {
      data: pickFields(data, fields, COD_ALLOWED_FIELDS),
      meta: {
        page,
        limit,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / limit),
      },
      summary: {
        ...summary,
        pending_by_channel,
      },
    };
  }

  /** Xác định `(branchId, shipperUserId)` hợp lệ theo chức vụ trước khi mở transaction. */
  async function resolveCodSubmissionTarget(authUser, payload) {
    const isAdmin = hasAnyRole(authUser, [ROLES.ADMIN]);
    if (isAdmin) {
      if (payload.branch_id == null) {
        throw new AppError("VAL-001", [{ field: "branch_id", issue: "REQUIRED" }]);
      }
      return {
        branchId: Number(payload.branch_id),
        shipperUserId:
          payload.shipper_user_id != null ? Number(payload.shipper_user_id) : Number(authUser.id),
      };
    }

    if (
      payload.shipper_user_id != null &&
      String(payload.shipper_user_id) !== String(authUser.id)
    ) {
      await recordAuthDenied({
        authUser,
        branchId: payload.branch_id ?? null,
        entityType: "cod_remittances",
        reason: "Shipper cố nộp thu hộ cho shipper khác",
      });
      throw new AppError("AUTH-002");
    }

    const scope = await assertAccessWithAudit(
      authUser,
      [ROLES.SHIPPER],
      payload.branch_id ?? null,
      "cod_remittances",
      null,
      "Shipper nộp tiền thu hộ ngoài chi nhánh làm việc (E5)",
    );
    if (payload.branch_id != null) {
      return { branchId: Number(payload.branch_id), shipperUserId: Number(authUser.id) };
    }
    if (!scope.isGlobal && scope.branchIds.length === 1) {
      return { branchId: Number(scope.branchIds[0]), shipperUserId: Number(authUser.id) };
    }
    throw new AppError("VAL-001", [{ field: "branch_id", issue: "REQUIRED" }]);
  }

  async function assertNoRecentDuplicateCodRemittance({ branchId, shipperUserId, payload, client }) {
    if (!cashbookRepository.findRecentDuplicateCodRemittance) return;
    const duplicate = await cashbookRepository.findRecentDuplicateCodRemittance(
      {
        branchId,
        shipperUserId,
        paymentChannel: payload.payment_channel,
        remittedAmountVnd: payload.remitted_amount_vnd,
      },
      client,
    );
    if (duplicate) {
      throw new AppError("BIZ-015", [
        {
          field: "remitted_amount_vnd",
          issue: "DUPLICATE_REMITTANCE",
          duplicate_id: duplicate.id,
        },
      ]);
    }
  }

  async function recordCodRemittance({ authUser, payload }) {
    if (!hasAnyRole(authUser, [ROLES.ADMIN, ROLES.SHIPPER])) {
      await recordAuthDenied({
        authUser,
        branchId: payload?.branch_id ?? null,
        entityType: "cod_remittances",
        reason: "Chức vụ không được ghi nhận nộp tiền thu hộ",
      });
      throw new AppError("AUTH-002");
    }

    validateCodRemittancePayload(payload);
    const { branchId, shipperUserId } = await resolveCodSubmissionTarget(authUser, payload);
    const trimmedNote = typeof payload.note === "string" ? payload.note.trim() : "";

    return cashbookRepository.withTransaction(async (client) => {
      const branch = await cashbookRepository.findBranchById(branchId, client, { forUpdate: true });
      if (!branch) throw new AppError("APP-002");
      await assertNoRecentDuplicateCodRemittance({
        branchId: branch.id,
        shipperUserId,
        payload,
        client,
      });

      const pending = await cashbookRepository.getShipperPendingCodByChannel(
        { branchId: branch.id, shipperUserId },
        client,
      );
      const expectedAmountVnd = pending[payload.payment_channel] ?? 0;
      const varianceVnd = payload.remitted_amount_vnd - expectedAmountVnd;
      if (varianceVnd !== 0 && trimmedNote.length === 0) {
        throw new AppError("BIZ-010", [
          {
            field: "note",
            issue: "VARIANCE_NOTE_REQUIRED",
            expected_amount_vnd: expectedAmountVnd,
            variance_vnd: varianceVnd,
          },
        ]);
      }

      const created = await cashbookRepository.insertCodRemittance(
        {
          branchId: branch.id,
          shipperUserId,
          recordedByUserId: authUser.id,
          paymentChannel: payload.payment_channel,
          expectedAmountVnd,
          remittedAmountVnd: payload.remitted_amount_vnd,
          note: trimmedNote || null,
        },
        client,
      );
      await auditLogRepository?.recordAuditLog(
        {
          actorUserId: authUser.id,
          branchId: branch.id,
          actionType: AUDIT_ACTIONS.COD_REMITTANCE_RECORDED,
          entityType: "cod_remittances",
          entityId: created.id,
          afterValue: {
            shipper_user_id: shipperUserId,
            payment_channel: created.payment_channel,
            expected_amount_vnd: expectedAmountVnd,
            remitted_amount_vnd: created.remitted_amount_vnd,
            variance_vnd: created.variance_vnd ?? varianceVnd,
          },
          reason: trimmedNote || null,
        },
        client,
      );
      return {
        ...created,
        branch_code: branch.code,
        expected_amount_vnd: expectedAmountVnd,
        variance_vnd: created.variance_vnd ?? varianceVnd,
      };
    });
  }

  /** Chặn mọi yêu cầu sửa tay số dư quỹ (`E7` → ghi `AUTH_DENIED` + ném `AUTH-002`). */
  async function rejectManualBalanceEdit({
    authUser,
    targetBranchId = null,
    reason = "Từ chối sửa trực tiếp số dư sổ quỹ (E7)",
  }) {
    await recordAuthDenied({
      authUser,
      branchId: targetBranchId,
      entityType: "cashbook_entries",
      entityId: null,
      reason,
    });
    throw new AppError("AUTH-002");
  }

  return {
    getSummary,
    listEntries,
    listCodRemittances,
    recordCodRemittance,
    rejectManualBalanceEdit,
  };
}

export default createCashbookService;
