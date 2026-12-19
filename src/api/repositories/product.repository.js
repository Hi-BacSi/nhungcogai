/**
 * repositories/product.repository.js — Truy vấn danh mục sản phẩm & combo (UC-02, UC-09).
 *
 * Chỉ đọc/ghi CSDL. Không chứa luật nghiệp vụ, không ném mã lỗi HTTP.
 *
 * Bảo mật dữ liệu: `unit_ref_cost_vnd` (giá vốn) chỉ được trả ra API cho
 * `ADMIN`/`ACCOUNTANT` (và `BRANCH_OPS`/`ACCOUNTANT`/`ADMIN` ở `/options` để form mẻ nấu
 * cảnh báo định mức); `SALE_CSKH` bị service lược bỏ hoàn toàn khỏi `listProducts`
 * và `listProductOptions` (docs/phan-quyen.md).
 */

import { getPool } from "../db/pool.js";

const SORT_COLUMN_MAP = Object.freeze({
  name: "name",
  shelf_life_days: "shelf_life_days",
  unit_sale_price_vnd: "unit_sale_price_vnd",
  unit_ref_cost_vnd: "unit_ref_cost_vnd",
  status: "status",
  created_at: "created_at",
  updated_at: "updated_at",
});

function createRequirePool(resolvePool) {
  return () => {
    const pool = resolvePool();
    if (!pool) {
      const err = new Error("Cơ sở dữ liệu chưa được cấu hình (DATABASE_URL).");
      err.code = "ECONNREFUSED";
      throw err;
    }
    return pool;
  };
}

