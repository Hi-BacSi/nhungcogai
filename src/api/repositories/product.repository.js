/**
 * repositories/product.repository.js — Truy vấn danh mục sản phẩm & combo (UC-02, UC-09).
 *
 * Chỉ đọc CSDL. Không chứa luật nghiệp vụ, không ném mã lỗi HTTP.
 *
 * Bảo mật dữ liệu: `unit_ref_cost_vnd` (giá vốn) TUYỆT ĐỐI không trả ra API cho
 * ô chọn sản phẩm — Sale không được biết giá vốn (docs/phan-quyen.md).
 * Chỉ `findProductsAndCombosByIds` (dùng nội bộ trong service) mới đọc giá vốn
 * để chụp cứng vào `order_items`.
 */

import { getPool } from "../db/pool.js";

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
    /**
     * Danh sách rút gọn cho ô chọn ở SCR-06: sản phẩm đang bán + combo đang mở.
     * KHÔNG trả `unit_ref_cost_vnd`.
     * @returns {Promise<Array<{ id: number, name: string, unit_sale_price_vnd: number,
     *   is_loyalty_eligible: boolean, combos: Array<object> }>>}
     */
    async listProductOptions() {
      const pool = requirePool();

      const productsRes = await pool.query(
        `SELECT id, name, unit_sale_price_vnd, is_loyalty_eligible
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
