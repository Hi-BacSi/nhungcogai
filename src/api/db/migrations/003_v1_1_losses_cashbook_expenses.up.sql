-- Migration 003 (up) — Phạm vi v1.1: Hao hụt, Sổ quỹ, Chi phí vận hành & Marketing
-- Bổ sung thuần 6 bảng mới + mở rộng ck_audit_logs_action_type (giữ nguyên 12 mã v1.0).
-- KHÔNG sửa 001_init_auth_and_audit và 002_init_orders_and_catalog; tương thích ngược 100% khi rollback về v1.0.

-- 1. inventory_losses — Sổ hao hụt & xuất không thu tiền (append-only, UC-07)
CREATE TABLE inventory_losses (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  production_batch_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  recorded_by_user_id BIGINT NOT NULL,
  adjustment_of_loss_id BIGINT NULL,
  quantity INTEGER NOT NULL,
  reason_code TEXT NOT NULL,
  unit_actual_cost_vnd INTEGER NOT NULL,
  total_loss_value_vnd INTEGER GENERATED ALWAYS AS (quantity * unit_actual_cost_vnd) STORED,
  note TEXT NULL,
  recorded_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_inventory_losses PRIMARY KEY (id),
  CONSTRAINT fk_inventory_losses_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_losses_production_batch_id FOREIGN KEY (production_batch_id)
    REFERENCES production_batches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_losses_product_id FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_losses_recorded_by_user_id FOREIGN KEY (recorded_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_losses_adjustment_of_loss_id FOREIGN KEY (adjustment_of_loss_id)
    REFERENCES inventory_losses (id) ON DELETE RESTRICT,
  CONSTRAINT ck_inventory_losses_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_inventory_losses_quantity_consistency CHECK (
    (adjustment_of_loss_id IS NULL AND quantity > 0)
    OR (adjustment_of_loss_id IS NOT NULL AND quantity <> 0)
  ),
  CONSTRAINT ck_inventory_losses_reason_code CHECK (
    reason_code IN (
      'EXPIRED_DISPOSAL',
      'CUSTOMER_SAMPLE',
      'INTERNAL_CONSUMPTION',
      'DAMAGED_STORAGE_TRANSIT'
    )
  ),
  CONSTRAINT ck_inventory_losses_unit_actual_cost_positive CHECK (unit_actual_cost_vnd > 0),
  CONSTRAINT ck_inventory_losses_adjustment_requires_note CHECK (
    adjustment_of_loss_id IS NULL OR length(trim(COALESCE(note, ''))) > 0
  )
);

CREATE INDEX idx_inventory_losses_branch_recorded
  ON inventory_losses (branch_id, recorded_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_inventory_losses_batch_recorded
  ON inventory_losses (production_batch_id, recorded_at DESC)
  WHERE deleted_at IS NULL;

-- 2. cashbook_entries — Sổ quỹ thu chi chi nhánh (append-only, UC-31)
CREATE TABLE cashbook_entries (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  created_by_user_id BIGINT NOT NULL,
  direction TEXT NOT NULL,
  payment_channel TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id BIGINT NULL,
  amount_vnd INTEGER NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT NOW(),
  note TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_cashbook_entries PRIMARY KEY (id),
  CONSTRAINT fk_cashbook_entries_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_cashbook_entries_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_cashbook_entries_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_cashbook_entries_direction CHECK (direction IN ('IN', 'OUT')),
  CONSTRAINT ck_cashbook_entries_payment_channel CHECK (
    payment_channel IN ('CASH', 'BANK_TRANSFER')
  ),
  CONSTRAINT ck_cashbook_entries_source_type CHECK (
    source_type IN (
      'ORDER_PAYMENT',
      'ORDER_PAYMENT_REVERSAL',
      'BATCH_INGREDIENT',
      'OPERATING_EXPENSE',
      'MARKETING_EXPENSE',
      'COD_REMITTANCE',
      'OPENING_BALANCE'
    )
  ),
  CONSTRAINT ck_cashbook_entries_amount_positive CHECK (amount_vnd > 0)
);

CREATE UNIQUE INDEX uq_cashbook_entries_source
  ON cashbook_entries (source_type, source_id)
  WHERE source_id IS NOT NULL;

CREATE INDEX idx_cashbook_entries_branch_occurred
  ON cashbook_entries (branch_id, occurred_at DESC)
  WHERE deleted_at IS NULL;

-- 3. cod_remittances — Phiếu nộp tiền thu hộ của Shipper (append-only, UC-31)
CREATE TABLE cod_remittances (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  shipper_user_id BIGINT NOT NULL,
  recorded_by_user_id BIGINT NOT NULL,
  payment_channel TEXT NOT NULL,
  expected_amount_vnd INTEGER NOT NULL,
  remitted_amount_vnd INTEGER NOT NULL,
  variance_vnd INTEGER GENERATED ALWAYS AS (remitted_amount_vnd - expected_amount_vnd) STORED,
  note TEXT NULL,
  remitted_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_cod_remittances PRIMARY KEY (id),
  CONSTRAINT fk_cod_remittances_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_cod_remittances_shipper_user_id FOREIGN KEY (shipper_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_cod_remittances_recorded_by_user_id FOREIGN KEY (recorded_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_cod_remittances_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_cod_remittances_payment_channel CHECK (
    payment_channel IN ('CASH', 'BANK_TRANSFER')
  ),
  CONSTRAINT ck_cod_remittances_expected_non_negative CHECK (expected_amount_vnd >= 0),
  CONSTRAINT ck_cod_remittances_remitted_positive CHECK (remitted_amount_vnd > 0),
  CONSTRAINT ck_cod_remittances_variance_requires_note CHECK (
    remitted_amount_vnd = expected_amount_vnd
    OR length(trim(COALESCE(note, ''))) > 0
  )
);

CREATE INDEX idx_cod_remittances_branch_remitted
  ON cod_remittances (branch_id, remitted_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_cod_remittances_shipper_remitted
  ON cod_remittances (shipper_user_id, remitted_at DESC)
  WHERE deleted_at IS NULL;

-- 4. operating_expenses — Phiếu chi vận hành chi nhánh (UC-29)
CREATE TABLE operating_expenses (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  created_by_user_id BIGINT NOT NULL,
  reviewed_by_user_id BIGINT NULL,
  category TEXT NOT NULL,
  expense_date DATE NOT NULL,
  amount_vnd INTEGER NOT NULL,
  funding_source TEXT NOT NULL DEFAULT 'BRANCH_FUND',
  payment_channel TEXT NOT NULL DEFAULT 'CASH',
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
  note TEXT NULL,
  rejection_reason TEXT NULL,
  reviewed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_operating_expenses PRIMARY KEY (id),
  CONSTRAINT fk_operating_expenses_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_operating_expenses_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_operating_expenses_reviewed_by_user_id FOREIGN KEY (reviewed_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_operating_expenses_category CHECK (
    category IN (
      'DELIVERY_FUEL',
      'FRIDGE_ELECTRICITY',
      'PACKAGING_SUPPLIES',
      'OTHER_OPERATING'
    )
  ),
  CONSTRAINT ck_operating_expenses_amount_positive CHECK (amount_vnd > 0),
  CONSTRAINT ck_operating_expenses_funding_source CHECK (
    funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET')
  ),
  CONSTRAINT ck_operating_expenses_payment_channel CHECK (
    payment_channel IN ('CASH', 'BANK_TRANSFER')
  ),
  CONSTRAINT ck_operating_expenses_status CHECK (
    status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')
  ),
  CONSTRAINT ck_operating_expenses_rejected_requires_reason CHECK (
    status <> 'REJECTED' OR length(trim(COALESCE(rejection_reason, ''))) > 0
  ),
  CONSTRAINT ck_operating_expenses_reviewed_consistent CHECK (
    (status = 'PENDING_APPROVAL' AND reviewed_by_user_id IS NULL AND reviewed_at IS NULL)
    OR (
      status <> 'PENDING_APPROVAL'
      AND reviewed_by_user_id IS NOT NULL
      AND reviewed_at IS NOT NULL
    )
  )
);

CREATE INDEX idx_operating_expenses_branch_status_date
  ON operating_expenses (branch_id, expense_date DESC)
  WHERE deleted_at IS NULL;

-- 5. marketing_expenses — Khoản chi marketing theo chi nhánh (UC-30)
CREATE TABLE marketing_expenses (
  id BIGSERIAL,
  created_by_user_id BIGINT NOT NULL,
  category TEXT NOT NULL,
  expense_date DATE NOT NULL,
  total_amount_vnd INTEGER NOT NULL,
  funding_source TEXT NOT NULL DEFAULT 'BRANCH_FUND',
  payment_channel TEXT NOT NULL DEFAULT 'CASH',
  note TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_marketing_expenses PRIMARY KEY (id),
  CONSTRAINT fk_marketing_expenses_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_marketing_expenses_category CHECK (
    category IN ('ADS', 'LABELS', 'PACKAGING', 'PHOTOGRAPHY', 'OTHER_MARKETING')
  ),
  CONSTRAINT ck_marketing_expenses_total_amount_positive CHECK (total_amount_vnd > 0),
  CONSTRAINT ck_marketing_expenses_funding_source CHECK (
    funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET')
  ),
  CONSTRAINT ck_marketing_expenses_payment_channel CHECK (
    payment_channel IN ('CASH', 'BANK_TRANSFER')
  )
);

CREATE INDEX idx_marketing_expenses_date
  ON marketing_expenses (expense_date DESC)
  WHERE deleted_at IS NULL;

-- 6. marketing_expense_allocations — Phân bổ chi phí marketing theo chi nhánh (append-only, UC-30)
CREATE TABLE marketing_expense_allocations (
  id BIGSERIAL,
  marketing_expense_id BIGINT NOT NULL,
  branch_id BIGINT NOT NULL,
  allocated_amount_vnd INTEGER NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_marketing_expense_allocations PRIMARY KEY (id),
  CONSTRAINT fk_marketing_expense_allocations_marketing_expense_id FOREIGN KEY (marketing_expense_id)
    REFERENCES marketing_expenses (id) ON DELETE RESTRICT,
  CONSTRAINT fk_marketing_expense_allocations_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT ck_marketing_expense_allocations_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_marketing_expense_allocations_amount_positive CHECK (allocated_amount_vnd > 0),
  CONSTRAINT uq_marketing_expense_allocations_expense_branch UNIQUE (marketing_expense_id, branch_id)
);

CREATE INDEX idx_marketing_expense_allocations_branch_expense
  ON marketing_expense_allocations (branch_id, marketing_expense_id)
  WHERE deleted_at IS NULL;

-- 7. Mở rộng ck_audit_logs_action_type thêm 7 mã hành động v1.1 (giữ nguyên 12 mã v1.0)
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
    'MARKETING_EXPENSE_RECORDED'
  )
);
