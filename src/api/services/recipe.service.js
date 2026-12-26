/**
 * services/recipe.service.js — Nghiệp vụ Định mức công thức theo chi nhánh (UC-39, SCR-20).
 *
 * Ranh giới 3 lớp: không biết HTTP; chỉ nhận dữ liệu thuần và ném `AppError`.
 * Quyền (docs/phan-quyen.md Mục 2.17 & 3.3/3.5):
 *  - ADMIN: toàn quyền mọi chi nhánh, tạo/sửa định mức.
 *  - BRANCH_OPS & ACCOUNTANT: chỉ xem định mức đúng chi nhánh được gán; cố tạo/sửa hoặc
 *    xem chéo chi nhánh đều bị `403 AUTH-002` + `audit_logs.AUTH_DENIED`.
 *  - SALE_CSKH & SHIPPER: chặn hoàn toàn `AUTH-002`.
 *  - 5A: sửa trực tiếp định mức đang dùng; mẻ cũ giữ snapshot `production_batch_ingredients`.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";
import { assertBranchAccess } from "../lib/scope.js";

export const RECIPE_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
export const RECIPE_WRITE_ROLES = [ROLES.ADMIN];
export const DEFAULT_STANDARD_OUTPUT = 63;

function normalizeName(raw) {
  const text = String(raw ?? "").trim();
  if (!text) throw new AppError("VAL-001", [{ field: "name", issue: "THIEU_TRUONG" }]);
  if (text.length > 150) throw new AppError("VAL-001", [{ field: "name", issue: "QUA_DAI" }]);
  return text;
}

function normalizePositiveInt(value, field) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError("VAL-003", [{ field, issue: "TOO_SMALL" }]);
  }
  return num;
}

function normalizePositiveQuantity(value, field) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new AppError("VAL-003", [{ field, issue: "TOO_SMALL" }]);
  }
  return Math.round(num * 1000) / 1000;
}

function normalizeItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new AppError("BIZ-026", [{ field: "items", issue: "DINH_MUC_KHONG_HOP_LE" }]);
  }
  const seen = new Set();
  return rawItems.map((item, index) => {
    const ingredientId = Number(item?.ingredient_id);
    if (!Number.isInteger(ingredientId) || ingredientId <= 0) {
      throw new AppError("VAL-001", [{ field: `items.${index}.ingredient_id`, issue: "INVALID" }]);
    }
    if (seen.has(ingredientId)) {
      throw new AppError("BIZ-026", [{ field: `items.${index}.ingredient_id`, issue: "TRUNG_NGUYEN_LIEU" }]);
    }
    seen.add(ingredientId);
    const quantityPerBatch = normalizePositiveQuantity(
      item?.quantity_per_batch,
      `items.${index}.quantity_per_batch`,
    );
    return { ingredientId, quantityPerBatch };
  });
}

/**
 * Tạo service định mức công thức (UC-39).
 * @param {{ recipeRepository: object, auditLogRepository?: object | null }} deps
 */
