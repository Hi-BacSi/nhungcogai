/**
 * config/roles.js — Nguồn duy nhất định nghĩa vai trò, phạm vi và mã sự kiện nhật ký.
 *
 * Đối chiếu:
 *  - docs/phan-quyen.md (5 chức vụ cốt lõi, mô hình 2 trục Role x Branch Scope)
 *  - docs/database/so-do.md (Mục 3.2 roles, Mục 3.4 user_branch_roles, Mục 3.15 audit_logs)
 */

export const ROLES = Object.freeze({
  ADMIN: "ADMIN",
  SALE_CSKH: "SALE_CSKH",
  BRANCH_OPS: "BRANCH_OPS",
  SHIPPER: "SHIPPER",
  ACCOUNTANT: "ACCOUNTANT",
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

export const SCOPE_TYPES = Object.freeze({
  GLOBAL: "GLOBAL",
  BRANCH: "BRANCH",
});

/** Ràng buộc phạm vi bắt buộc cho từng chức vụ theo docs/phan-quyen.md. */
export const ROLE_SCOPE_RULES = Object.freeze({
  [ROLES.ADMIN]: { requireGlobal: true, requireSingleBranch: false },
  [ROLES.ACCOUNTANT]: { requireGlobal: true, requireSingleBranch: false },
  [ROLES.BRANCH_OPS]: { requireGlobal: false, requireSingleBranch: true },
  [ROLES.SALE_CSKH]: { requireGlobal: false, requireSingleBranch: false },
  [ROLES.SHIPPER]: { requireGlobal: false, requireSingleBranch: false },
});

/** Mã loại sự kiện cho bảng audit_logs (append-only, UC-34). */
export const AUDIT_ACTIONS = Object.freeze({
  AUTH_DENIED: "AUTH_DENIED",
  PRODUCT_PRICE_CHANGED: "PRODUCT_PRICE_CHANGED",
  COMBO_CHANGED: "COMBO_CHANGED",
  ORDER_PAID_CANCELLED: "ORDER_PAID_CANCELLED",
  FREESHIP_OVERRIDDEN: "FREESHIP_OVERRIDDEN",
  INVENTORY_ALLOCATED: "INVENTORY_ALLOCATED",
  INVENTORY_RETURNED: "INVENTORY_RETURNED",
  LOYALTY_EARNED: "LOYALTY_EARNED",
  LOYALTY_REDEEMED: "LOYALTY_REDEEMED",
  LOYALTY_REVERTED: "LOYALTY_REVERTED",
  LOYALTY_REVERT_CLAMPED: "LOYALTY_REVERT_CLAMPED",
  LOYALTY_E8_SKIPPED: "LOYALTY_E8_SKIPPED",
  REPORT_EXPORTED: "REPORT_EXPORTED",
  INVENTORY_LOSS_RECORDED: "INVENTORY_LOSS_RECORDED",
  INVENTORY_LOSS_ADJUSTED: "INVENTORY_LOSS_ADJUSTED",
  COD_REMITTANCE_RECORDED: "COD_REMITTANCE_RECORDED",
  OPERATING_EXPENSE_CREATED: "OPERATING_EXPENSE_CREATED",
  OPERATING_EXPENSE_APPROVED: "OPERATING_EXPENSE_APPROVED",
  OPERATING_EXPENSE_REJECTED: "OPERATING_EXPENSE_REJECTED",
  MARKETING_EXPENSE_RECORDED: "MARKETING_EXPENSE_RECORDED",
  CARE_OUTCOME_RECORDED: "CARE_OUTCOME_RECORDED",
  CUSTOMER_CARE_PAUSED: "CUSTOMER_CARE_PAUSED",
  CUSTOMER_CARE_RESUMED: "CUSTOMER_CARE_RESUMED",
});
