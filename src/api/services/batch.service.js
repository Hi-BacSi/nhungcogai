/**
 * services/batch.service.js — Nghiệp vụ mẻ nấu & nhập lô UC-04 (`SCR-03`, v1.7 RECIPE FIFO).
 *
 * Ranh giới:
 *  - Không biết HTTP; chỉ ném `AppError(code, details)` để `loi.js` dịch.
 *  - Tạo mẻ nấu chạy trọn trong `batchRepository.withTransaction`.
 *  - Chế độ `MANUAL` giữ nguyên luồng cũ (ghi `cashbook_entries` `BATCH_INGREDIENT`).
 *  - Chế độ `RECIPE` trừ FIFO từng lô `FOR UPDATE`, ghi `production_batch_ingredients` +
 *    `ingredient_stock_movements` (`ISSUE_BATCH`), **không** ghi thêm `cashbook_entries`.
 */

import { ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { addDaysToYmd, formatLocalDateYmd } from "../lib/date-vn.js";
import { pickFields } from "../lib/query-helpers.js";
import { assertBranchAccess } from "../lib/scope.js";

export { addDaysToYmd, formatLocalDateYmd };

const BATCH_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const BATCH_WRITE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
const BATCH_PREVIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const MAX_LIST_SPAN_DAYS = 366;
const DEFAULT_FROM_OFFSET_DAYS = 30;
const DEFAULT_TO_OFFSET_DAYS = 30;

const ALLOWED_FIELDS = new Set([
  "id", "branch_id", "branch_code", "branch_name", "product_id", "product_name",
  "shelf_life_days", "created_by_user_id", "created_by_name", "batch_code",
  "cooked_date", "expires_at", "initial_quantity", "remaining_quantity",
  "ingredient_cost_vnd", "unit_actual_cost_vnd", "funding_source", "purchase_note",
  "recipe_id", "ingredient_cost_source", "ingredients", "created_at", "updated_at",
]);

function round3(value) {
  return Math.round(Number(value) * 1000) / 1000;
}

/** Tính mốc hết hạn `23:59:59+07:00` của ngày `cooked_date + shelf_life_days`. */
export function computeExpiresAtIso(cookedDateYmd, shelfLifeDays) {
  const expiresDateYmd = addDaysToYmd(cookedDateYmd, shelfLifeDays);
  return `${expiresDateYmd}T23:59:59+07:00`;
}

/** Kiểm tra & chuẩn hóa khoảng ngày lọc (mặc định hôm nay ± 30 ngày). */
export function normalizeDateRange(rawFrom, rawTo, now = new Date()) {
  const today = formatLocalDateYmd(now);
  const from = rawFrom || addDaysToYmd(today, -DEFAULT_FROM_OFFSET_DAYS);
  const to = rawTo || addDaysToYmd(today, DEFAULT_TO_OFFSET_DAYS);

  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    throw new AppError("VAL-005", [{ field: "from", issue: "INVALID_RANGE" }]);
  }
  if (Math.round((toMs - fromMs) / 86400000) > MAX_LIST_SPAN_DAYS) {
    throw new AppError("VAL-005", [{ field: "to", issue: "RANGE_TOO_LONG" }]);
  }
  return { from, to };
}

function resolveBranchId(authUser, roles, rawBranchId) {
  const scope = assertBranchAccess(authUser, roles, rawBranchId ?? null);
  if (rawBranchId != null) return Number(rawBranchId);
  if (!scope.isGlobal && scope.branchIds.length === 1) return Number(scope.branchIds[0]);
  throw new AppError("VAL-001", [{ field: "branch_id", issue: "REQUIRED" }]);
}

