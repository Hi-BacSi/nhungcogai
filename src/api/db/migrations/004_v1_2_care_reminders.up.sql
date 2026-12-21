-- Migration 004 (up) — Phạm vi v1.2: UC-25 (Nhắc gọi khách hàng mua lại) + đóng TD-025
-- Bổ sung thuần 4 cột chăm sóc trên customers + bảng care_reminders + mở rộng ck_audit_logs_action_type thêm LOYALTY_E8_SKIPPED (giữ nguyên 19 mã v1.1).
-- KHÔNG sửa 001–003; tương thích ngược khi rollback container về v1.1/v1.0.

-- 1. Mở rộng bảng customers cho trạng thái chăm sóc (E2) và cờ gói tháng hoạt động (E2 / TC-105)
ALTER TABLE customers
  ADD COLUMN care_status TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN care_pause_reason TEXT NULL,
  ADD COLUMN care_paused_at timestamptz NULL,
  ADD COLUMN has_active_monthly_plan BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT ck_customers_care_status
    CHECK (care_status IN ('ACTIVE', 'PAUSED')),
  ADD CONSTRAINT ck_customers_care_pause_consistent
    CHECK (
      (care_status = 'ACTIVE' AND care_paused_at IS NULL)
      OR (care_status = 'PAUSED' AND care_paused_at IS NOT NULL)
    );

-- 2. Bảng care_reminders — Lịch nhắc gọi khách hàng mua lại (UC-25, UC-26)
CREATE TABLE care_reminders (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  customer_id BIGINT NOT NULL,
  source_order_id BIGINT NOT NULL,
  assigned_sale_user_id BIGINT NOT NULL,
  paid_box_quantity INTEGER NOT NULL,
  reminder_days INTEGER NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  superseded_by_reminder_id BIGINT NULL,
  closed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_care_reminders PRIMARY KEY (id),
  CONSTRAINT fk_care_reminders_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_care_reminders_customer_id FOREIGN KEY (customer_id)
    REFERENCES customers (id) ON DELETE RESTRICT,
  CONSTRAINT fk_care_reminders_source_order_id FOREIGN KEY (source_order_id)
    REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_care_reminders_assigned_sale_user_id FOREIGN KEY (assigned_sale_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_care_reminders_superseded_by_reminder_id FOREIGN KEY (superseded_by_reminder_id)
    REFERENCES care_reminders (id) ON DELETE RESTRICT,
  CONSTRAINT ck_care_reminders_paid_box_positive CHECK (paid_box_quantity > 0),
  CONSTRAINT ck_care_reminders_reminder_days CHECK (reminder_days BETWEEN 1 AND 30),
  CONSTRAINT ck_care_reminders_status CHECK (
    status IN ('PENDING', 'COMPLETED', 'SUPERSEDED', 'CANCELLED')
  ),
  CONSTRAINT ck_care_reminders_closed_consistent CHECK (
    (status = 'PENDING' AND closed_at IS NULL)
    OR (status <> 'PENDING' AND closed_at IS NOT NULL)
  ),
  CONSTRAINT ck_care_reminders_superseded_consistent CHECK (
    status = 'SUPERSEDED' OR superseded_by_reminder_id IS NULL
  )
);

CREATE UNIQUE INDEX uq_care_reminders_customer_pending
  ON care_reminders (customer_id)
  WHERE status = 'PENDING' AND deleted_at IS NULL;

CREATE UNIQUE INDEX uq_care_reminders_source_order_active
  ON care_reminders (source_order_id)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_care_reminders_owner_status_due
  ON care_reminders (assigned_sale_user_id, status, due_date ASC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_care_reminders_branch_status_due
  ON care_reminders (branch_id, status, due_date ASC)
  WHERE deleted_at IS NULL;

-- 3. Mở rộng ck_audit_logs_action_type thêm LOYALTY_E8_SKIPPED (đóng TD-025)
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
