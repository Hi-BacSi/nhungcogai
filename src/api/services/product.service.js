/**
 * services/product.service.js — Danh mục sản phẩm & combo (UC-02, UC-09).
 *
 * Toàn bộ luật nghiệp vụ và che dữ liệu nhạy cảm (giá vốn với Sale & CSKH).
 * Chỉ ném `AppError`; không biết HTTP.
 */

import { AUDIT_ACTIONS, ROLES } from "../config/roles.js";
import { AppError } from "../loi.js";

const COST_FIELDS = new Set(["unit_ref_cost_vnd"]);
const ALLOWED_FIELDS = new Set([
  "id",
  "name",
  "shelf_life_days",
  "expiring_soon_days",
  "unit_sale_price_vnd",
  "unit_ref_cost_vnd",
  "status",
  "is_loyalty_eligible",
  "combos",
  "created_at",
  "updated_at",
]);

function hasAnyRole(authUser, roles) {
  const assignments = authUser?.assignments ?? [];
  return assignments.some((item) => roles.includes(item.role_code));
}

function canViewCost(authUser) {
  return hasAnyRole(authUser, [ROLES.ADMIN, ROLES.ACCOUNTANT]);
}

function pickFields(payload, allowed) {
  const patch = {};
  for (const key of allowed) {
    if (payload[key] !== undefined) patch[key] = payload[key];
  }
  return patch;
}

function pickProduct(payload) {
  return pickFields(payload, [
    "name",
    "shelf_life_days",
    "expiring_soon_days",
    "unit_sale_price_vnd",
    "unit_ref_cost_vnd",
    "is_loyalty_eligible",
  ]);
}

function pickCombo(payload) {
  return pickFields(payload, [
    "name",
    "paid_quantity",
    "bonus_quantity",
    "combo_price_vnd",
    "is_active",
  ]);
}

function validateProductNumbers(input) {
  const checks = [
    ["shelf_life_days", input.shelf_life_days, 1],
    ["expiring_soon_days", input.expiring_soon_days, 1],
    ["unit_sale_price_vnd", input.unit_sale_price_vnd, 1],
    ["unit_ref_cost_vnd", input.unit_ref_cost_vnd, 1],
  ];
  for (const [field, value, min] of checks) {
    if (value !== undefined && value !== null && value < min) {
      throw new AppError("VAL-003", [{ field, issue: "TOO_SMALL" }]);
    }
  }
  if (
    input.expiring_soon_days != null &&
    input.shelf_life_days != null &&
    input.expiring_soon_days > input.shelf_life_days
  ) {
    throw new AppError("VAL-003", [
      { field: "expiring_soon_days", issue: "GREATER_THAN_SHELF_LIFE" },
    ]);
  }
}

function validateComboNumbers(input) {
  const checks = [
    ["paid_quantity", input.paid_quantity, 1],
    ["combo_price_vnd", input.combo_price_vnd, 1],
    ["bonus_quantity", input.bonus_quantity, 0],
  ];
  for (const [field, value, min] of checks) {
    if (value !== undefined && value !== null && value < min) {
      throw new AppError("VAL-003", [{ field, issue: "TOO_SMALL" }]);
    }
  }
}

function mapUniqueViolation(err, fallbackField = "name") {
  if (err?.code === "23505") {
    const field =
      err.constraint === "uq_product_combos_product_paid_active"
        ? "paid_quantity"
        : fallbackField;
    return new AppError("BIZ-001", [{ field, issue: "DUPLICATE" }]);
  }
  return err;
}

function filterFields(items, fields, allowCost) {
  if (!fields || fields.length === 0) return items;
  return items.map((item) => {
    const picked = {};
    for (const key of fields) {
      if (!ALLOWED_FIELDS.has(key)) continue;
      if (COST_FIELDS.has(key) && !allowCost) continue;
      if (Object.prototype.hasOwnProperty.call(item, key)) {
        picked[key] = item[key];
      }
    }
    return picked;
  });
}

function stripCost(items) {
  return items.map((item) => {
    const clone = { ...item };
    delete clone.unit_ref_cost_vnd;
    return clone;
  });
}

function mergeProductForValidation(existing, patch) {
  return {
    shelf_life_days: patch.shelf_life_days ?? existing.shelf_life_days,
    expiring_soon_days: patch.expiring_soon_days ?? existing.expiring_soon_days,
    unit_sale_price_vnd: patch.unit_sale_price_vnd ?? existing.unit_sale_price_vnd,
    unit_ref_cost_vnd: patch.unit_ref_cost_vnd ?? existing.unit_ref_cost_vnd,
  };
}

/**
 * @param {{ productRepository: object, auditLogRepository?: object | null }} deps
 */