function validateManualNumbers({ initial_quantity, ingredient_cost_vnd }) {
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

function buildPreviewLines(recipe, initialQuantity, onHandMap, overrides = []) {
  const ratio = initialQuantity / recipe.standard_output_quantity;
  const overrideMap = new Map(
    (overrides ?? []).map((item) => [Number(item.ingredient_id), Number(item.quantity)]),
  );
  return (recipe.items ?? []).map((item) => {
    const igId = Number(item.ingredient_id);
    const suggested = round3(Number(item.quantity_per_batch) * ratio);
    const quantity = overrideMap.has(igId) ? round3(overrideMap.get(igId)) : suggested;
    const onHand = round3(onHandMap.get(igId) ?? 0);
    return {
      ingredient_id: igId,
      ingredient_code: item.ingredient_code,
      ingredient_name: item.ingredient_name,
      unit: item.unit,
      quantity_per_batch: Number(item.quantity_per_batch),
      suggested_quantity: suggested,
      quantity,
      on_hand: onHand,
      sufficient: quantity <= onHand + 0.0005,
    };
  });
}

function validateRecipeLines(lines) {
  if (!lines.length) {
    throw new AppError("BIZ-026", [{ field: "ingredient_usage", issue: "DINH_MUC_RONG" }]);
  }
  const seen = new Set();
  for (const line of lines) {
    if (!Number.isInteger(line.ingredientId) || line.ingredientId <= 0) {
      throw new AppError("VAL-001", [{ field: "ingredient_usage", issue: "INVALID" }]);
    }
    if (seen.has(line.ingredientId)) {
      throw new AppError("BIZ-026", [{ field: "ingredient_usage", issue: "TRUNG_NGUYEN_LIEU" }]);
    }
    seen.add(line.ingredientId);
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      throw new AppError("VAL-003", [{ field: "ingredient_usage", issue: "TOO_SMALL" }]);
    }
  }
}

function buildRecipeLinesFromPayload(recipe, payload) {
  const nameMap = new Map(
    (recipe.items ?? []).map((it) => [Number(it.ingredient_id), it.ingredient_name ?? null]),
  );
  const usage = Array.isArray(payload.ingredient_usage) && payload.ingredient_usage.length
    ? payload.ingredient_usage
    : (recipe.items ?? []).map((it) => ({
        ingredient_id: it.ingredient_id,
        ingredient_name: it.ingredient_name,
        quantity: round3(Number(it.quantity_per_batch) * (payload.initial_quantity / recipe.standard_output_quantity)),
      }));
  const lines = usage.map((it) => ({
    ingredientId: Number(it.ingredient_id),
    ingredientName: it.ingredient_name ?? nameMap.get(Number(it.ingredient_id)) ?? null,
    quantity: round3(it.quantity),
  }));
  validateRecipeLines(lines);
  return lines;
}

async function consumeRecipeInventory({ batchRepository, branchId, lines }, client) {
  const ingredientIds = [...new Set(lines.map((line) => line.ingredientId))].sort((a, b) => a - b);
  const allLots = await batchRepository.findReceiptsForUpdateByIngredients(
    { branchId, ingredientIds },
    client,
  );
  const lotsByIngredient = new Map();
  for (const lot of allLots) {
    const key = Number(lot.ingredient_id);
    if (!lotsByIngredient.has(key)) lotsByIngredient.set(key, []);
    lotsByIngredient.get(key).push(lot);
  }

  const lotPlan = [];
  const shortages = [];
  for (const line of lines) {
    const lots = lotsByIngredient.get(line.ingredientId) ?? [];
    const onHand = round3(lots.reduce((sum, lot) => sum + lot.remaining_quantity, 0));
    if (onHand + 0.0005 < line.quantity) {
      shortages.push({
        ingredient_id: line.ingredientId,
        ingredient_name: line.ingredientName,
        on_hand: onHand,
        required: line.quantity,
        shortage: round3(line.quantity - onHand),
      });
      continue;
    }
    let remain = line.quantity;
    const takes = [];
    for (const lot of lots) {
      if (remain <= 0.0005) break;
      const take = round3(Math.min(lot.remaining_quantity, remain));
      if (take <= 0) continue;
      remain = round3(remain - take);
      takes.push({
        receiptId: lot.id,
        receiptCode: lot.receipt_code,
        receivedDate: lot.received_date,
        quantityUsed: take,
        unitCostVnd: lot.unit_cost_vnd,
        totalCostVnd: Math.max(1, Math.round(take * lot.unit_cost_vnd)),
        newRemaining: round3(lot.remaining_quantity - take),
      });
    }
    lotPlan.push({ ingredientId: line.ingredientId, takes });
  }
  if (shortages.length > 0) {
    throw new AppError("BIZ-024", shortages);
  }
  return lotPlan;
}

