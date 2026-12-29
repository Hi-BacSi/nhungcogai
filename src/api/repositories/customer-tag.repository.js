/**
 * repositories/customer-tag.repository.js — Truy vấn danh mục nhãn khách hàng dùng chung
 * (`customer_tags`, UC-35 / SCR-16).
 *
 * Chỉ đọc/ghi CSDL; nhận `client` tùy chọn để dùng chung transaction với service.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

function mapTag(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    is_active: Boolean(row.is_active),
    created_by_user_id:
      row.created_by_user_id == null ? null : Number(row.created_by_user_id),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const TAG_SELECT = `
  SELECT id, name, is_active, created_by_user_id, created_at, updated_at
  FROM customer_tags`;

export function createCustomerTagRepository(deps = {}) {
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

    async listTags({ isActive = null } = {}, client = null) {
      const runner = client ?? requirePool();
      const params = [];
      let where = "WHERE deleted_at IS NULL";
      if (isActive === true || isActive === false) {
        params.push(isActive);
        where += ` AND is_active = $${params.length}`;
      }
      const { rows } = await runner.query(
        `${TAG_SELECT} ${where} ORDER BY is_active DESC, LOWER(name) ASC, id ASC`,
        params,
      );
      return rows.map(mapTag);
    },

    async listAll(client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `${TAG_SELECT} WHERE deleted_at IS NULL ORDER BY is_active DESC, LOWER(name) ASC, id ASC`,
      );
      return rows.map(mapTag);
    },

    async findById(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `${TAG_SELECT} WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      return mapTag(rows[0]);
    },

    async findByIdForUpdate(id, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `${TAG_SELECT} WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [id],
      );
      return mapTag(rows[0]);
    },

    async findByNormalizedName(normalizedLower, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `${TAG_SELECT} WHERE LOWER(TRIM(name)) = $1 AND deleted_at IS NULL LIMIT 1`,
        [normalizedLower],
      );
      return mapTag(rows[0]);
    },

    async createTag({ name, createdByUserId = null }, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO customer_tags (name, is_active, created_by_user_id)
         VALUES ($1, true, $2)
         RETURNING id, name, is_active, created_by_user_id, created_at, updated_at`,
        [name, createdByUserId],
      );
      return mapTag(rows[0]);
    },

    async updateTag(id, { name, isActive }, client = null) {
      const runner = client ?? requirePool();
      const sets = [];
      const params = [];
      if (name !== undefined) {
        params.push(name);
        sets.push(`name = $${params.length}`);
      }
      if (isActive !== undefined) {
        params.push(Boolean(isActive));
        sets.push(`is_active = $${params.length}`);
      }
      if (sets.length === 0) return this.findById(id, client);
      sets.push("updated_at = NOW()");
      params.push(id);
      const { rows } = await runner.query(
        `UPDATE customer_tags
         SET ${sets.join(", ")}
         WHERE id = $${params.length} AND deleted_at IS NULL
         RETURNING id, name, is_active, created_by_user_id, created_at, updated_at`,
        params,
      );
      return mapTag(rows[0]);
    },

    /**
     * Đổi tên nhãn cũ -> mới trên toàn bộ khách chưa ẩn danh đang mang nhãn cũ.
     * Dùng WITH ORDINALITY + GROUP BY để giữ nguyên thứ tự mảng gốc và khử trùng (DISTINCT).
     */
    async renameTagOnCustomers(oldName, newName, client = null) {
      const runner = client ?? requirePool();
      const result = await runner.query(
        `UPDATE customers c
         SET
           tags = (
             SELECT COALESCE(array_agg(dedup.tag ORDER BY dedup.first_pos), '{}'::text[])
             FROM (
               SELECT
                 CASE WHEN u.tag = $1 THEN $2 ELSE u.tag END AS tag,
                 MIN(u.pos) AS first_pos
               FROM unnest(c.tags) WITH ORDINALITY AS u(tag, pos)
               GROUP BY CASE WHEN u.tag = $1 THEN $2 ELSE u.tag END
             ) AS dedup
           ),
           updated_at = NOW()
         WHERE c.deleted_at IS NULL
           AND c.is_anonymized = false
           AND $1 = ANY(c.tags)`,
        [oldName, newName],
      );
      return result.rowCount ?? 0;
    },
  };
}

export default createCustomerTagRepository;
