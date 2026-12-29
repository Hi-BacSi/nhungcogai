-- Migration 011 (up) — Danh mục nhãn khách hàng dùng chung (UC-35, SCR-16, Mức 2)
-- Thuần bổ sung: thêm bảng customer_tags, seed 8 nhãn chuẩn, mở rộng ck_audit_logs_action_type (40 -> 42).

-- 1. Bảng danh mục nhãn dùng chung
CREATE TABLE customer_tags (
  id BIGSERIAL NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by_user_id BIGINT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_customer_tags PRIMARY KEY (id),
  CONSTRAINT fk_customer_tags_created_by_user_id
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_customer_tags_name_length
    CHECK (length(trim(name)) BETWEEN 1 AND 50)
);

-- 2. Chỉ mục chặn trùng tên không phân biệt hoa/thường & khoảng trắng + phục vụ truy vấn lọc/sắp xếp
CREATE UNIQUE INDEX uq_customer_tags_name_active
  ON customer_tags (LOWER(TRIM(name)))
  WHERE deleted_at IS NULL;

CREATE INDEX idx_customer_tags_active_name
  ON customer_tags (is_active, LOWER(name))
  WHERE deleted_at IS NULL;

-- 3. Seed idempotent 8 nhãn chuẩn hiện tại (created_by_user_id = NULL)
INSERT INTO customer_tags (name, is_active, created_by_user_id)
VALUES
  ('Khách VIP', true, NULL),
  ('Khách quen', true, NULL),
  ('Bạn founder', true, NULL),
  ('Khách sỉ / Đặt tiệc', true, NULL),
  ('Thích ít ngọt', true, NULL),
  ('Giao giờ hành chính', true, NULL),
  ('Giao cuối tuần', true, NULL),
  ('Khách văn phòng', true, NULL)
ON CONFLICT (LOWER(TRIM(name))) WHERE deleted_at IS NULL DO NOTHING;

-- 4. Mở rộng ck_audit_logs_action_type thêm 2 mã (40 -> 42 mã)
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
    'USER_SESSIONS_REVOKED',
    'INGREDIENT_CREATED',
    'INGREDIENT_RECEIPT_RECORDED',
    'INGREDIENT_STOCK_ADJUSTED',
    'RECIPE_CREATED',
    'RECIPE_UPDATED',
    'CUSTOMER_TAG_CREATED',
    'CUSTOMER_TAG_UPDATED'
  )
);
