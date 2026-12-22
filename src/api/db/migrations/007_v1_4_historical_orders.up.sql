-- Migration 007 (up) — v1.4 Nhập tay đơn hàng lịch sử (UC-37)
-- Thuần bổ sung, tương thích ngược 100% với v1.3.0; không sửa 001–006.

-- 1. Bổ sung cột & ràng buộc cho orders
ALTER TABLE orders
  ADD COLUMN is_historical BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN historical_cogs_vnd INTEGER NULL;

ALTER TABLE orders
  ADD CONSTRAINT ck_orders_historical_cogs_valid CHECK (
    historical_cogs_vnd IS NULL OR historical_cogs_vnd >= 0
  ),
  ADD CONSTRAINT ck_orders_historical_cogs_only_historical CHECK (
    NOT is_historical OR historical_cogs_vnd IS NOT NULL
  );

ALTER TABLE orders DROP CONSTRAINT ck_orders_delivery_requires_address;
ALTER TABLE orders
  ADD CONSTRAINT ck_orders_delivery_requires_address CHECK (
    delivery_method = 'SELF_PICKUP'
    OR is_historical = true
    OR length(trim(COALESCE(delivery_address_snapshot, ''))) > 0
  );

ALTER TABLE orders DROP CONSTRAINT ck_orders_delivery_requires_customer;
ALTER TABLE orders
  ADD CONSTRAINT ck_orders_delivery_requires_customer CHECK (
    delivery_method = 'SELF_PICKUP'
    OR is_historical = true
    OR (customer_id IS NOT NULL AND customer_phone_snapshot IS NOT NULL)
  );

CREATE INDEX idx_orders_is_historical
  ON orders (branch_id, is_historical)
  WHERE deleted_at IS NULL;

-- 2. Mở rộng ck_audit_logs_action_type thêm HISTORICAL_ORDER_CREATED (29 -> 30 mã)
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
    'LOYALTY_OPENING_BALANCE',
    'HISTORICAL_ORDER_CREATED'
  )
);
