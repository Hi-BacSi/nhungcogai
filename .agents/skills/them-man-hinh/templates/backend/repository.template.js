/**
 * Template Repository — Đặt tại `src/api/repositories/<domain>.repository.js`
 *
 * Quy ước bắt buộc:
 *  - Chỉ đọc/ghi PostgreSQL; KHÔNG chứa logic nghiệp vụ hay `AppError`.
 *  - Luôn hỗ trợ `client` tùy chọn để chạy trong `withTransaction`.
 *  - Chèn nhiều dòng: dùng `UNNEST` hoặc multi-row `INSERT` — TUYỆT ĐỐI KHÔNG gọi `await runner.query(...)` trong vòng `for`.
 */

import { getPool } from "../db/pool.js";

function requirePool() {
  return getPool();
}

export function createDomainRepository() {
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

    /** Danh sách có lọc + phân trang (`{ data, total }`). */
    async listItems({ branchId = null, q = null, sortBy = "created_at", sortDir = "DESC", page = 1, limit = 20 }) {
      const pool = requirePool();
      const conditions = ["t.deleted_at IS NULL"];
      const params = [];

      if (branchId !== null) {
        params.push(branchId);
        conditions.push(`t.branch_id = $${params.length}`);
      }
      if (q) {
        params.push(`%${q}%`);
        conditions.push(`t.name ILIKE $${params.length}`);
      }

      const whereSql = conditions.join(" AND ");
      const countRes = await pool.query(`SELECT COUNT(*)::int AS total FROM <table_name> t WHERE ${whereSql}`, params);

      const offset = (page - 1) * limit;
      params.push(limit, offset);
      const { rows } = await pool.query(
        `SELECT t.* FROM <table_name> t
         WHERE ${whereSql}
         ORDER BY t.${sortBy} ${sortDir}, t.id DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );

      return { data: rows, total: countRes.rows[0]?.total ?? 0 };
    },

    /** Chèn nhiều dòng bằng `UNNEST` (tránh N+1 query trong vòng lặp). */
    async insertManyLines(parentId, lines, client) {
      if (!lines || lines.length === 0) return [];
      const runner = client ?? requirePool();

      const parentIds = lines.map(() => parentId);
      const productIds = lines.map((l) => l.product_id);
      const quantities = lines.map((l) => l.quantity);
      const unitPrices = lines.map((l) => l.unit_price_vnd);

      const { rows } = await runner.query(
        `INSERT INTO <child_table> (parent_id, product_id, quantity, unit_price_vnd)
         SELECT * FROM UNNEST($1::int[], $2::int[], $3::int[], $4::int[])
         RETURNING *`,
        [parentIds, productIds, quantities, unitPrices],
      );
      return rows;
    },
  };
}
