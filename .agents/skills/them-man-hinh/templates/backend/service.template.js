/**
 * Template Service — Đặt tại `src/api/services/<domain>.service.js`
 *
 * Quy ước bắt buộc:
 *  - Chứa toàn bộ luật nghiệp vụ, kiểm tra phạm vi chi nhánh (`scope.js`) và ghi `audit_logs`.
 *  - KHÔNG biết HTTP (`req`/`res`/status code); mọi lỗi đều ném `new AppError("<MÃ_LỖI>")`.
 *  - Mỗi hàm nghiệp vụ nên giữ <= 60 dòng, tách helper nhỏ khi cần.
 */

import { AppError } from "../loi.js";
import { hasGlobalScope, getAllowedBranchIds } from "../lib/scope.js";

export function createDomainService({ domainRepository, auditLogRepository }) {
  return {
    /** Lấy danh sách theo phạm vi chi nhánh của người dùng. */
    async listItems({ authUser, query }) {
      const allowedBranchIds = getAllowedBranchIds(authUser);
      if (!hasGlobalScope(authUser) && query.branchId && !allowedBranchIds.includes(query.branchId)) {
        throw new AppError("AUTH-002");
      }

      const { data, total } = await domainRepository.listItems({
        ...query,
        branchId: query.branchId ?? (hasGlobalScope(authUser) ? null : allowedBranchIds[0] ?? null),
      });

      return {
        data,
        meta: {
          page: query.page,
          limit: query.limit,
          total,
          total_pages: Math.max(1, Math.ceil(total / query.limit)),
        },
      };
    },

    /** Tạo mới bản ghi trong 1 transaction. */
    async createItem({ authUser, payload }) {
      if (!hasGlobalScope(authUser) && !getAllowedBranchIds(authUser).includes(payload.branch_id)) {
        throw new AppError("AUTH-002");
      }

      return domainRepository.withTransaction(async (client) => {
        const created = await domainRepository.insertItem(payload, client);
        if (auditLogRepository?.recordAuditLog) {
          await auditLogRepository.recordAuditLog(
            {
              actorUserId: authUser.id,
              branchId: payload.branch_id,
              actionType: "<AUDIT_ACTION>",
              entityType: "<table_name>",
              entityId: created.id,
              afterValue: created,
            },
            client,
          );
        }
        return created;
      });
    },
  };
}
