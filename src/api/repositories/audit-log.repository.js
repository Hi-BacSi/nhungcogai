/**
 * repositories/audit-log.repository.js — Ghi nhật ký thao tác nhạy cảm (UC-34, append-only).
 *
 * Chỉ có thao tác INSERT; tuyệt đối không có UPDATE hay DELETE ở v1.0.
 */

import { getPool } from "../db/pool.js";

/**
 * Tạo repository ghi `audit_logs`.
 * @param {{ pool?: import("pg").Pool | null }} [deps]
 */
export function createAuditLogRepository(deps = {}) {
  const resolvePool = () => deps.pool ?? getPool();

  return {
    /**
     * Ghi 1 dòng sự kiện bất biến vào `audit_logs`.
     *
     * `client` (tùy chọn): truyền `PoolClient` khi cần ghi nhật ký CÙNG transaction với
     * thao tác nghiệp vụ — hỏng về sau thì dòng nhật ký cũng bị rollback theo, không lệch sổ.
     *
     * @param {{
     *   actorUserId?: string | number | null,
     *   branchId?: string | number | null,
     *   actionType: string,
     *   entityType: string,
     *   entityId?: string | number | null,
     *   beforeValue?: object | null,
     *   afterValue?: object | null,
     *   reason?: string | null,
     * }} entry
     * @param {import("pg").PoolClient | null} [client]
     */
    async recordAuditLog(entry, client = null) {
      const runner = client ?? resolvePool();
      if (!runner) return null;

      const { rows } = await runner.query(
        `INSERT INTO audit_logs (
          actor_user_id,
          branch_id,
          action_type,
          entity_type,
          entity_id,
          before_value,
          after_value,
          reason
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id, created_at`,
        [
          entry.actorUserId ?? null,
          entry.branchId ?? null,
          entry.actionType,
          entry.entityType,
          entry.entityId ?? null,
          entry.beforeValue ? JSON.stringify(entry.beforeValue) : null,
          entry.afterValue ? JSON.stringify(entry.afterValue) : null,
          entry.reason ?? null,
        ],
      );
      return rows[0] ?? null;
    },
  };
}

export default createAuditLogRepository;
