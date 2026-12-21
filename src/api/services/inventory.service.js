/**
 * services/inventory.service.js — Nghiệp vụ tồn kho tủ lạnh FEFO UC-06 (`SCR-04`).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Kiểm quyền 2 trục qua `assertBranchAccess`.
 *  - Che hoàn toàn `ingredient_cost_vnd`, `unit_actual_cost_vnd` với `SALE_CSKH` ở tầng serialize.
 *  - Ngày còn lại & trạng thái hạn tính theo ngày lịch `Asia/Ho_Chi_Minh` (UTC+7).
 */

import { ROLES } from "../config/roles.js";
import { assertBranchAccess, hasRoleOnBranch } from "../lib/scope.js";
import {
  addDaysToYmd,
  formatLocalDateYmd,
  normalizeDateRange,
} from "./batch.service.js";

const INVENTORY_READ_ROLES = [
  ROLES.ADMIN,
  ROLES.ACCOUNTANT,
  ROLES.BRANCH_OPS,
  ROLES.SALE_CSKH,
];
const COST_VIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const COST_FIELDS = ["ingredient_cost_vnd", "unit_actual_cost_vnd"];

const ALLOWED_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "product_id",
  "product_name",
  "shelf_life_days",
  "expiring_soon_days",
  "batch_code",
  "cooked_date",
  "expires_at",
  "days_remaining",
  "expiry_status",
  "initial_quantity",
  "remaining_quantity",
  "ingredient_cost_vnd",
  "unit_actual_cost_vnd",
  "funding_source",
  "purchase_note",
  "created_at",
  "updated_at",
]);

/** Chênh lệch số ngày lịch giữa ngày hết hạn và hôm nay theo giờ Việt Nam (UTC+7). */
export function computeDaysRemaining(expiresAt, now = new Date()) {
  const expiresYmd = formatLocalDateYmd(new Date(expiresAt));
  const todayYmd = formatLocalDateYmd(now);
  const expiresMs = Date.parse(`${expiresYmd}T00:00:00Z`);
  const todayMs = Date.parse(`${todayYmd}T00:00:00Z`);
  return Math.round((expiresMs - todayMs) / 86400000);
}

/**
 * Phân loại trạng thái hạn dùng:
 *  - `expires_at <= now` → `DA_QUA_HAN`;
 *  - còn `0..expiring_soon_days` ngày lịch → `SAP_HET_HAN`;
 *  - còn lại → `CON_HAN`.
 */
export function classifyExpiryStatus(expiresAt, expiringSoonDays = 2, now = new Date()) {
  if (new Date(expiresAt).getTime() <= now.getTime()) return "DA_QUA_HAN";
  const daysRemaining = computeDaysRemaining(expiresAt, now);
  if (daysRemaining <= expiringSoonDays) return "SAP_HET_HAN";
  return "CON_HAN";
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

function toBatchView(row, now, canViewCost) {
  const view = {
    ...row,
    days_remaining: computeDaysRemaining(row.expires_at, now),
    expiry_status: classifyExpiryStatus(row.expires_at, row.expiring_soon_days, now),
  };
  if (!canViewCost) {
    for (const key of COST_FIELDS) delete view[key];
  }
  return view;
}

/**
 * Tạo service tồn kho tủ lạnh FEFO.
 * @param {{ inventoryRepository: object }} deps
 */
export function createInventoryService({ inventoryRepository }) {
  async function listInventoryBatches({ authUser, query = {} }) {
    const {
      branchId = null,
      productId = null,
      statuses = null,
      includeEmpty = false,
      q = null,
      from: rawFrom,
      to: rawTo,
      sortBy = "expires_at",
      sortDir = "ASC",
      fields = null,
      page = 1,
      limit = 20,
    } = query;

    const scope = assertBranchAccess(authUser, INVENTORY_READ_ROLES, branchId ?? null);
    const { from, to } = normalizeDateRange(rawFrom, rawTo);
    const fromIso = `${from}T00:00:00+07:00`;
    const toExclusiveIso = `${addDaysToYmd(to, 1)}T00:00:00+07:00`;
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const { data, total, summary } = await inventoryRepository.listInventoryBatches({
      branchIds: allowedBranchIds,
      isGlobal,
      branchId: branchId ?? null,
      productId: productId ?? null,
      statuses,
      includeEmpty,
      q: q ?? null,
      fromIso,
      toExclusiveIso,
      sortBy,
      sortDir,
      page,
      limit,
    });

    const now = new Date();
    const views = data.map((row) =>
      toBatchView(row, now, hasRoleOnBranch(authUser, COST_VIEW_ROLES, row.branch_id)),
    );

    return {
      data: filterFields(views, fields),
      meta: {
        page,
        limit,
        total,
        total_pages: total === 0 ? 0 : Math.ceil(total / limit),
      },
      summary,
    };
  }

  return { listInventoryBatches };
}

export default createInventoryService;
