/**
 * repositories/recipe.repository.js — Truy vấn định mức công thức (UC-39, SCR-20).
 *
 * Chỉ đọc/ghi CSDL trên 2 bảng đã có trong Migration 010 (`product_recipes`, `recipe_items`).
 * Nhận `client` tùy chọn để chạy chung transaction với service; ghi nhiều dòng dùng `UNNEST`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

function mapItem(row) {
  if (!row) return null;
  return {
    ...row,
    ingredient_id: Number(row.ingredient_id),
    quantity_per_batch: Number(row.quantity_per_batch),
  };
}

function mapRecipe(row) {
  if (!row) return null;
  return {
    ...row,
    id: Number(row.id),
    branch_id: Number(row.branch_id),
    product_id: Number(row.product_id),
    created_by_user_id: Number(row.created_by_user_id),
    standard_output_quantity: Number(row.standard_output_quantity),
    is_active: Boolean(row.is_active),
    items: Array.isArray(row.items) ? row.items.map(mapItem) : [],
  };
}

function buildUpdateSet(patch) {
  const fields = [];
  const params = [];
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    params.push(value);
    fields.push(`${key} = $${params.length}`);
  }
  return { fields, params };
}

const RECIPE_SELECT = `
  SELECT r.id, r.branch_id, b.code AS branch_code, b.name AS branch_name,
         r.product_id, p.name AS product_name, r.created_by_user_id,
         u.full_name AS created_by_name, r.name, r.standard_output_quantity,
         r.is_active, r.created_at, r.updated_at,
         COALESCE(
           json_agg(
             json_build_object(
               'ingredient_id', i.id,
               'ingredient_code', i.code,
               'ingredient_name', i.name,
               'unit', i.unit,
               'quantity_per_batch', ri.quantity_per_batch::float8
             ) ORDER BY i.name ASC, ri.id ASC
           ) FILTER (WHERE ri.id IS NOT NULL),
           '[]'::json
         ) AS items
  FROM product_recipes r
  JOIN branches b ON b.id = r.branch_id
  JOIN products p ON p.id = r.product_id
  JOIN users u ON u.id = r.created_by_user_id
  LEFT JOIN recipe_items ri ON ri.recipe_id = r.id AND ri.deleted_at IS NULL
  LEFT JOIN ingredients i ON i.id = ri.ingredient_id`;

export function createRecipeRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    async withTransaction(fn) {
      const pool = requirePool();
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Giữ lỗi gốc nếu rollback thất bại.
        }
        throw err;
      } finally {
        client.release();
      }
    },

    async findBranchById(branchId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        "SELECT id, code, name, status FROM branches WHERE id = $1 AND deleted_at IS NULL",
        [branchId],
      );
      return rows[0] ?? null;
    },

    async findProductById(productId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        "SELECT id, name FROM products WHERE id = $1 AND deleted_at IS NULL",
        [productId],
      );
      return rows[0] ?? null;
    },

    async findIngredientsByIds(ids, client = null) {
      if (!ids.length) return [];
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, unit, is_active
         FROM ingredients WHERE id = ANY($1::bigint[]) AND deleted_at IS NULL`,
        [ids],
      );
      return rows.map((r) => ({ ...r, id: Number(r.id), is_active: Boolean(r.is_active) }));
    },

    async listRecipes({
      branchId = null,
      isGlobal = true,
      branchIds = [],
      productId = null,
      isActive = null,
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const conditions = ["r.deleted_at IS NULL"];
      const params = [];
      if (branchId != null) {
        params.push(Number(branchId));
        conditions.push(`r.branch_id = $${params.length}`);
      } else if (!isGlobal) {
        const ids = branchIds.map(Number).filter((n) => Number.isInteger(n));
        if (ids.length === 0) return { data: [], total: 0 };
        params.push(ids);
        conditions.push(`r.branch_id = ANY($${params.length}::bigint[])`);
      }
      if (productId != null) {
        params.push(Number(productId));
        conditions.push(`r.product_id = $${params.length}`);
      }
      if (isActive != null) {
        params.push(isActive);
        conditions.push(`r.is_active = $${params.length}`);
      }
      const whereSql = conditions.join(" AND ");
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM product_recipes r WHERE ${whereSql}`,
        params,
      );
      const offset = (page - 1) * limit;
      const listParams = [...params, limit, offset];
      const { rows } = await pool.query(
        `${RECIPE_SELECT}
         WHERE ${whereSql}
         GROUP BY r.id, b.code, b.name, p.name, u.full_name
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );
      return { data: rows.map(mapRecipe), total: countRes.rows[0]?.total ?? 0 };
    },

    async findRecipeById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `${RECIPE_SELECT}
         WHERE r.id = $1 AND r.deleted_at IS NULL
         GROUP BY r.id, b.code, b.name, p.name, u.full_name`,
        [id],
      );
      return mapRecipe(rows[0]);
    },

    async insertRecipe(row, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO product_recipes (
           branch_id, product_id, created_by_user_id, name, standard_output_quantity, is_active
         ) VALUES ($1, $2, $3, $4, $5, true)
         RETURNING id`,
        [
          row.branchId,
          row.productId,
          row.createdByUserId,
          row.name,
          row.standardOutputQuantity,
        ],
      );
      return Number(rows[0].id);
    },

    async insertRecipeItems(recipeId, items, client) {
      if (!items.length) return;
      await client.query(
        `INSERT INTO recipe_items (recipe_id, ingredient_id, quantity_per_batch)
         SELECT $1, x.ingredient_id, x.quantity_per_batch
         FROM UNNEST($2::bigint[], $3::numeric[]) AS x(ingredient_id, quantity_per_batch)`,
        [
          recipeId,
          items.map((it) => it.ingredientId),
          items.map((it) => it.quantityPerBatch),
        ],
      );
    },

    async softDeleteRecipeItems(recipeId, client) {
      await client.query(
        `UPDATE recipe_items
            SET deleted_at = NOW(), updated_at = NOW()
          WHERE recipe_id = $1 AND deleted_at IS NULL`,
        [recipeId],
      );
    },

    async updateRecipe(id, patch, client = null) {
      const runner = client ?? requirePool();
      const { fields, params } = buildUpdateSet(patch);
      fields.push("updated_at = NOW()");
      params.push(id);
      const { rows } = await runner.query(
        `UPDATE product_recipes SET ${fields.join(", ")}
         WHERE id = $${params.length} AND deleted_at IS NULL
         RETURNING id`,
        params,
      );
      return rows[0] ? Number(rows[0].id) : null;
    },
  };
}

export default createRecipeRepository;
