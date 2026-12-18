/**
 * repositories/auth.repository.js — Truy vấn người dùng, phân quyền 2 trục và phiên làm việc.
 *
 * Chỉ đọc/ghi CSDL; không chứa luật nghiệp vụ hay kiến thức HTTP.
 */

import { getPool } from "../db/pool.js";

/**
 * Tạo repository xác thực & phiên đăng nhập.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createAuthRepository(deps = {}) {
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
    async findUserByUsername(username) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT id, username, full_name, phone, password_hash, is_active,
                failed_login_attempts, locked_until_at
         FROM users
         WHERE username = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [username],
      );
      return rows[0] ?? null;
    },

    async findUserById(userId) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT id, username, full_name, phone, password_hash, is_active,
                failed_login_attempts, locked_until_at
         FROM users
         WHERE id = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [userId],
      );
      return rows[0] ?? null;
    },

    async findActiveAssignmentsByUserId(userId) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT ubr.id,
                r.code AS role_code,
                r.name AS role_name,
                ubr.scope_type,
                ubr.branch_id,
                b.code AS branch_code,
                b.name AS branch_name,
                b.status AS branch_status
         FROM user_branch_roles ubr
         INNER JOIN roles r ON r.id = ubr.role_id AND r.deleted_at IS NULL
         LEFT JOIN branches b ON b.id = ubr.branch_id AND b.deleted_at IS NULL
         WHERE ubr.user_id = $1
           AND ubr.deleted_at IS NULL
           AND ubr.is_active = true
         ORDER BY ubr.id ASC`,
        [userId],
      );
      return rows;
    },

    async incrementFailedLogin(userId, { failedAttempts, lockedUntilAt }) {
      const pool = requirePool();
      await pool.query(
        `UPDATE users
         SET failed_login_attempts = $2,
             locked_until_at = $3,
             updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL`,
        [userId, failedAttempts, lockedUntilAt ?? null],
      );
    },

    async resetFailedLogin(userId) {
      const pool = requirePool();
      await pool.query(
        `UPDATE users
         SET failed_login_attempts = 0,
             locked_until_at = NULL,
             updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL`,
        [userId],
      );
    },

    async updatePasswordHash(userId, passwordHash) {
      const pool = requirePool();
      await pool.query(
        `UPDATE users
         SET password_hash = $2,
             updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL`,
        [userId, passwordHash],
      );
    },

    async createSession({ userId, tokenHash, expiresAt }) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)
         RETURNING id, user_id, token_hash, expires_at, revoked_at, created_at`,
        [userId, tokenHash, expiresAt],
      );
      return rows[0];
    },

    async findSessionById(sessionId) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT id, user_id, token_hash, expires_at, revoked_at, created_at
         FROM user_sessions
         WHERE id = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [sessionId],
      );
      return rows[0] ?? null;
    },

    async findSessionByTokenHash(tokenHash) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `SELECT id, user_id, token_hash, expires_at, revoked_at, created_at
         FROM user_sessions
         WHERE token_hash = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [tokenHash],
      );
      return rows[0] ?? null;
    },

    async rotateSessionToken(sessionId, { tokenHash, expiresAt }) {
      const pool = requirePool();
      const { rows } = await pool.query(
        `UPDATE user_sessions
         SET token_hash = $2,
             expires_at = $3,
             updated_at = NOW()
         WHERE id = $1 AND revoked_at IS NULL AND deleted_at IS NULL
         RETURNING id, user_id, token_hash, expires_at, revoked_at, created_at`,
        [sessionId, tokenHash, expiresAt],
      );
      return rows[0] ?? null;
    },

    async revokeSessionById(sessionId) {
      const pool = requirePool();
      await pool.query(
        `UPDATE user_sessions
         SET revoked_at = COALESCE(revoked_at, NOW()),
             updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL`,
        [sessionId],
      );
    },

    async revokeAllSessionsByUserId(userId) {
      const pool = requirePool();
      await pool.query(
        `UPDATE user_sessions
         SET revoked_at = NOW(),
             updated_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL AND deleted_at IS NULL`,
        [userId],
      );
    },

    async revokeAllSessions() {
      const pool = requirePool();
      await pool.query(
        `UPDATE user_sessions
         SET revoked_at = NOW(),
             updated_at = NOW()
         WHERE revoked_at IS NULL AND deleted_at IS NULL`,
      );
    },
  };
}

export default createAuthRepository;
