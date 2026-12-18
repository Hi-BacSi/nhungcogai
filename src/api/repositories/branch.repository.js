/**
 * repositories/branch.repository.js — Truy vấn danh sách chi nhánh (GET /api/branches).
 *
 * Chỉ đọc CSDL; điều kiện lọc phạm vi chi nhánh được truyền từ service.
 */

import { getPool } from "../db/pool.js";

const SORT_COLUMN_MAP = Object.freeze({
  code: "code",
  name: "name",
  created_at: "created_at",
});

/**
 * Tạo repository chi nhánh.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createBranchRepository(deps = {}) {
  const resolvePool = () => deps.pool ?? getPool();

  const requirePool = () => {
    const pool = resolvePool();
    if (!pool) {
      const err = new Error("Cơ sở dữ liệu chưa được cấu hình (DATABASE_URL).");
      err.code = "ECONNREFUSED";
      throw err;
    }
    return pool;
  };

  return {
    /**
     * Liệt kê chi nhánh kèm bộ lọc và phân trang.
     * @param {{
     *   statuses?: string[],
     *   allowedBranchIds?: string[] | null,
     *   isGlobal?: boolean,
     *   sortBy?: string,
     *   sortDir?: "ASC" | "DESC",
     *   page?: number,
     *   limit?: number,
     * }} params
     */
    async listBranches({
      statuses = [],
      allowedBranchIds = null,
      isGlobal = true,
      sortBy = "code",
      sortDir = "ASC",
      page = 1,
      limit = 20,
    }) {
      const pool = requirePool();
      const where = ["deleted_at IS NULL"];
      const values = [];

      if (statuses.length > 0) {
        values.push(statuses);
        where.push(`status = ANY($${values.length}::text[])`);
      }

      if (!isGlobal) {
        const numericIds = (allowedBranchIds ?? []).map((id) => Number(id));
        if (numericIds.length === 0) {
          return { rows: [], total: 0 };
        }
        values.push(numericIds);
        where.push(`id = ANY($${values.length}::bigint[])`);
      }

      const whereSql = where.join(" AND ");
      const orderCol = SORT_COLUMN_MAP[sortBy] ?? "code";
      const orderDirection = sortDir === "DESC" ? "DESC" : "ASC";
      const offset = (page - 1) * limit;

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM branches WHERE ${whereSql}`,
        values,
      );
      const total = countRes.rows[0]?.total ?? 0;

      const listValues = [...values, limit, offset];
      const { rows } = await pool.query(
        `SELECT id, code, name, address, status, created_at, updated_at
         FROM branches
         WHERE ${whereSql}
         ORDER BY ${orderCol} ${orderDirection}, id ASC
         LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
        listValues,
      );

      return { rows, total };
    },
  };
}

export default createBranchRepository;