/**
 * Tạo repository sản phẩm.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createProductRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    /** Chạy callback trong 1 transaction PostgreSQL (BEGIN/COMMIT/ROLLBACK). */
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
          // Bỏ qua lỗi rollback phụ để giữ nguyên lỗi gốc.
        }
        throw err;
      } finally {
        client.release();
      }
    },

    /**
     * Danh sách sản phẩm có lọc + phân trang kèm combo của từng sản phẩm.
     * Chỉ dùng 2 truy vấn (batch-load combo, không N+1).
     * @param {{
     *   q?: string | null,
     *   status?: string | null,
     *   sortBy?: string,
     *   sortDir?: "ASC" | "DESC",
     *   page?: number,
     *   limit?: number,
     * }} params
     * @returns {Promise<{ data: object[], total: number }>}
     */
    async listProducts({
      q = null,
      status = null,
      sortBy = "created_at",
      sortDir = "DESC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const conditions = ["deleted_at IS NULL"];
      const params = [];

      if (status) {
        params.push(status);
        conditions.push(`status = $${params.length}`);
      }
      if (q) {
        params.push(`%${q}%`);
        conditions.push(`name ILIKE $${params.length}`);
      }

      const whereSql = conditions.join(" AND ");
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM products WHERE ${whereSql}`,
        params,
      );
      const total = countRes.rows[0]?.total ?? 0;
      if (total === 0) return { data: [], total: 0 };

      const orderCol = SORT_COLUMN_MAP[sortBy] ?? "created_at";
      const orderDirection = sortDir === "ASC" ? "ASC" : "DESC";
      const offset = (page - 1) * limit;
      const listParams = [...params, limit, offset];
      const productsRes = await pool.query(
        `SELECT id, name, shelf_life_days, expiring_soon_days,
                unit_sale_price_vnd, unit_ref_cost_vnd, status,
                is_loyalty_eligible, created_at, updated_at
         FROM products
         WHERE ${whereSql}
         ORDER BY ${orderCol} ${orderDirection}, id ASC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );

      const rows = productsRes.rows;
      if (rows.length === 0) return { data: [], total };

      const combosRes = await pool.query(
        `SELECT id, product_id, name, paid_quantity, bonus_quantity,
                combo_price_vnd, is_active, created_at, updated_at
         FROM product_combos
         WHERE deleted_at IS NULL AND product_id = ANY($1::bigint[])
         ORDER BY paid_quantity ASC, id ASC`,
        [rows.map((row) => row.id)],
      );
      const combosByProduct = new Map();
      for (const combo of combosRes.rows) {
        const key = String(combo.product_id);
        if (!combosByProduct.has(key)) combosByProduct.set(key, []);
        combosByProduct.get(key).push(combo);
      }

      return {
        data: rows.map((product) => ({
          ...product,
          combos: combosByProduct.get(String(product.id)) ?? [],
        })),
        total,
      };
    },

    /**
     * Lấy 1 sản phẩm chưa xóa mềm kèm danh sách combo của nó.
     * @param {number | string} id
     * @param {import("pg").PoolClient | null} [client]
     */
    async findProductById(id, client = null) {
      const runner = client ?? requirePool();
      const productRes = await runner.query(
        `SELECT id, name, shelf_life_days, expiring_soon_days,
                unit_sale_price_vnd, unit_ref_cost_vnd, status,
                is_loyalty_eligible, created_at, updated_at
         FROM products
         WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      const product = productRes.rows[0];
      if (!product) return null;

      const combosRes = await runner.query(
        `SELECT id, product_id, name, paid_quantity, bonus_quantity,
                combo_price_vnd, is_active, created_at, updated_at
         FROM product_combos
         WHERE product_id = $1 AND deleted_at IS NULL
         ORDER BY paid_quantity ASC, id ASC`,
        [id],
      );
      return { ...product, combos: combosRes.rows };
    },

    /**
     * Chèn sản phẩm mới.
     * @param {{
     *   name: string,
     *   shelf_life_days: number,
     *   expiring_soon_days?: number,
     *   unit_sale_price_vnd: number,
     *   unit_ref_cost_vnd: number,
     *   is_loyalty_eligible?: boolean,
     * }} data
     * @param {import("pg").PoolClient | null} [client]
     */
    async insertProduct(data, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO products (
           name, shelf_life_days, expiring_soon_days,
           unit_sale_price_vnd, unit_ref_cost_vnd, is_loyalty_eligible
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, name, shelf_life_days, expiring_soon_days,
                   unit_sale_price_vnd, unit_ref_cost_vnd, status,
                   is_loyalty_eligible, created_at, updated_at`,
        [
          data.name,
          data.shelf_life_days,
          data.expiring_soon_days ?? Math.min(2, data.shelf_life_days),
          data.unit_sale_price_vnd,
          data.unit_ref_cost_vnd,
          data.is_loyalty_eligible ?? false,
        ],
      );
      return rows[0] ?? null;
    },

    /**
     * Cập nhật một phần sản phẩm (chỉ các cột được truyền trong `patch`).
     * @param {number | string} id
     * @param {Record<string, unknown>} patch
     * @param {import("pg").PoolClient | null} [client]
     */
    async updateProduct(id, patch, client = null) {
      const runner = client ?? requirePool();
      const allowedColumns = [
        "name",
        "shelf_life_days",
        "expiring_soon_days",
        "unit_sale_price_vnd",
        "unit_ref_cost_vnd",
        "is_loyalty_eligible",
      ];
      const sets = [];
      const values = [];
      for (const col of allowedColumns) {
        if (patch[col] !== undefined) {
          values.push(patch[col]);
          sets.push(`${col} = $${values.length}`);
        }
      }
      if (sets.length === 0) {
        return this.findProductById(id, client);
      }
      sets.push("updated_at = NOW()");
      values.push(id);
      const { rows } = await runner.query(
        `UPDATE products
         SET ${sets.join(", ")}
         WHERE id = $${values.length} AND deleted_at IS NULL
         RETURNING id, name, shelf_life_days, expiring_soon_days,
                   unit_sale_price_vnd, unit_ref_cost_vnd, status,
                   is_loyalty_eligible, created_at, updated_at`,
        values,
      );
      return rows[0] ?? null;
    },

    /**
     * Đổi trạng thái hoạt động sản phẩm (`ACTIVE` | `DISCONTINUED`).
     * @param {number | string} id
     * @param {'ACTIVE' | 'DISCONTINUED'} status
     * @param {import("pg").PoolClient | null} [client]
     */
    async updateProductStatus(id, status, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE products
         SET status = $1, updated_at = NOW()
         WHERE id = $2 AND deleted_at IS NULL
         RETURNING id, name, status, updated_at`,
        [status, id],
      );
      return rows[0] ?? null;
    },

    /**
     * Lấy 1 combo chưa xóa mềm.
     * @param {number | string} id
     * @param {import("pg").PoolClient | null} [client]
     */
    async findComboById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, product_id, name, paid_quantity, bonus_quantity,
                combo_price_vnd, is_active, created_at, updated_at
         FROM product_combos
         WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      return rows[0] ?? null;
    },

    /**
     * Chèn cấu hình combo mới.
     * @param {{
     *   product_id: number | string,
     *   name: string,
     *   paid_quantity: number,
     *   bonus_quantity: number,
     *   combo_price_vnd: number,
     *   is_active?: boolean,
     * }} data
     * @param {import("pg").PoolClient | null} [client]
     */
    async insertCombo(data, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO product_combos (
           product_id, name, paid_quantity, bonus_quantity, combo_price_vnd, is_active
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, product_id, name, paid_quantity, bonus_quantity,
                   combo_price_vnd, is_active, created_at, updated_at`,
        [
          data.product_id,
          data.name,
          data.paid_quantity,
          data.bonus_quantity,
          data.combo_price_vnd,
          data.is_active ?? true,
        ],
      );
      return rows[0] ?? null;
    },

    /**
     * Cập nhật một phần cấu hình combo (chỉ các cột được truyền trong `patch`).
     * @param {number | string} id
     * @param {Record<string, unknown>} patch
     * @param {import("pg").PoolClient | null} [client]
     */
    async updateCombo(id, patch, client = null) {
      const runner = client ?? requirePool();
      const allowedColumns = [
        "name",
        "paid_quantity",
        "bonus_quantity",
        "combo_price_vnd",
        "is_active",
      ];
      const sets = [];
      const values = [];
      for (const col of allowedColumns) {
        if (patch[col] !== undefined) {
          values.push(patch[col]);
          sets.push(`${col} = $${values.length}`);
        }
      }
      if (sets.length === 0) {
        return this.findComboById(id, client);
      }
      sets.push("updated_at = NOW()");
      values.push(id);
      const { rows } = await runner.query(
        `UPDATE product_combos
         SET ${sets.join(", ")}
         WHERE id = $${values.length} AND deleted_at IS NULL
         RETURNING id, product_id, name, paid_quantity, bonus_quantity,
                   combo_price_vnd, is_active, created_at, updated_at`,
        values,
      );
      return rows[0] ?? null;
    },

    /**
     * Danh sách rút gọn cho ô chọn: sản phẩm đang bán + combo đang mở.
     * - `shelf_life_days` luôn trả để form mẻ nấu tính hạn dùng.
     * - `unit_ref_cost_vnd` CHỈ đọc khi `includeRefCost = true` (do service quyết định theo quyền).
     * @param {{ includeRefCost?: boolean }} [params]
     * @returns {Promise<Array<object>>}
     */
    async listProductOptions({ includeRefCost = false } = {}) {
      const pool = requirePool();
      const costColumn = includeRefCost ? ", unit_ref_cost_vnd" : "";

      const productsRes = await pool.query(
        `SELECT id, name, shelf_life_days, unit_sale_price_vnd, is_loyalty_eligible${costColumn}
         FROM products
         WHERE deleted_at IS NULL AND status = 'ACTIVE'
         ORDER BY name ASC, id ASC`,
      );

      if (productsRes.rows.length === 0) return [];

      const combosRes = await pool.query(
        `SELECT id, product_id, name, paid_quantity, bonus_quantity, combo_price_vnd
         FROM product_combos
         WHERE deleted_at IS NULL AND is_active = true
           AND product_id = ANY($1::bigint[])
         ORDER BY paid_quantity ASC, id ASC`,
        [productsRes.rows.map((row) => row.id)],
      );

      const combosByProduct = new Map();
      for (const combo of combosRes.rows) {
        const key = String(combo.product_id);
        if (!combosByProduct.has(key)) combosByProduct.set(key, []);
        combosByProduct.get(key).push(combo);
      }

      return productsRes.rows.map((product) => ({
        ...product,
        combos: combosByProduct.get(String(product.id)) ?? [],
      }));
    },

    /**
     * Đọc sản phẩm + combo theo danh sách id để service chụp giá vào đơn.
     * Có `unit_ref_cost_vnd` (giá vốn) — chỉ dùng nội bộ, không trả thẳng ra API.
     * @param {{ productIds: Array<number|string>, comboIds?: Array<number|string>, client?: import("pg").PoolClient | null }} params
     * @returns {Promise<{ productsById: Map<string, object>, combosById: Map<string, object> }>}
     */
    async findProductsAndCombosByIds({ productIds = [], comboIds = [], client = null }) {
      const runner = client ?? requirePool();
      const productsById = new Map();
      const combosById = new Map();

      const numericProductIds = [...new Set(productIds.map(Number).filter(Number.isInteger))];
      if (numericProductIds.length > 0) {
        const { rows } = await runner.query(
          `SELECT id, name, unit_sale_price_vnd, unit_ref_cost_vnd, is_loyalty_eligible, status
           FROM products
           WHERE deleted_at IS NULL AND id = ANY($1::bigint[])`,
          [numericProductIds],
        );
        for (const row of rows) productsById.set(String(row.id), row);
      }

      const numericComboIds = [...new Set(comboIds.map(Number).filter(Number.isInteger))];
      if (numericComboIds.length > 0) {
        const { rows } = await runner.query(
          `SELECT id, product_id, name, paid_quantity, bonus_quantity, combo_price_vnd, is_active
           FROM product_combos
           WHERE deleted_at IS NULL AND id = ANY($1::bigint[])`,
          [numericComboIds],
        );
        for (const row of rows) combosById.set(String(row.id), row);
      }

      return { productsById, combosById };
    },
  };
}

export default createProductRepository;
