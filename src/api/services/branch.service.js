/**
 * services/branch.service.js — Nghiệp vụ lấy danh sách chi nhánh theo phạm vi quyền (UC-01).
 *
 * Đối chiếu docs/phan-quyen.md Mục 2.1 & 3:
 *  - ADMIN: được xem mọi chi nhánh.
 *  - ACCOUNTANT (v1.6 1B/4A), SALE_CSKH, BRANCH_OPS, SHIPPER: chỉ xem các chi nhánh trong phạm vi của mình;
 *    truyền `branch_id` ngoài phạm vi → ném `AppError("AUTH-002")` (403).
 */

import { ALL_ROLES } from "../config/roles.js";
import { assertBranchAccess } from "../lib/scope.js";

/**
 * Tạo service danh sách chi nhánh.
 * @param {{ branchRepository: object }} deps
 */
export function createBranchService({ branchRepository }) {
  return {
    /**
     * Liệt kê chi nhánh kèm khuôn phân trang `{ data, meta }`.
     * @param {{
     *   authUser: object,
     *   query: {
     *     branchId?: string | number | null,
     *     statuses?: string[],
     *     sortBy?: string,
     *     sortDir?: "ASC" | "DESC",
     *     page?: number,
     *     limit?: number,
     *   }
     * }} params
     */
    async listBranches({ authUser, query = {} }) {
      const {
        branchId = null,
        statuses = [],
        sortBy = "code",
        sortDir = "ASC",
        page = 1,
        limit = 20,
      } = query;

      const scope = assertBranchAccess(authUser, ALL_ROLES, branchId);
      const effectiveBranchIds = branchId != null ? [String(branchId)] : scope.branchIds;
      const isGlobal = branchId == null && scope.isGlobal;

      const { rows, total } = await branchRepository.listBranches({
        statuses,
        allowedBranchIds: effectiveBranchIds,
        isGlobal,
        sortBy,
        sortDir,
        page,
        limit,
      });

      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

      return {
        data: rows,
        meta: {
          page,
          limit,
          total,
          total_pages: totalPages,
        },
      };
    },
  };
}

export default createBranchService;
