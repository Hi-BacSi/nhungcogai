/**
 * repositories/user.repository.js — Truy vấn tài khoản nhân sự, phân quyền 2 trục & phiên (UC-33).
 *
 * Chỉ đọc/ghi CSDL; không chứa luật nghiệp vụ hay kiến thức HTTP.
 * Không bao giờ trả `password_hash`, `token_hash`, `deleted_at` khỏi hàm đọc.
 * Mọi truy vấn dùng chung `client` trong transaction phải chạy tuần tự `await`.
 */

import { getPool } from "../db/pool.js";
import { createRequirePool } from "../lib/query-helpers.js";

const SORT_COLUMN_MAP = Object.freeze({
  created_at: "u.created_at",
  full_name: "u.full_name",
  username: "u.username",
});

const USER_SAFE_COLUMNS = `
  u.id,
  u.username,
  u.full_name,
  u.phone,
  u.is_active,
  u.locked_until_at,
  u.created_at,
  u.updated_at
`;

function buildUsersWhere({ q, status, roleCode, branchId }) {
  const clauses = ["u.deleted_at IS NULL"];
  const params = [];
  const add = (val) => {
    params.push(val);
    return `$${params.length}`;
  };

  if (q) {
    const kw = `%${String(q).trim()}%`;
    const p = add(kw);
    clauses.push(
      `(u.username ILIKE ${p} OR u.full_name ILIKE ${p} OR COALESCE(u.phone, '') ILIKE ${p})`,
    );
  }
  if (status === "ACTIVE") clauses.push("u.is_active = true");
  if (status === "INACTIVE") clauses.push("u.is_active = false");
  if (roleCode) {
    const p = add(roleCode);
    clauses.push(`EXISTS (
      SELECT 1 FROM user_branch_roles ubr
      INNER JOIN roles r ON r.id = ubr.role_id AND r.deleted_at IS NULL
      WHERE ubr.user_id = u.id AND ubr.deleted_at IS NULL AND ubr.is_active = true
        AND r.code = ${p}
    )`);
  }
  if (branchId) {
    const p = add(branchId);
    clauses.push(`EXISTS (
      SELECT 1 FROM user_branch_roles ubr
      WHERE ubr.user_id = u.id AND ubr.deleted_at IS NULL AND ubr.is_active = true
        AND (ubr.scope_type = 'GLOBAL' OR ubr.branch_id = ${p})
    )`);
  }

  return { whereSql: `WHERE ${clauses.join(" AND ")}`, params };
}

async function fetchAssignmentsForUsers(userIds, runner) {
  if (!userIds.length) return new Map();
  const { rows } = await runner.query(
    `SELECT ubr.user_id,
            r.code AS role_code,
            r.name AS role_name,
            ubr.scope_type,
            ubr.branch_id,
            b.code AS branch_code,
            b.name AS branch_name
     FROM user_branch_roles ubr
     INNER JOIN roles r ON r.id = ubr.role_id AND r.deleted_at IS NULL
     LEFT JOIN branches b ON b.id = ubr.branch_id AND b.deleted_at IS NULL
     WHERE ubr.user_id = ANY($1::bigint[])
       AND ubr.deleted_at IS NULL
       AND ubr.is_active = true
     ORDER BY ubr.id ASC`,
    [userIds],
  );
  const map = new Map();
  for (const row of rows) {
    const key = String(row.user_id);
    const list = map.get(key) ?? [];
    list.push({
      role_code: row.role_code,
      role_name: row.role_name,
      scope_type: row.scope_type,
      branch_id: row.branch_id ?? null,
      branch_code: row.branch_code ?? null,
      branch_name: row.branch_name ?? null,
    });
    map.set(key, list);
  }
  return map;
}

const ACTIVE_SESSIONS_LATERAL = `
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::int AS cnt
    FROM user_sessions s
    WHERE s.user_id = u.id
      AND s.revoked_at IS NULL
      AND s.deleted_at IS NULL
      AND s.expires_at > NOW()
  ) sess ON true
`;

