-- Migration 004 (down) — Hoàn tác bổ sung v1.2, trả schema về đúng 22 bảng v1.1 và 19 mã audit v1.1
ALTER TABLE audit_logs DROP CONSTRAINT ck_audit_logs_action_type;
ALTER TABLE audit_logs ADD CONSTRAINT ck_audit_logs_action_type CHECK (
  action_type IN (
    'AUTH_DENIED',
    'PRODUCT_PRICE_CHANGED',
    'COMBO_CHANGED',
    'ORDER_PAID_CANCELLED',
    'FREESHIP_OVERRIDDEN',
    'INVENTORY_ALLOCATED',
    'INVENTORY_RETURNED',
    'LOYALTY_EARNED',
    'LOYALTY_REDEEMED',
    'LOYALTY_REVERTED',
    'LOYALTY_REVERT_CLAMPED',
    'REPORT_EXPORTED',
    'INVENTORY_LOSS_RECORDED',
    'INVENTORY_LOSS_ADJUSTED',
    'COD_REMITTANCE_RECORDED',
    'OPERATING_EXPENSE_CREATED',
    'OPERATING_EXPENSE_APPROVED',
    'OPERATING_EXPENSE_REJECTED',
    'MARKETING_EXPENSE_RECORDED'
  )
);

DROP TABLE IF EXISTS care_reminders;

ALTER TABLE customers
  DROP CONSTRAINT IF EXISTS ck_customers_care_pause_consistent,
  DROP CONSTRAINT IF EXISTS ck_customers_care_status,
  DROP COLUMN IF EXISTS has_active_monthly_plan,
  DROP COLUMN IF EXISTS care_paused_at,
  DROP COLUMN IF EXISTS care_pause_reason,
  DROP COLUMN IF EXISTS care_status;
