-- Migration 010 (down) — Hoàn nguyên về schema v1.6 (sau Migration 009)

-- 1. Khôi phục ck_audit_logs_action_type về 35 mã v1.6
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
    'HISTORICAL_ORDER_CREATED',
    'USER_CREATED',
    'USER_UPDATED',
    'USER_STATUS_CHANGED',
    'USER_PASSWORD_RESET',
    'USER_SESSIONS_REVOKED'
  )
);

-- 2. Khôi phục ck_cashbook_entries_source_type (bỏ INGREDIENT_RECEIPT)
ALTER TABLE cashbook_entries DROP CONSTRAINT ck_cashbook_entries_source_type;
ALTER TABLE cashbook_entries
  ADD CONSTRAINT ck_cashbook_entries_source_type CHECK (
    source_type IN (
      'ORDER_PAYMENT',
      'ORDER_PAYMENT_REVERSAL',
      'BATCH_INGREDIENT',
      'OPERATING_EXPENSE',
      'MARKETING_EXPENSE',
      'COD_REMITTANCE',
      'OPENING_BALANCE'
    )
  );

-- 3. Xả các bảng mới theo thứ tự ngược phụ thuộc
DROP TABLE production_batch_ingredients;
DROP TABLE ingredient_stock_movements;

-- 4. Khôi phục production_batches về v1.6
ALTER TABLE production_batches DROP CONSTRAINT fk_production_batches_recipe_id;
ALTER TABLE production_batches DROP CONSTRAINT ck_production_batches_ingredient_cost_source;
ALTER TABLE production_batches DROP CONSTRAINT ck_production_batches_funding_source;
ALTER TABLE production_batches
  ADD CONSTRAINT ck_production_batches_funding_source CHECK (
    funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET')
  );
ALTER TABLE production_batches
  DROP COLUMN recipe_id,
  DROP COLUMN ingredient_cost_source;

DROP TABLE recipe_items;
DROP TABLE product_recipes;
DROP TABLE ingredient_receipts;
DROP TABLE ingredients;