export function createUserRepository(deps = {}) {
  const requirePool = createRequirePool(() => deps.pool ?? getPool());

  async function withTransaction(fn) {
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
        // bỏ qua lỗi rollback phụ
      }
      throw err;
    } finally {
      client.release();
    }
  }

  return {
    withTransaction,

    async listRoles(client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, is_single_branch_required, is_global_scope_required
         FROM roles
         WHERE deleted_at IS NULL
         ORDER BY id ASC`,
      );
      return rows;
    },

    async findBranchesByIds(branchIds, client = null) {
      if (!branchIds.length) return [];
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, code, name, status
         FROM branches
         WHERE id = ANY($1::bigint[]) AND deleted_at IS NULL`,
        [branchIds],
      );
      return rows;
    },

    async listUsers({ q, status, roleCode, branchId, sortBy, sortDir, page, limit }) {
      const pool = requirePool();
      const { whereSql, params } = buildUsersWhere({ q, status, roleCode, branchId });
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM users u ${whereSql}`,
        params,
      );
      const total = countRes.rows[0]?.total ?? 0;

      const sortCol = SORT_COLUMN_MAP[sortBy] ?? "u.created_at";
      const dir = sortDir === "ASC" ? "ASC" : "DESC";
      const offset = (page - 1) * limit;
      const limitParam = params.length + 1;
      const offsetParam = params.length + 2;

      const { rows } = await pool.query(
        `SELECT ${USER_SAFE_COLUMNS},
                COALESCE(sess.cnt, 0)::int AS active_sessions_count
         FROM users u
         ${ACTIVE_SESSIONS_LATERAL}
         ${whereSql}
         ORDER BY ${sortCol} ${dir}, u.id ASC
         LIMIT $${limitParam} OFFSET $${offsetParam}`,
        [...params, limit, offset],
      );

      const assignmentMap = await fetchAssignmentsForUsers(
        rows.map((r) => r.id),
        pool,
      );
      const data = rows.map((row) => ({
        ...row,
        assignments: assignmentMap.get(String(row.id)) ?? [],
      }));
      return { data, total };
    },

    async findUserById(userId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT ${USER_SAFE_COLUMNS},
                COALESCE(sess.cnt, 0)::int AS active_sessions_count
         FROM users u
         ${ACTIVE_SESSIONS_LATERAL}
         WHERE u.id = $1 AND u.deleted_at IS NULL
         LIMIT 1`,
        [userId],
      );
      const user = rows[0];
      if (!user) return null;
      const assignmentMap = await fetchAssignmentsForUsers([user.id], runner);
      return { ...user, assignments: assignmentMap.get(String(user.id)) ?? [] };
    },

    async findUserConflict({ username, phone, excludeUserId = null }, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `SELECT id, username, phone
         FROM users
         WHERE deleted_at IS NULL
           AND ($3::bigint IS NULL OR id <> $3::bigint)
           AND (LOWER(username) = LOWER($1) OR ($2::text IS NOT NULL AND phone = $2::text))
         LIMIT 1`,
        [username, phone ?? null, excludeUserId],
      );
      return rows[0] ?? null;
    },

    async countActiveAdminsExcluding(excludeUserId, client = null) {
      const runner = client ?? requirePool();
      if (client) {
        await runner.query("SELECT pg_advisory_xact_lock(33001)");
      }
      const { rows } = await runner.query(
        `SELECT COUNT(DISTINCT u.id)::int AS cnt
         FROM users u
         INNER JOIN user_branch_roles ubr
           ON ubr.user_id = u.id AND ubr.deleted_at IS NULL AND ubr.is_active = true
         INNER JOIN roles r ON r.id = ubr.role_id AND r.deleted_at IS NULL
         WHERE u.deleted_at IS NULL
           AND u.is_active = true
           AND r.code = 'ADMIN'
           AND u.id <> $1`,
        [excludeUserId],
      );
      return rows[0]?.cnt ?? 0;
    },

    async insertUser({ username, fullName, phone, passwordHash, isActive }, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `INSERT INTO users (username, full_name, phone, password_hash, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [username, fullName, phone ?? null, passwordHash, isActive],
      );
      return rows[0]?.id ?? null;
    },

    async updateUser(userId, { username, fullName, phone, isActive }, client = null) {
      const runner = client ?? requirePool();
      const fields = [];
      const params = [];
      const set = (col, val) => {
        params.push(val);
        fields.push(`${col} = $${params.length}`);
      };
      if (username !== undefined) set("username", username);
      if (fullName !== undefined) set("full_name", fullName);
      if (phone !== undefined) set("phone", phone);
      if (isActive !== undefined) set("is_active", isActive);
      fields.push("updated_at = NOW()");
      params.push(userId);
      await runner.query(
        `UPDATE users SET ${fields.join(", ")}
         WHERE id = $${params.length} AND deleted_at IS NULL`,
        params,
      );
    },

    async replaceUserAssignments(userId, assignments, client = null) {
      const runner = client ?? requirePool();
      await runner.query(
        `UPDATE user_branch_roles
         SET is_active = false, deleted_at = NOW(), updated_at = NOW()
         WHERE user_id = $1 AND deleted_at IS NULL`,
        [userId],
      );
      if (!assignments.length) return;
      const roleIds = assignments.map((a) => a.role_id);
      const scopeTypes = assignments.map((a) => a.scope_type);
      const branchIds = assignments.map((a) => a.branch_id ?? null);
      await runner.query(
        `INSERT INTO user_branch_roles (user_id, role_id, scope_type, branch_id, is_active)
         SELECT $1, x.role_id, x.scope_type, x.branch_id, true
         FROM UNNEST($2::bigint[], $3::text[], $4::bigint[])
           AS x(role_id, scope_type, branch_id)`,
        [userId, roleIds, scopeTypes, branchIds],
      );
    },

    async updateUserPassword(userId, passwordHash, client = null) {
      const runner = client ?? requirePool();
      await runner.query(
        `UPDATE users
         SET password_hash = $2,
             failed_login_attempts = 0,
             locked_until_at = NULL,
             updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL`,
        [userId, passwordHash],
      );
    },

    async revokeAllSessionsByUserId(userId, client = null) {
      const runner = client ?? requirePool();
      const { rows } = await runner.query(
        `UPDATE user_sessions
         SET revoked_at = NOW(), updated_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL AND deleted_at IS NULL
         RETURNING id`,
        [userId],
      );
      return rows.length;
    },
  };
}

export default createUserRepository;
