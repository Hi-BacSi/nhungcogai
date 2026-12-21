/**
 * services/batch.service.js — Nghiệp vụ mẻ nấu & nhập lô UC-04 (`SCR-03`).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Tạo mẻ nấu chạy trọn trong `batchRepository.withTransaction`.
 *  - Ngày nấu & hạn dùng tính theo múi giờ `Asia/Ho_Chi_Minh` (UTC+7).
 */

import { ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { assertBranchAccess } from "../lib/scope.js";

const BATCH_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const BATCH_WRITE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
const MAX_LIST_SPAN_DAYS = 366;
const DEFAULT_FROM_OFFSET_DAYS = 30;
const DEFAULT_TO_OFFSET_DAYS = 30;

const ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "product_id",
  "product_name",
  "shelf_life_days",
  "created_by_user_id",
  "created_by_name",
  "batch_code",
  "cooked_date",
  "expires_at",
  "initial_quantity",
  "remaining_quantity",
  "ingredient_cost_vnd",
  "unit_actual_cost_vnd",
  "funding_source",
  "purchase_note",
  "created_at",
  "updated_at",
]);

/** Định dạng ngày YYYY-MM-DD theo giờ Việt Nam (UTC+7). */
export function formatLocalDateYmd(date = new Date()) {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10);
}

/** Cộng/trừ số ngày lịch trên chuỗi YYYY-MM-DD (không phụ thuộc múi giờ máy chủ). */
export function addDaysToYmd(ymd, days) {
  const baseMs = Date.parse(`${ymd}T00:00:00Z`);
  const next = new Date(baseMs + days * 86400000);
  return next.toISOString().slice(0, 10);
}

/** Tính mốc hết hạn `23:59:59+07:00` của ngày `cooked_date + shelf_life_days`. */
export function computeExpiresAtIso(cookedDateYmd, shelfLifeDays) {
  const expiresDateYmd = addDaysToYmd(cookedDateYmd, shelfLifeDays);
  return `${expiresDateYmd}T23:59:59+07:00`;
}

/**
 * Kiểm tra & chuẩn hóa khoảng ngày lọc.
 * Mặc định `from = hôm nay − 30 ngày`, `to = hôm nay + 30 ngày`.
 * `from > to` hoặc vượt quá 366 ngày → `422 VAL-005`.
 */
