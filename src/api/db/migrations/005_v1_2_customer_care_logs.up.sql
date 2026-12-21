-- Migration 005 (up) — Phạm vi v1.2: UC-26 (Cập nhật kết quả chăm sóc khách hàng)
-- Bổ sung thuần: mở rộng care_reminders (nhắc nối tiếp), tạo bảng customer_care_logs,
-- mở rộng ck_audit_logs_action_type thêm 3 mã (20 -> 23 mã).
-- KHÔNG sửa 001–004; tương thích ngược khi rollback container về v1.1/v1.0.

-- 1. Mở rộng care_reminders cho lịch nhắc nối tiếp (UC-26: STILL_HAS_STOCK / UNREACHABLE)
ALTER TABLE care_reminders
  ADD COLUMN parent_reminder_id BIGINT NULL,
  ADD CONSTRAINT fk_care_reminders_parent_reminder_id FOREIGN KEY (parent_reminder_id)
    REFERENCES care_reminders (id) ON DELETE RESTRICT,
  ADD CONSTRAINT ck_care_reminders_parent_not_self
    CHECK (parent_reminder_id IS NULL OR parent_reminder_id <> id);

ALTER TABLE care_reminders DROP CONSTRAINT ck_care_reminders_reminder_days;
ALTER TABLE care_reminders
  ADD CONSTRAINT ck_care_reminders_reminder_days CHECK (reminder_days BETWEEN 1 AND 366);

DROP INDEX IF EXISTS uq_care_reminders_source_order_active;
CREATE UNIQUE INDEX uq_care_reminders_source_order_active
  ON care_reminders (source_order_id)
  WHERE parent_reminder_id IS NULL AND deleted_at IS NULL;

CREATE INDEX idx_care_reminders_parent_id
  ON care_reminders (parent_reminder_id)
  WHERE parent_reminder_id IS NOT NULL AND deleted_at IS NULL;

-- 2. Bảng customer_care_logs — Lịch sử chăm sóc khách hàng (append-only, UC-26)
CREATE TABLE customer_care_logs (
  id BIGSERIAL,
  branch_id BIGINT NULL,
  customer_id BIGINT NOT NULL,
  care_reminder_id BIGINT NULL,
  actor_user_id BIGINT NOT NULL,
  outcome_code TEXT NOT NULL,
  taste_reason TEXT NULL,
  next_follow_up_date DATE NULL,
  follow_up_reminder_id BIGINT NULL,
  note TEXT NULL,
  contacted_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_customer_care_logs PRIMARY KEY (id),
  CONSTRAINT fk_customer_care_logs_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_care_logs_customer_id FOREIGN KEY (customer_id)
    REFERENCES customers (id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_care_logs_care_reminder_id FOREIGN KEY (care_reminder_id)
    REFERENCES care_reminders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_care_logs_actor_user_id FOREIGN KEY (actor_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_care_logs_follow_up_reminder_id FOREIGN KEY (follow_up_reminder_id)
    REFERENCES care_reminders (id) ON DELETE RESTRICT,
  CONSTRAINT ck_customer_care_logs_outcome_code CHECK (
    outcome_code IN (
      'REORDERED',
      'STILL_HAS_STOCK',
      'TASTE_MISMATCH',
      'UNREACHABLE',
      'NOTE_ADDED',
      'CARE_RESUMED'
    )
  ),
  CONSTRAINT ck_customer_care_logs_taste_reason CHECK (
    outcome_code <> 'TASTE_MISMATCH'
    OR (taste_reason IS NOT NULL AND length(btrim(taste_reason)) > 0)
  ),
  CONSTRAINT ck_customer_care_logs_follow_up_date CHECK (
    outcome_code NOT IN ('STILL_HAS_STOCK', 'UNREACHABLE')
    OR next_follow_up_date IS NOT NULL
  ),
  CONSTRAINT ck_customer_care_logs_note_required CHECK (
    outcome_code <> 'NOTE_ADDED'
    OR (note IS NOT NULL AND length(btrim(note)) > 0)
  )
);

CREATE UNIQUE INDEX uq_customer_care_logs_reminder_outcome
  ON customer_care_logs (care_reminder_id)
  WHERE care_reminder_id IS NOT NULL
    AND outcome_code IN ('REORDERED', 'STILL_HAS_STOCK', 'TASTE_MISMATCH', 'UNREACHABLE')
    AND deleted_at IS NULL;

CREATE INDEX idx_customer_care_logs_customer_contacted
  ON customer_care_logs (customer_id, contacted_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_customer_care_logs_actor_contacted
  ON customer_care_logs (actor_user_id, contacted_at DESC)
  WHERE deleted_at IS NULL;

-- 3. Mở rộng ck_audit_logs_action_type thêm 3 mã UC-26 (20 -> 23 mã)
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
