/**
 * repositories/customer.repository.js — Truy vấn khách hàng & thẻ tích điểm (UC-09, UC-16).
 *
 * Chỉ đọc/ghi CSDL. Việc che PII (SĐT/địa chỉ) do service quyết định.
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
 * Tạo repository khách hàng.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createCustomerRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  return {
    /**
     * Tra cứu khách cho ô gợi ý ở SCR-06 theo SĐT (đầu số / 4 số cuối) hoặc tên.
     *
     * Ngoại lệ có chủ đích của quy tắc phân trang (docs/api.md Mục 1.8, NĐ 13/2023):
     * tối đa 5 dòng, không trả `meta.total` để không ai dò được toàn bộ danh bạ khách.
     *
     * @param {{ q: string, limit?: number }} params
     * @returns {Promise<Array<object>>}
     */
    async searchCustomers({ q, limit = 5 }) {
      const pool = requirePool();
      const keyword = String(q ?? "").trim();
      if (keyword.length < 3) return [];

      // Khớp theo tiền tố SĐT hoặc 3+ số cuối, hoặc theo tên (không phân biệt hoa thường).
      // `pg_trgm` (idx_customers_phone_trgm / idx_customers_full_name_trgm) tăng tốc ILIKE '%...%'.
      const phoneLike = `%${keyword.replace(/\D/g, "")}%`;
      const nameLike = `%${keyword}%`;

      const { rows } = await pool.query(
        `SELECT c.id,
                c.phone,
                c.full_name,
                c.default_address,
                c.loyalty_stamp_count,
                c.care_owner_user_id,
                o.last_order_at,
                o.last_order_code
         FROM customers c
         LEFT JOIN LATERAL (
           SELECT ord.created_at AS last_order_at, ord.order_code AS last_order_code
           FROM orders ord
           WHERE ord.customer_id = c.id AND ord.deleted_at IS NULL
           ORDER BY ord.created_at DESC
           LIMIT 1
         ) o ON true
         WHERE c.deleted_at IS NULL
           AND (
             ($2 <> '' AND c.phone ILIKE $2)
             OR c.full_name ILIKE $3
           )
         ORDER BY (c.phone ILIKE $1) DESC, c.created_at DESC, c.id DESC
         LIMIT $4`,
        [phoneLike, phoneLike, nameLike, Math.min(Math.max(Number(limit) || 5, 1), 5)],
      );

      return rows;
    },

    /**
     * Tìm khách chính xác theo SĐT đã chuẩn hoá (dùng khi lưu đơn).
     * @param {string} phone
     * @param {import("pg").PoolClient | null} [client]
     */
    async findByPhone(phone, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, phone, full_name, default_address, loyalty_stamp_count, care_owner_user_id
         FROM customers
         WHERE deleted_at IS NULL AND phone = $1
         LIMIT 1`,
        [phone],
      );
      return rows[0] ?? null;
    },

    /**
     * Khóa dòng khách để cộng/trừ tem an toàn khi nhiều đơn cùng lúc.
     * @param {number | string} customerId
     * @param {import("pg").PoolClient | null} [client]
     */
    async findByIdForUpdate(customerId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, phone, full_name, default_address, loyalty_stamp_count, care_owner_user_id
         FROM customers
         WHERE deleted_at IS NULL AND id = $1
         FOR UPDATE`,
        [customerId],
      );
      return rows[0] ?? null;
    },

    /**
     * Tạo khách mới (SĐT đã chuẩn hoá, đã kiểm trùng ở service).
     * @param {{ phone: string, fullName: string, defaultAddress?: string | null, careOwnerUserId: number | string }} data
     * @param {import("pg").PoolClient | null} [client]
     */
    async createCustomer({ phone, fullName, defaultAddress = null, careOwnerUserId }, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO customers (phone, full_name, default_address, care_owner_user_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id, phone, full_name, default_address, loyalty_stamp_count, care_owner_user_id`,
        [phone, fullName, defaultAddress, careOwnerUserId],
      );
      return rows[0];
    },

    /**
     * Cập nhật hồ sơ khách khi khách nhập tên/địa chỉ khác lần trước.
     * @param {number | string} customerId
     * @param {{ fullName?: string, defaultAddress?: string | null }} data
     * @param {import("pg").PoolClient | null} [client]
     */
    async updateCustomerProfile(customerId, { fullName, defaultAddress }, client = null) {
      const runner = client ?? requirePool();
      const sets = [];
      const values = [];

      if (typeof fullName === "string" && fullName.trim() !== "") {
        values.push(fullName.trim());
        sets.push(`full_name = $${values.length}`);
      }
      if (defaultAddress !== undefined && defaultAddress !== null) {
        values.push(defaultAddress);
        sets.push(`default_address = $${values.length}`);
      }
      if (sets.length === 0) return null;

      values.push(customerId);
      const { rows } = await runner.query(
        `UPDATE customers
         SET ${sets.join(", ")}, updated_at = NOW()
         WHERE id = $${values.length} AND deleted_at IS NULL
         RETURNING id, phone, full_name, default_address, loyalty_stamp_count, care_owner_user_id`,
        values,
      );
      return rows[0] ?? null;
    },

    /**
     * Ghi đè số tem tích điểm (đã tính sẵn ở tầng service).
     * @param {number | string} customerId
     * @param {number} stampCount
     * @param {import("pg").PoolClient | null} [client]
     */
    async updateLoyaltyStampCount(customerId, stampCount, client = null) {
      const runner = client ?? requirePool();
      await runner.query(
        `UPDATE customers SET loyalty_stamp_count = $1, updated_at = NOW()
         WHERE id = $2 AND deleted_at IS NULL`,
        [stampCount, customerId],
      );
    },
  };
}

export default createCustomerRepository;