export function createRecipeService({ recipeRepository, auditLogRepository = null }) {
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

  async function listRecipes({ authUser, query = {} }) {
    const branchId = query.branchId ?? null;
    const scope = await assertAccess(authUser, RECIPE_READ_ROLES, branchId, "product_recipes");
    const isGlobal = branchId == null && scope.isGlobal;
    const allowedBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { data, total } = await recipeRepository.listRecipes({
      branchId,
      isGlobal,
      branchIds: allowedBranchIds,
      productId: query.productId ?? null,
      isActive: query.isActive ?? null,
      page,
      limit,
    });
    return {
      data,
      meta: { page, limit, total, total_pages: total === 0 ? 0 : Math.ceil(total / limit) },
    };
  }

  async function getRecipeById({ authUser, recipeId }) {
    await assertAccess(authUser, RECIPE_READ_ROLES, null, "product_recipes", recipeId);
    const recipe = await recipeRepository.findRecipeById(recipeId);
    if (!recipe) throw new AppError("APP-002");
    await assertAccess(authUser, RECIPE_READ_ROLES, recipe.branch_id, "product_recipes", recipe.id);
    return { recipe, items: recipe.items };
  }

  async function assertIngredientsExist(items, client) {
    const ids = [...new Set(items.map((it) => it.ingredientId))];
    const found = await recipeRepository.findIngredientsByIds(ids, client);
    if (found.length !== ids.length) {
      throw new AppError("APP-002", [{ field: "items", issue: "KHONG_TIM_NGUYEN_LIEU" }]);
    }
  }

  async function createRecipe({ authUser, payload }) {
    const branchId = Number(payload?.branch_id);
    if (!Number.isInteger(branchId) || branchId <= 0) {
      throw new AppError("VAL-001", [{ field: "branch_id", issue: "THIEU_TRUONG" }]);
    }
    await assertAccess(authUser, RECIPE_WRITE_ROLES, branchId, "product_recipes");
    const productId = Number(payload?.product_id);
    if (!Number.isInteger(productId) || productId <= 0) {
      throw new AppError("VAL-001", [{ field: "product_id", issue: "THIEU_TRUONG" }]);
    }
    const name = normalizeName(payload?.name);
    const standardOutputQuantity =
      payload?.standard_output_quantity === undefined
        ? DEFAULT_STANDARD_OUTPUT
        : normalizePositiveInt(payload.standard_output_quantity, "standard_output_quantity");
    const items = normalizeItems(payload?.items);

    try {
      return await recipeRepository.withTransaction(async (client) => {
        const branch = await recipeRepository.findBranchById(branchId, client);
        if (!branch) throw new AppError("APP-002", [{ field: "branch_id", issue: "KHONG_TIM_CHI_NHANH" }]);
        const product = await recipeRepository.findProductById(productId, client);
        if (!product) throw new AppError("APP-002", [{ field: "product_id", issue: "KHONG_TIM_SAN_PHAM" }]);
        await assertIngredientsExist(items, client);

        const recipeId = await recipeRepository.insertRecipe(
          {
            branchId,
            productId,
            createdByUserId: authUser.id,
            name,
            standardOutputQuantity,
          },
          client,
        );
        await recipeRepository.insertRecipeItems(recipeId, items, client);
        const created = await recipeRepository.findRecipeById(recipeId, client);
        await auditLogRepository?.recordAuditLog(
          {
            actorUserId: authUser.id,
            branchId,
            actionType: AUDIT_ACTIONS.RECIPE_CREATED,
            entityType: "product_recipes",
            entityId: recipeId,
            afterValue: created,
          },
          client,
        );
        return created;
      });
    } catch (err) {
      if (err?.code === "23505") {
        throw new AppError("BIZ-025", [{ field: "name", issue: "DUPLICATE_RECIPE" }]);
      }
      throw err;
    }
  }

  async function updateRecipe({ authUser, recipeId, payload }) {
    await assertAccess(authUser, RECIPE_WRITE_ROLES, null, "product_recipes", recipeId);
    const patch = {};
    if (payload?.name !== undefined) patch.name = normalizeName(payload.name);
    if (payload?.standard_output_quantity !== undefined) {
      patch.standard_output_quantity = normalizePositiveInt(
        payload.standard_output_quantity,
        "standard_output_quantity",
      );
    }
    if (payload?.is_active !== undefined) patch.is_active = Boolean(payload.is_active);
    const nextItems =
      payload?.items !== undefined ? normalizeItems(payload.items) : null;
    if (Object.keys(patch).length === 0 && nextItems === null) {
      throw new AppError("VAL-001", [{ field: "body", issue: "THIEU_TRUONG" }]);
    }

    try {
      return await recipeRepository.withTransaction(async (client) => {
        const existing = await recipeRepository.findRecipeById(recipeId, client);
        if (!existing) throw new AppError("APP-002");
        await assertAccess(authUser, RECIPE_WRITE_ROLES, existing.branch_id, "product_recipes", recipeId);
        if (nextItems !== null) await assertIngredientsExist(nextItems, client);
        if (Object.keys(patch).length > 0) {
          await recipeRepository.updateRecipe(recipeId, patch, client);
        }
        if (nextItems !== null) {
          await recipeRepository.softDeleteRecipeItems(recipeId, client);
          await recipeRepository.insertRecipeItems(recipeId, nextItems, client);
        }
        const updated = await recipeRepository.findRecipeById(recipeId, client);
        await auditLogRepository?.recordAuditLog(
          {
            actorUserId: authUser.id,
            branchId: existing.branch_id,
            actionType: AUDIT_ACTIONS.RECIPE_UPDATED,
            entityType: "product_recipes",
            entityId: recipeId,
            beforeValue: existing,
            afterValue: updated,
          },
          client,
        );
        return updated;
      });
    } catch (err) {
      if (err?.code === "23505") {
        throw new AppError("BIZ-025", [{ field: "name", issue: "DUPLICATE_RECIPE" }]);
      }
      throw err;
    }
  }

  return {
    listRecipes,
    getRecipeById,
    createRecipe,
    updateRecipe,
  };
}

export default createRecipeService;