export function normalizeDateRange(rawFrom, rawTo, now = new Date()) {
  const today = formatLocalDateYmd(now);
  const from = rawFrom || addDaysToYmd(today, -DEFAULT_FROM_OFFSET_DAYS);
  const to = rawTo || addDaysToYmd(today, DEFAULT_TO_OFFSET_DAYS);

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
 * Xác định `branch_id` cho lệnh tạo mẻ:
 *  - `BRANCH_OPS` bỏ trống → lấy chi nhánh duy nhất từ phiên;
 *  - `BRANCH_OPS` truyền chi nhánh khác → `AUTH-002`;
 *  - `ADMIN` (GLOBAL) bắt buộc truyền `branch_id` → thiếu trả `VAL-001`.
 */
function resolveCreateBranchId(authUser, rawBranchId) {
  const scope = assertBranchAccess(authUser, BATCH_WRITE_ROLES, rawBranchId ?? null);
  if (rawBranchId != null) return Number(rawBranchId);
  if (!scope.isGlobal && scope.branchIds.length === 1) return Number(scope.branchIds[0]);
  throw new AppError("VAL-001", [{ field: "branch_id", issue: "REQUIRED" }]);
}

function validateCreateNumbers({ initial_quantity, ingredient_cost_vnd }) {
  if (initial_quantity <= 0) {
    throw new AppError("VAL-003", [{ field: "initial_quantity", issue: "TOO_SMALL" }]);
  }
  if (ingredient_cost_vnd <= 0) {
    throw new AppError("VAL-003", [{ field: "ingredient_cost_vnd", issue: "TOO_SMALL" }]);
  }
  const unitActualCostVnd = Math.round(ingredient_cost_vnd / initial_quantity);
  if (unitActualCostVnd < 1) {
    throw new AppError("VAL-003", [{ field: "unit_actual_cost_vnd", issue: "TOO_SMALL" }]);
  }
  return unitActualCostVnd;
}

/**
 * Tạo service mẻ nấu.
 * @param {{ batchRepository: object }} deps
 */
export function createBatchService({ batchRepository, cashbookRepository = null }) {
  async function listBatches({ authUser, query = {} }) {
    const {
      branchId = null,
      productId = null,
      q = null,
      from: rawFrom,
      to: rawTo,
      sortBy = "cooked_date",
      sortDir = "DESC",
      fields = null,
      page = 1,
      limit = 20,
    } = query;

    const scope = assertBranchAccess(authUser, BATCH_READ_ROLES, branchId ?? null);
    const { from, to } = normalizeDateRange(rawFrom, rawTo);
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const { data, total } = await batchRepository.listBatches({
      branchIds: allowedBranchIds,
      isGlobal,
      branchId: branchId ?? null,
      productId: productId ?? null,
      q: q ?? null,
      from,
      to,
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
    };
  }

  async function createBatch({ authUser, payload }) {
    const branchId = resolveCreateBranchId(authUser, payload.branch_id);
    const todayYmd = formatLocalDateYmd();
    if (payload.cooked_date > todayYmd) {
      throw new AppError("VAL-004", [{ field: "cooked_date", issue: "FUTURE_DATE" }]);
    }

    const unitActualCostVnd = validateCreateNumbers(payload);

    return batchRepository.withTransaction(async (client) => {
      const branch = await batchRepository.findBranchById(branchId, client);
      if (!branch) throw new AppError("APP-002");
      if (branch.status !== "ACTIVE") throw new AppError("BIZ-003");

      const product = await batchRepository.findProductById(payload.product_id, client);
      if (!product) throw new AppError("APP-002");
      if (product.status !== "ACTIVE") {
        throw new AppError("VAL-001", [{ field: "product_id", issue: "INACTIVE_PRODUCT" }]);
      }

      const expiresAt = computeExpiresAtIso(payload.cooked_date, product.shelf_life_days);
      const batchCode = await batchRepository.generateBatchCode(
        branch.code,
        payload.cooked_date,
        branch.id,
        client,
      );

      const created = await batchRepository.insertBatch(
        {
          branchId: branch.id,
          productId: product.id,
          createdByUserId: authUser.id,
          batchCode,
          cookedDate: payload.cooked_date,
          expiresAt,
          initialQuantity: payload.initial_quantity,
          remainingQuantity: payload.initial_quantity,
          ingredientCostVnd: payload.ingredient_cost_vnd,
          unitActualCostVnd,
          fundingSource: payload.funding_source ?? "BRANCH_FUND",
          purchaseNote: payload.purchase_note ?? null,
        },
        client,
      );

      const fundingSource = payload.funding_source ?? "BRANCH_FUND";
      if (
        cashbookRepository?.insertCashbookEntry &&
        fundingSource === "BRANCH_FUND" &&
        Number(payload.ingredient_cost_vnd) > 0
      ) {
        await cashbookRepository.insertCashbookEntry(
          {
            branchId: branch.id,
            createdByUserId: authUser.id,
            direction: "OUT",
            paymentChannel: "CASH",
            sourceType: "BATCH_INGREDIENT",
            sourceId: created.id,
            amountVnd: Number(payload.ingredient_cost_vnd),
            note: `Chi nguyên liệu mẻ ${created.batch_code}`,
          },
          client,
        );
      }

      return {
        ...created,
        branch_code: branch.code,
        branch_name: branch.name,
        product_name: product.name,
        shelf_life_days: product.shelf_life_days,
        created_by_name: authUser.full_name ?? null,
      };
    });
  }

  return { listBatches, createBatch };
}

export default createBatchService;
