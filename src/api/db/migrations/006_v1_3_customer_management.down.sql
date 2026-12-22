-- Migration 006 (down) — Hoàn nguyên về schema v1.2 (sau Migration 005)

-- 1. Khôi phục ck_audit_logs_action_type về 23 mã v1.2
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
    'LOYALTY_E8_SKIPPED',
    'CARE_OUTCOME_RECORDED',
    'CUSTOMER_CARE_PAUSED',
    'CUSTOMER_CARE_RESUMED'
  )
);

-- 2. Hoàn nguyên care_reminders
DROP INDEX IF EXISTS uq_care_reminders_source_order_active;
DELETE FROM care_reminders WHERE source_order_id IS NULL;
ALTER TABLE care_reminders
  ALTER COLUMN source_order_id SET NOT NULL,
  ALTER COLUMN paid_box_quantity SET NOT NULL;

ALTER TABLE care_reminders DROP CONSTRAINT ck_care_reminders_source_order_paid_box;
ALTER TABLE care_reminders
  ADD CONSTRAINT ck_care_reminders_paid_box_positive CHECK (paid_box_quantity > 0);

CREATE UNIQUE INDEX uq_care_reminders_source_order_active
  ON care_reminders (source_order_id)
  WHERE parent_reminder_id IS NULL AND deleted_at IS NULL;

-- 3. Hoàn nguyên customer_loyalty_ledgers
DROP INDEX IF EXISTS uq_customer_loyalty_ledgers_customer_opening;
DELETE FROM customer_loyalty_ledgers WHERE event_type = 'OPENING_BALANCE';
ALTER TABLE customer_loyalty_ledgers ALTER COLUMN order_id SET NOT NULL;

ALTER TABLE customer_loyalty_ledgers DROP CONSTRAINT ck_customer_loyalty_ledgers_delta_consistency;
ALTER TABLE customer_loyalty_ledgers
  ADD CONSTRAINT ck_customer_loyalty_ledgers_delta_consistency CHECK (
    (event_type = 'EARN' AND delta_stamps = 1)
    OR (event_type = 'REDEEM' AND delta_stamps = -5)
    OR (event_type = 'EARN_REVERT' AND delta_stamps = -1)
    OR (event_type = 'REDEEM_REVERT' AND delta_stamps = 5)
  );

ALTER TABLE customer_loyalty_ledgers DROP CONSTRAINT ck_customer_loyalty_ledgers_event_type;
ALTER TABLE customer_loyalty_ledgers
  ADD CONSTRAINT ck_customer_loyalty_ledgers_event_type CHECK (
    event_type IN ('EARN', 'REDEEM', 'EARN_REVERT', 'REDEEM_REVERT')
  );

-- 4. Hoàn nguyên customers
DROP INDEX IF EXISTS idx_customers_tags_gin;
DROP INDEX IF EXISTS idx_customers_primary_branch_id;

DROP INDEX IF EXISTS uq_customers_phone_active;
CREATE UNIQUE INDEX uq_customers_phone_active
  ON customers (phone)
  WHERE deleted_at IS NULL;

ALTER TABLE customers DROP CONSTRAINT IF EXISTS ck_customers_anonymized_consistent;
ALTER TABLE customers DROP CONSTRAINT IF EXISTS ck_customers_note_length;
ALTER TABLE customers DROP CONSTRAINT IF EXISTS ck_customers_tags_max;
ALTER TABLE customers DROP CONSTRAINT IF EXISTS ck_customers_source_channel;

ALTER TABLE customers DROP CONSTRAINT ck_customers_phone_format;
ALTER TABLE customers
  ADD CONSTRAINT ck_customers_phone_format CHECK (phone ~ '^0[0-9]{9}$');
ALTER TABLE customers ALTER COLUMN phone SET NOT NULL;

ALTER TABLE customers DROP CONSTRAINT IF EXISTS fk_customers_primary_branch_id;
ALTER TABLE customers
  DROP COLUMN IF EXISTS anonymized_reason,
  DROP COLUMN IF EXISTS anonymized_at,
  DROP COLUMN IF EXISTS is_anonymized,
  DROP COLUMN IF EXISTS has_prior_delivery_history,
  DROP COLUMN IF EXISTS note,
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS source_channel,
  DROP COLUMN IF EXISTS primary_branch_id;
