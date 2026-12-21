-- Migration 003 (down) — Hoàn tác bổ sung v1.1, trả schema về đúng 16 bảng v1.0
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
    'REPORT_EXPORTED'
  )
);

DROP TABLE IF EXISTS marketing_expense_allocations;
DROP TABLE IF EXISTS marketing_expenses;
DROP TABLE IF EXISTS operating_expenses;
DROP TABLE IF EXISTS cod_remittances;
DROP TABLE IF EXISTS cashbook_entries;
DROP TABLE IF EXISTS inventory_losses;
