-- Migration 007 (down) — Hoàn nguyên về schema v1.3 (sau Migration 006)

-- 1. Khôi phục ck_audit_logs_action_type về 29 mã v1.3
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
    'CUSTOMER_CARE_RESUMED',
    'CUSTOMER_CREATED',
    'CUSTOMER_UPDATED',
    'CUSTOMER_OWNER_CHANGED',
    'CUSTOMER_ANONYMIZED',
    'CUSTOMER_IMPORTED',
    'LOYALTY_OPENING_BALANCE'
  )
);

-- 2. Hoàn nguyên orders
DROP INDEX IF EXISTS idx_orders_is_historical;

ALTER TABLE orders DROP CONSTRAINT ck_orders_delivery_requires_customer;
ALTER TABLE orders
  ADD CONSTRAINT ck_orders_delivery_requires_customer CHECK (
    delivery_method = 'SELF_PICKUP'
    OR (customer_id IS NOT NULL AND customer_phone_snapshot IS NOT NULL)
  );

ALTER TABLE orders DROP CONSTRAINT ck_orders_delivery_requires_address;
ALTER TABLE orders
  ADD CONSTRAINT ck_orders_delivery_requires_address CHECK (
    delivery_method = 'SELF_PICKUP'
    OR length(trim(COALESCE(delivery_address_snapshot, ''))) > 0
  );

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS ck_orders_historical_cogs_only_historical,
  DROP CONSTRAINT IF EXISTS ck_orders_historical_cogs_valid,
  DROP COLUMN IF EXISTS historical_cogs_vnd,
  DROP COLUMN IF EXISTS is_historical;
