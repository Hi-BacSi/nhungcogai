/**
 * seed/004_ingredient_inventory_seed.js — Dữ liệu mẫu v1.7: danh mục nguyên liệu & định mức công thức.
 *
 * Nguyên tắc:
 *  - Chạy sau `001_auth_seed.js` và `002_orders_seed.js` (và tùy chọn `003_full_mvp_seed.js`).
 *  - Dữ liệu giả lập hoàn toàn; idempotent 100% (chạy lại nhiều lần không trùng bản ghi).
 *  - Tạo 6 nguyên liệu mẫu (Đường, Muối, Sữa đặc, Sữa tươi, Hũ đựng, Nếp cẩm) và
 *    định mức mẫu Sài Gòn / Sữa chua nếp cẩm chuẩn 63 hũ.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

import { getPool, closePool } from "../src/api/db/pool.js";

const MAIN_PRODUCT_NAME = "Sữa chua nếp cẩm";

const SEED_INGREDIENTS = [
  { code: "DUONG", name: "Đường", unit: "kg" },
  { code: "MUOI", name: "Muối", unit: "kg" },
  { code: "SUA_DAC", name: "Sữa đặc", unit: "hộp" },
  { code: "SUA_TUOI", name: "Sữa tươi", unit: "hộp" },
  { code: "HU_DUNG", name: "Hũ đựng", unit: "hũ" },
  { code: "NEP_CAM", name: "Nếp cẩm", unit: "kg" },
];

const SEED_RECIPE = {
  name: "Mẻ chuẩn 63 hũ",
  standardOutputQuantity: 63,
  items: [
    { code: "HU_DUNG", quantityPerBatch: 63 },
    { code: "SUA_TUOI", quantityPerBatch: 2 },
    { code: "SUA_DAC", quantityPerBatch: 2 },
    { code: "NEP_CAM", quantityPerBatch: 0.5 },
    { code: "DUONG", quantityPerBatch: 0.8 },
    { code: "MUOI", quantityPerBatch: 0.02 },
  ],
};

/** Nạp danh mục nguyên liệu & định mức mẫu (idempotent 100%). */
export async function runIngredientInventorySeed(pool) {
  if (!pool) {
    throw new Error("Thiếu kết nối PostgreSQL (DATABASE_URL chưa được cấu hình).");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const branchRes = await client.query(
      "SELECT id FROM branches WHERE code = 'SG' AND deleted_at IS NULL",
    );
    if (branchRes.rowCount === 0) {
      throw new Error("Thiếu chi nhánh SG — hãy chạy `node seed/001_auth_seed.js` trước.");
    }
    const sgBranchId = branchRes.rows[0].id;

    const productRes = await client.query(
      "SELECT id FROM products WHERE name = $1 AND deleted_at IS NULL",
      [MAIN_PRODUCT_NAME],
    );
    if (productRes.rowCount === 0) {
      throw new Error(
        "Thiếu sản phẩm 'Sữa chua nếp cẩm' — hãy chạy `node seed/002_orders_seed.js` trước.",
      );
    }
    const productId = productRes.rows[0].id;

    const adminRes = await client.query(
      `SELECT u.id
         FROM users u
         JOIN user_branch_roles ubr ON ubr.user_id = u.id
         JOIN roles r ON r.id = ubr.role_id
        WHERE u.username = 'admin@nhungcogai.local'
          AND u.deleted_at IS NULL
          AND ubr.deleted_at IS NULL
          AND r.code = 'ADMIN'
        LIMIT 1`,
    );
    if (adminRes.rowCount === 0) {
      throw new Error("Thiếu tài khoản admin@nhungcogai.local — hãy chạy `node seed/001_auth_seed.js` trước.");
    }
    const adminUserId = adminRes.rows[0].id;

    // 1. Danh mục 6 nguyên liệu mẫu (idempotent theo code).
    const ingredientIdByCode = new Map();
    for (const item of SEED_INGREDIENTS) {
      await client.query(
        `INSERT INTO ingredients (code, name, unit, is_active)
         VALUES ($1, $2, $3, true)
         ON CONFLICT (code) WHERE deleted_at IS NULL DO NOTHING`,
        [item.code, item.name, item.unit],
      );
      const res = await client.query(
        "SELECT id FROM ingredients WHERE code = $1 AND deleted_at IS NULL",
        [item.code],
      );
      ingredientIdByCode.set(item.code, res.rows[0].id);
    }

    // 2. Định mức active SG / Sữa chua nếp cẩm chuẩn 63 hũ (idempotent theo branch + product active).
    const recipeRes = await client.query(
      `SELECT id FROM product_recipes
        WHERE branch_id = $1 AND product_id = $2 AND is_active = true AND deleted_at IS NULL`,
      [sgBranchId, productId],
    );
    let recipeId;
    if (recipeRes.rowCount === 0) {
      const inserted = await client.query(
        `INSERT INTO product_recipes (
           branch_id, product_id, created_by_user_id, name, standard_output_quantity, is_active
         ) VALUES ($1, $2, $3, $4, $5, true)
         RETURNING id`,
        [
          sgBranchId,
          productId,
          adminUserId,
          SEED_RECIPE.name,
          SEED_RECIPE.standardOutputQuantity,
        ],
      );
      recipeId = inserted.rows[0].id;
    } else {
      recipeId = recipeRes.rows[0].id;
      await client.query(
        `UPDATE product_recipes
            SET name = $2,
                standard_output_quantity = $3,
                updated_at = NOW()
          WHERE id = $1`,
        [recipeId, SEED_RECIPE.name, SEED_RECIPE.standardOutputQuantity],
      );
    }

    // 3. 6 dòng nguyên liệu của định mức (idempotent theo recipe_id + ingredient_id).
    for (const line of SEED_RECIPE.items) {
      const ingredientId = ingredientIdByCode.get(line.code);
      if (!ingredientId) {
        throw new Error(`Không tìm thấy nguyên liệu mã ${line.code}`);
      }
      await client.query(
        `INSERT INTO recipe_items (recipe_id, ingredient_id, quantity_per_batch)
         VALUES ($1, $2, $3)
         ON CONFLICT (recipe_id, ingredient_id) WHERE deleted_at IS NULL
         DO UPDATE SET quantity_per_batch = EXCLUDED.quantity_per_batch,
                       updated_at = NOW()`,
        [recipeId, ingredientId, line.quantityPerBatch],
      );
    }

    await client.query("COMMIT");
    return {
      ingredients: SEED_INGREDIENTS.length,
      recipeItems: SEED_RECIPE.items.length,
      recipeName: SEED_RECIPE.name,
      standardOutputQuantity: SEED_RECIPE.standardOutputQuantity,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const pool = getPool();
  if (!pool) {
    console.error("[seed] Thiếu biến môi trường DATABASE_URL.");
    process.exitCode = 1;
    return;
  }

  try {
    const summary = await runIngredientInventorySeed(pool);
    console.log(
      `[seed:004_ingredient_inventory] Đã nạp/đồng bộ an toàn: ${summary.ingredients} nguyên liệu, ` +
        `định mức "${summary.recipeName}" (${summary.standardOutputQuantity} hũ, ${summary.recipeItems} dòng).`,
    );
  } finally {
    await closePool();
  }
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error("[seed:004_ingredient_inventory] Lỗi nạp dữ liệu mẫu:", err.message);
    process.exit(1);
  });
}
