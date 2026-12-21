-- Migration 005 (down) — Hoàn tác đầy đủ về trạng thái sau Migration 004 (23 bảng, 20 mã audit)

-- 1. Khôi phục ck_audit_logs_action_type 20 mã (sau 004)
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
    'MARKETING_EXPENSE_RECORDED',
    'LOYALTY_E8_SKIPPED'
  )
);

-- 2. Xóa bảng customer_care_logs
DROP TABLE IF EXISTS customer_care_logs;

-- 3. Hoàn tác mở rộng care_reminders
DROP INDEX IF EXISTS idx_care_reminders_parent_id;

DROP INDEX IF EXISTS uq_care_reminders_source_order_active;
CREATE UNIQUE INDEX uq_care_reminders_source_order_active
  ON care_reminders (source_order_id)
  WHERE deleted_at IS NULL;

ALTER TABLE care_reminders DROP CONSTRAINT ck_care_reminders_reminder_days;
ALTER TABLE care_reminders
  ADD CONSTRAINT ck_care_reminders_reminder_days CHECK (reminder_days BETWEEN 1 AND 30);

ALTER TABLE care_reminders
  DROP CONSTRAINT ck_care_reminders_parent_not_self,
  DROP CONSTRAINT fk_care_reminders_parent_reminder_id,
  DROP COLUMN parent_reminder_id;
