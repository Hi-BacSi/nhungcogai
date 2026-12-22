-- Migration 006 (up) — Phạm vi v1.3: UC-35 (Quản lý hồ sơ & danh sách khách hàng) + nền UC-36
-- Bổ sung thuần: mở rộng customers (8 cột mới + nới phone khi ẩn danh + backfill primary_branch_id),
-- nới customer_loyalty_ledgers.order_id cho OPENING_BALANCE, nới care_reminders.source_order_id
-- cho nhắc gọi đầu tiên thủ công, mở rộng ck_audit_logs_action_type 23 -> 29 mã.
-- KHÔNG sửa 001–005; tương thích ngược 100% khi rollback container về v1.2/v1.1/v1.0.

-- 1. Mở rộng customers
ALTER TABLE customers
  ADD COLUMN primary_branch_id BIGINT NULL,
  ADD COLUMN source_channel TEXT NULL,
  ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN note TEXT NULL,
  ADD COLUMN has_prior_delivery_history BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN is_anonymized BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN anonymized_at timestamptz NULL,
  ADD COLUMN anonymized_reason TEXT NULL,
  ADD CONSTRAINT fk_customers_primary_branch_id FOREIGN KEY (primary_branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT;

-- Nới phone cho phép NULL chỉ khi khách đã ẩn danh (Cách A, NĐ 13/2023)
ALTER TABLE customers ALTER COLUMN phone DROP NOT NULL;

ALTER TABLE customers DROP CONSTRAINT ck_customers_phone_format;
ALTER TABLE customers
  ADD CONSTRAINT ck_customers_phone_format CHECK (
    (is_anonymized = true AND phone IS NULL)
    OR (is_anonymized = false AND phone IS NOT NULL AND phone ~ '^0[0-9]{9}$')
  ),
  ADD CONSTRAINT ck_customers_source_channel CHECK (
    source_channel IS NULL
    OR source_channel IN ('ZALO', 'FACEBOOK', 'TIKTOK', 'REFERRAL', 'WALK_IN', 'OTHER')
  ),
  ADD CONSTRAINT ck_customers_tags_max CHECK (cardinality(tags) <= 5),
  ADD CONSTRAINT ck_customers_note_length CHECK (note IS NULL OR length(note) <= 500),
  ADD CONSTRAINT ck_customers_anonymized_consistent CHECK (
    (
      is_anonymized = false
      AND anonymized_at IS NULL
      AND anonymized_reason IS NULL
    )
    OR (
      is_anonymized = true
      AND anonymized_at IS NOT NULL
      AND length(btrim(COALESCE(anonymized_reason, ''))) > 0
      AND phone IS NULL
    )
  );

-- Backfill primary_branch_id cho khách hiện có:
-- ưu tiên chi nhánh của đơn hàng gần nhất -> care_reminders gần nhất -> chi nhánh ACTIVE đầu tiên (SG)
UPDATE customers c
SET primary_branch_id = COALESCE(
  (
    SELECT o.branch_id
    FROM orders o
    WHERE o.customer_id = c.id AND o.deleted_at IS NULL
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT 1
  ),
  (
    SELECT cr.branch_id
    FROM care_reminders cr
    WHERE cr.customer_id = c.id AND cr.deleted_at IS NULL
    ORDER BY cr.created_at DESC, cr.id DESC
    LIMIT 1
  ),
  (
    SELECT b.id
    FROM branches b
    WHERE b.deleted_at IS NULL AND b.status = 'ACTIVE'
    ORDER BY b.id ASC
    LIMIT 1
  )
)
WHERE c.primary_branch_id IS NULL;

DROP INDEX IF EXISTS uq_customers_phone_active;
CREATE UNIQUE INDEX uq_customers_phone_active
  ON customers (phone)
  WHERE phone IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX idx_customers_primary_branch_id
  ON customers (primary_branch_id, deleted_at)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_customers_tags_gin
  ON customers USING gin (tags);

-- 2. Nới customer_loyalty_ledgers cho bút toán khởi tạo OPENING_BALANCE (UC-35)
ALTER TABLE customer_loyalty_ledgers ALTER COLUMN order_id DROP NOT NULL;

ALTER TABLE customer_loyalty_ledgers DROP CONSTRAINT ck_customer_loyalty_ledgers_event_type;
ALTER TABLE customer_loyalty_ledgers
  ADD CONSTRAINT ck_customer_loyalty_ledgers_event_type CHECK (
    event_type IN ('EARN', 'REDEEM', 'EARN_REVERT', 'REDEEM_REVERT', 'OPENING_BALANCE')
  );

ALTER TABLE customer_loyalty_ledgers DROP CONSTRAINT ck_customer_loyalty_ledgers_delta_consistency;
ALTER TABLE customer_loyalty_ledgers
  ADD CONSTRAINT ck_customer_loyalty_ledgers_delta_consistency CHECK (
    (event_type = 'EARN' AND order_id IS NOT NULL AND delta_stamps = 1)
    OR (event_type = 'REDEEM' AND order_id IS NOT NULL AND delta_stamps = -5)
    OR (event_type = 'EARN_REVERT' AND order_id IS NOT NULL AND delta_stamps = -1)
    OR (event_type = 'REDEEM_REVERT' AND order_id IS NOT NULL AND delta_stamps = 5)
    OR (
      event_type = 'OPENING_BALANCE'
      AND order_id IS NULL
      AND delta_stamps BETWEEN 1 AND 4
      AND length(btrim(COALESCE(note, ''))) > 0
    )
  );

CREATE UNIQUE INDEX uq_customer_loyalty_ledgers_customer_opening
  ON customer_loyalty_ledgers (customer_id)
  WHERE event_type = 'OPENING_BALANCE';

-- 3. Nới care_reminders cho nhắc gọi đầu tiên thủ công (source_order_id = NULL, UC-35)
ALTER TABLE care_reminders
  ALTER COLUMN source_order_id DROP NOT NULL,
  ALTER COLUMN paid_box_quantity DROP NOT NULL;

ALTER TABLE care_reminders DROP CONSTRAINT ck_care_reminders_paid_box_positive;
ALTER TABLE care_reminders
  ADD CONSTRAINT ck_care_reminders_source_order_paid_box CHECK (
    (source_order_id IS NOT NULL AND paid_box_quantity IS NOT NULL AND paid_box_quantity > 0)
    OR (source_order_id IS NULL AND paid_box_quantity IS NULL)
  );

DROP INDEX IF EXISTS uq_care_reminders_source_order_active;
CREATE UNIQUE INDEX uq_care_reminders_source_order_active
  ON care_reminders (source_order_id)
  WHERE source_order_id IS NOT NULL
    AND parent_reminder_id IS NULL
    AND deleted_at IS NULL;

-- 4. Mở rộng ck_audit_logs_action_type thêm 6 mã UC-35/UC-36 (23 -> 29 mã)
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