/** Tạo service mẻ nấu. */
export function createBatchService({ batchRepository, cashbookRepository = null }) {
  async function listBatches({ authUser, query = {} }) {
    const {
      branchId = null, productId = null, q = null, from: rawFrom, to: rawTo,
      sortBy = "cooked_date", sortDir = "DESC", fields = null, page = 1, limit = 20,
    } = query;

    const scope = assertBranchAccess(authUser, BATCH_READ_ROLES, branchId ?? null);
    const { from, to } = normalizeDateRange(rawFrom, rawTo);
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;

    const { data, total } = await batchRepository.listBatches({
      branchIds: allowedBranchIds, isGlobal, branchId: branchId ?? null,
      productId: productId ?? null, q: q ?? null, from, to, sortBy, sortDir, page, limit,
    });

    return {
      data: pickFields(data, fields, ALLOWED_FIELDS),
      meta: { page, limit, total, total_pages: total === 0 ? 0 : Math.ceil(total / limit) },
    };
  }

  async function recipePreview({ authUser, payload }) {
    const branchId = resolveBranchId(authUser, BATCH_PREVIEW_ROLES, payload.branch_id);
    if (!Number.isInteger(payload.initial_quantity) || payload.initial_quantity <= 0) {
      throw new AppError("VAL-003", [{ field: "initial_quantity", issue: "TOO_SMALL" }]);
    }
    const branch = await batchRepository.findBranchById(branchId);
    if (!branch) throw new AppError("APP-002");
    if (branch.status !== "ACTIVE") throw new AppError("BIZ-003");
    const product = await batchRepository.findProductById(payload.product_id);
    if (!product) throw new AppError("APP-002");
    const recipe = await batchRepository.findActiveRecipe(branchId, product.id, {});
    if (!recipe || !(recipe.items ?? []).length) {
      throw new AppError("BIZ-026", [{ field: "product_id", issue: "CHUA_CO_DINH_MUC" }]);
    }
    const ids = recipe.items.map((it) => Number(it.ingredient_id));
    const onHandMap = await batchRepository.getOnHandByIngredients(branchId, ids);
    const lines = buildPreviewLines(recipe, payload.initial_quantity, onHandMap, payload.overrides);
    const ratio = payload.initial_quantity / recipe.standard_output_quantity;
    return {
      recipe_id: Number(recipe.id),
      recipe_name: recipe.name,
      standard_output_quantity: Number(recipe.standard_output_quantity),
      ratio: Math.round(ratio * 10000) / 10000,
      lines,
    };
  }

  async function createBatch({ authUser, payload }) {
    const branchId = resolveBranchId(authUser, BATCH_WRITE_ROLES, payload.branch_id);
    const todayYmd = formatLocalDateYmd();
    if (payload.cooked_date > todayYmd) {
      throw new AppError("VAL-004", [{ field: "cooked_date", issue: "FUTURE_DATE" }]);
    }
    if (payload.initial_quantity <= 0) {
      throw new AppError("VAL-003", [{ field: "initial_quantity", issue: "TOO_SMALL" }]);
    }
    const costSource = payload.ingredient_cost_source ?? "MANUAL";
    if (costSource !== "RECIPE") {
      validateManualNumbers(payload);
      return createManualBatch({ authUser, payload, branchId });
    }
    return createRecipeBatch({ authUser, payload, branchId });
  }

  async function createManualBatch({ authUser, payload, branchId }) {
    const unitActualCostVnd = validateManualNumbers(payload);
    return batchRepository.withTransaction(async (client) => {
      const { branch, product } = await loadBranchAndProduct(batchRepository, branchId, payload.product_id, client);
      const created = await insertPreparedBatch({
        batchRepository, authUser, branch, product, payload, client,
        ingredientCostVnd: payload.ingredient_cost_vnd,
        unitActualCostVnd,
        fundingSource: payload.funding_source ?? "BRANCH_FUND",
        recipeId: null,
        ingredientCostSource: "MANUAL",
      });
      const fundingSource = payload.funding_source ?? "BRANCH_FUND";
      if (cashbookRepository?.insertCashbookEntry && fundingSource === "BRANCH_FUND" && Number(payload.ingredient_cost_vnd) > 0) {
        await cashbookRepository.insertCashbookEntry(
          {
            branchId: branch.id, createdByUserId: authUser.id, direction: "OUT",
            paymentChannel: "CASH", sourceType: "BATCH_INGREDIENT", sourceId: created.id,
            amountVnd: Number(payload.ingredient_cost_vnd),
            note: `Chi nguyên liệu mẻ ${created.batch_code}`,
          },
          client,
        );
      }
      return decorateBatch(created, branch, product, authUser);
    });
  }

  async function createRecipeBatch({ authUser, payload, branchId }) {
    return batchRepository.withTransaction(async (client) => {
      const { branch, product } = await loadBranchAndProduct(batchRepository, branchId, payload.product_id, client);
      const recipe = await batchRepository.findActiveRecipe(branchId, product.id, { recipeId: payload.recipe_id ?? null }, client);
      if (!recipe || !(recipe.items ?? []).length) {
        throw new AppError("BIZ-026", [{ field: "product_id", issue: "CHUA_CO_DINH_MUC" }]);
      }
      const lines = buildRecipeLinesFromPayload(recipe, payload);
      const lotPlan = await consumeRecipeInventory(
        { batchRepository, branchId: branch.id, lines }, client,
      );
      const totalCost = lotPlan
        .flatMap((plan) => plan.takes)
        .reduce((sum, take) => sum + take.totalCostVnd, 0);
      const unitActualCostVnd = Math.round(totalCost / payload.initial_quantity);
      if (unitActualCostVnd < 1) {
        throw new AppError("VAL-003", [{ field: "ingredient_cost_vnd", issue: "TOO_SMALL" }]);
      }
      const created = await insertPreparedBatch({
        batchRepository, authUser, branch, product, payload, client,
        ingredientCostVnd: totalCost, unitActualCostVnd,
        fundingSource: "INGREDIENT_STOCK", recipeId: recipe.id, ingredientCostSource: "RECIPE",
      });
      const ingredients = await persistRecipeConsumption({
        batchRepository, authUser, branchId: branch.id, recipeId: recipe.id, batchId: created.id, lotPlan,
      }, client);
      return decorateBatch(created, branch, product, authUser, ingredients);
    });
  }

  async function loadBranchAndProduct(batchRepository, branchId, productId, client) {
    const branch = await batchRepository.findBranchById(branchId, client);
    if (!branch) throw new AppError("APP-002");
    if (branch.status !== "ACTIVE") throw new AppError("BIZ-003");
    const product = await batchRepository.findProductById(productId, client);
    if (!product) throw new AppError("APP-002");
    if (product.status !== "ACTIVE") {
      throw new AppError("VAL-001", [{ field: "product_id", issue: "INACTIVE_PRODUCT" }]);
    }
    return { branch, product };
  }

  async function insertPreparedBatch({
    batchRepository, authUser, branch, product, payload, client,
    ingredientCostVnd, unitActualCostVnd, fundingSource, recipeId, ingredientCostSource,
  }) {
    const expiresAt = computeExpiresAtIso(payload.cooked_date, product.shelf_life_days);
    const batchCode = await batchRepository.generateBatchCode(branch.code, payload.cooked_date, branch.id, client);
    return batchRepository.insertBatch(
      {
        branchId: branch.id, productId: product.id, createdByUserId: authUser.id, batchCode,
        cookedDate: payload.cooked_date, expiresAt, initialQuantity: payload.initial_quantity,
        remainingQuantity: payload.initial_quantity, ingredientCostVnd, unitActualCostVnd,
        fundingSource, purchaseNote: payload.purchase_note ?? null,
        recipeId, ingredientCostSource,
      },
      client,
    );
  }

  async function persistRecipeConsumption(
    { batchRepository, authUser, branchId, recipeId, batchId, lotPlan }, client,
  ) {
    const updates = [];
    const snapshots = [];
    const movements = [];
    for (const plan of lotPlan) {
      for (const take of plan.takes) {
        updates.push({ id: take.receiptId, remainingQuantity: take.newRemaining });
        snapshots.push({
          productionBatchId: batchId, ingredientId: plan.ingredientId,
          ingredientReceiptId: take.receiptId, recipeId, quantityUsed: take.quantityUsed,
          unitCostVnd: take.unitCostVnd, totalCostVnd: take.totalCostVnd,
        });
        movements.push({
          branchId, ingredientId: plan.ingredientId, ingredientReceiptId: take.receiptId,
          productionBatchId: batchId, createdByUserId: authUser.id, movementType: "ISSUE_BATCH",
          quantityDelta: -take.quantityUsed, unitCostVnd: take.unitCostVnd,
          totalValueVnd: take.totalCostVnd, reasonCode: null,
          note: `Xuất kho nguyên liệu cho mẻ #${batchId} (FIFO lô ${take.receiptCode})`,
        });
      }
    }
    await batchRepository.updateReceiptRemainingBatch(updates, client);
    const insertedSnapshots = await batchRepository.insertBatchIngredients(snapshots, client);
    await batchRepository.insertStockMovements(movements, client);
    return insertedSnapshots;
  }

  function decorateBatch(created, branch, product, authUser, ingredients = []) {
    return {
      ...created,
      branch_code: branch.code,
      branch_name: branch.name,
      product_name: product.name,
      shelf_life_days: product.shelf_life_days,
      created_by_name: authUser.full_name ?? null,
      ingredients,
    };
  }

  return { listBatches, recipePreview, createBatch };
}

export default createBatchService;