export function createProductService({ productRepository, auditLogRepository = null }) {
  async function recordAudit(entry, client) {
    if (!auditLogRepository?.recordAuditLog) return;
    await auditLogRepository.recordAuditLog(entry, client);
  }

  function assertCanManage(authUser) {
    if (!hasAnyRole(authUser, [ROLES.ADMIN])) {
      throw new AppError("AUTH-002");
    }
  }

  async function createProduct({ authUser, payload }) {
    assertCanManage(authUser);
    validateProductNumbers(payload);
    try {
      return await productRepository.withTransaction(async (client) => {
        const created = await productRepository.insertProduct(payload, client);
        await recordAudit(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.PRODUCT_PRICE_CHANGED,
            entityType: "products",
            entityId: created.id,
            beforeValue: null,
            afterValue: created,
          },
          client,
        );
        return { ...created, combos: [] };
      });
    } catch (err) {
      throw mapUniqueViolation(err);
    }
  }

  async function updateProduct({ authUser, productId, payload }) {
    assertCanManage(authUser);
    const patch = pickProduct(payload);
    try {
      return await productRepository.withTransaction(async (client) => {
        const existing = await productRepository.findProductById(productId, client);
        if (!existing) throw new AppError("APP-002");
        validateProductNumbers(mergeProductForValidation(existing, patch));
        const updated = await productRepository.updateProduct(productId, patch, client);
        const full = { ...updated, combos: existing.combos ?? [] };
        await recordAudit(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.PRODUCT_PRICE_CHANGED,
            entityType: "products",
            entityId: productId,
            beforeValue: existing,
            afterValue: full,
          },
          client,
        );
        return full;
      });
    } catch (err) {
      throw mapUniqueViolation(err);
    }
  }

  async function updateProductStatus({ authUser, productId, status }) {
    assertCanManage(authUser);
    return productRepository.withTransaction(async (client) => {
      const existing = await productRepository.findProductById(productId, client);
      if (!existing) throw new AppError("APP-002");
      const updated = await productRepository.updateProductStatus(productId, status, client);
      await recordAudit(
        {
          actorUserId: authUser.id,
          branchId: null,
          actionType: AUDIT_ACTIONS.PRODUCT_PRICE_CHANGED,
          entityType: "products",
          entityId: productId,
          beforeValue: { status: existing.status },
          afterValue: { status: updated.status },
        },
        client,
      );
      return { id: updated.id, status: updated.status };
    });
  }

  async function createCombo({ authUser, productId, payload }) {
    assertCanManage(authUser);
    validateComboNumbers(payload);
    try {
      return await productRepository.withTransaction(async (client) => {
        const product = await productRepository.findProductById(productId, client);
        if (!product) throw new AppError("APP-002");
        const created = await productRepository.insertCombo(
          { ...payload, product_id: productId },
          client,
        );
        await recordAudit(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.COMBO_CHANGED,
            entityType: "product_combos",
            entityId: created.id,
            beforeValue: null,
            afterValue: created,
          },
          client,
        );
        return created;
      });
    } catch (err) {
      throw mapUniqueViolation(err);
    }
  }

  async function updateCombo({ authUser, comboId, payload }) {
    assertCanManage(authUser);
    const patch = pickCombo(payload);
    validateComboNumbers(patch);
    try {
      return await productRepository.withTransaction(async (client) => {
        const existing = await productRepository.findComboById(comboId, client);
        if (!existing) throw new AppError("APP-002");
        const updated = await productRepository.updateCombo(comboId, patch, client);
        await recordAudit(
          {
            actorUserId: authUser.id,
            branchId: null,
            actionType: AUDIT_ACTIONS.COMBO_CHANGED,
            entityType: "product_combos",
            entityId: comboId,
            beforeValue: existing,
            afterValue: updated,
          },
          client,
        );
        return updated;
      });
    } catch (err) {
      throw mapUniqueViolation(err);
    }
  }

  async function listProducts({ authUser, query }) {
    const allowCost = canViewCost(authUser);
    if (!allowCost && query.sortBy && COST_FIELDS.has(query.sortBy)) {
      await recordAudit(
        {
          actorUserId: authUser.id,
          branchId: null,
          actionType: AUDIT_ACTIONS.AUTH_DENIED,
          entityType: "products",
          entityId: null,
          beforeValue: null,
          afterValue: { reason: "SORT_BY_RESTRICTED_FIELD", field: query.sortBy },
        },
        null,
      );
      throw new AppError("AUTH-002");
    }
    const result = await productRepository.listProducts({
      q: query.q ?? null,
      status: query.status ?? null,
      sortBy: query.sortBy ?? "created_at",
      sortDir: query.sortDir ?? "DESC",
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
    const data = allowCost ? result.data : stripCost(result.data);
    const filtered = filterFields(data, query.fields ?? null, allowCost);
    const limit = query.limit ?? 20;
    return {
      data: filtered,
      meta: {
        page: query.page ?? 1,
        limit,
        total: result.total,
        total_pages: Math.max(1, Math.ceil(result.total / limit)),
      },
    };
  }

  return {
    async listProductOptions(authUser) {
      const includeRefCost = hasAnyRole(authUser, [
        ROLES.ADMIN,
        ROLES.BRANCH_OPS,
        ROLES.ACCOUNTANT,
      ]);
      const data = await productRepository.listProductOptions({ includeRefCost });
      const safeData = includeRefCost
        ? data
        : data.map(({ unit_ref_cost_vnd: _hidden, ...rest }) => rest);
      return { data: safeData };
    },
    listProducts,
    createProduct,
    updateProduct,
    updateProductStatus,
    createCombo,
    updateCombo,
  };
}

export default createProductService;
