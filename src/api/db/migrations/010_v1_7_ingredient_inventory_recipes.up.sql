-- Migration 010 (up) — v1.7 Kho nguyên liệu & Định mức công thức theo chi nhánh (UC-38, UC-39, mở rộng UC-04)
-- Thuần bổ sung, tương thích ngược 100% với v1.6.1; không sửa 001–009.

-- 1. ingredients — Danh mục nguyên liệu (UC-38, UC-39)
CREATE TABLE ingredients (
  id BIGSERIAL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_ingredients PRIMARY KEY (id),
  CONSTRAINT ck_ingredients_code_name_unit_not_blank CHECK (
    length(trim(code)) > 0
    AND length(trim(name)) > 0
    AND length(trim(unit)) > 0
  )
);

CREATE UNIQUE INDEX uq_ingredients_code_active
  ON ingredients (code)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_ingredients_name_active
  ON ingredients (LOWER(name))
  WHERE deleted_at IS NULL;

-- 2. ingredient_receipts — Phiếu nhập kho = lô nhập FIFO (UC-38, UC-04)
CREATE TABLE ingredient_receipts (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  ingredient_id BIGINT NOT NULL,
  created_by_user_id BIGINT NOT NULL,
  receipt_code TEXT NOT NULL,
  received_date DATE NOT NULL,
  quantity_received NUMERIC(12,3) NOT NULL,
  remaining_quantity NUMERIC(12,3) NOT NULL,
  unit_cost_vnd INTEGER NOT NULL,
  total_cost_vnd INTEGER NOT NULL,
  funding_source TEXT NOT NULL DEFAULT 'BRANCH_FUND',
  payment_channel TEXT NOT NULL DEFAULT 'CASH',
  note TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_ingredient_receipts PRIMARY KEY (id),
  CONSTRAINT fk_ingredient_receipts_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_ingredient_receipts_ingredient_id FOREIGN KEY (ingredient_id)
    REFERENCES ingredients (id) ON DELETE RESTRICT,
  CONSTRAINT fk_ingredient_receipts_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_ingredient_receipts_code_not_blank CHECK (length(trim(receipt_code)) > 0),
  CONSTRAINT ck_ingredient_receipts_remaining_range CHECK (
    remaining_quantity >= 0 AND remaining_quantity <= quantity_received
  ),
  CONSTRAINT ck_ingredient_receipts_amount_positive CHECK (
    quantity_received > 0 AND unit_cost_vnd > 0 AND total_cost_vnd > 0
  ),
  CONSTRAINT ck_ingredient_receipts_funding_source CHECK (
    funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET')
  ),
  CONSTRAINT ck_ingredient_receipts_payment_channel CHECK (
    payment_channel IN ('CASH', 'BANK_TRANSFER')
  )
);

CREATE UNIQUE INDEX uq_ingredient_receipts_code_active
  ON ingredient_receipts (receipt_code)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_ingredient_receipts_fifo
  ON ingredient_receipts (branch_id, ingredient_id, received_date ASC, created_at ASC, id ASC)
  WHERE remaining_quantity > 0 AND deleted_at IS NULL;

-- 3. product_recipes — Định mức công thức theo (chi nhánh, sản phẩm) (UC-39)
CREATE TABLE product_recipes (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  created_by_user_id BIGINT NOT NULL,
  name TEXT NOT NULL,
  standard_output_quantity INTEGER NOT NULL DEFAULT 63,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_product_recipes PRIMARY KEY (id),
  CONSTRAINT fk_product_recipes_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_product_recipes_product_id FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE RESTRICT,
  CONSTRAINT fk_product_recipes_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_product_recipes_name_not_blank CHECK (length(trim(name)) > 0),
  CONSTRAINT ck_product_recipes_standard_output_positive CHECK (standard_output_quantity > 0)
);

CREATE UNIQUE INDEX uq_product_recipes_branch_product_active
  ON product_recipes (branch_id, product_id)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE UNIQUE INDEX uq_product_recipes_branch_name_active
  ON product_recipes (branch_id, LOWER(name))
  WHERE deleted_at IS NULL;

-- 4. recipe_items — Dòng nguyên liệu của định mức (UC-39)
CREATE TABLE recipe_items (
  id BIGSERIAL,
  recipe_id BIGINT NOT NULL,
  ingredient_id BIGINT NOT NULL,
  quantity_per_batch NUMERIC(12,3) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_recipe_items PRIMARY KEY (id),
  CONSTRAINT fk_recipe_items_recipe_id FOREIGN KEY (recipe_id)
    REFERENCES product_recipes (id) ON DELETE RESTRICT,
  CONSTRAINT fk_recipe_items_ingredient_id FOREIGN KEY (ingredient_id)
    REFERENCES ingredients (id) ON DELETE RESTRICT,
  CONSTRAINT ck_recipe_items_quantity_positive CHECK (quantity_per_batch > 0)
);

CREATE UNIQUE INDEX uq_recipe_items_recipe_ingredient_active
  ON recipe_items (recipe_id, ingredient_id)
  WHERE deleted_at IS NULL;

-- 5. Mở rộng production_batches cho chế độ RECIPE (UC-04 v1.7)
ALTER TABLE production_batches
  ADD COLUMN recipe_id BIGINT NULL,
  ADD COLUMN ingredient_cost_source TEXT NOT NULL DEFAULT 'MANUAL';

ALTER TABLE production_batches
  ADD CONSTRAINT fk_production_batches_recipe_id FOREIGN KEY (recipe_id)
    REFERENCES product_recipes (id) ON DELETE RESTRICT,
  ADD CONSTRAINT ck_production_batches_ingredient_cost_source CHECK (
    ingredient_cost_source IN ('MANUAL', 'RECIPE')
  );

ALTER TABLE production_batches DROP CONSTRAINT ck_production_batches_funding_source;
ALTER TABLE production_batches
  ADD CONSTRAINT ck_production_batches_funding_source CHECK (
    funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET', 'INGREDIENT_STOCK')
  );

-- 6. ingredient_stock_movements — Sổ xuất/nhập/điều chỉnh nguyên liệu (append-only, UC-38, UC-04)
CREATE TABLE ingredient_stock_movements (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  ingredient_id BIGINT NOT NULL,
  ingredient_receipt_id BIGINT NULL,
  production_batch_id BIGINT NULL,
  created_by_user_id BIGINT NOT NULL,
  movement_type TEXT NOT NULL,
  quantity_delta NUMERIC(12,3) NOT NULL,
  unit_cost_vnd INTEGER NOT NULL,
  total_value_vnd INTEGER NOT NULL,
  reason_code TEXT NULL,
  note TEXT NULL,
  occurred_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_ingredient_stock_movements PRIMARY KEY (id),
  CONSTRAINT fk_ingredient_stock_movements_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_ingredient_stock_movements_ingredient_id FOREIGN KEY (ingredient_id)
    REFERENCES ingredients (id) ON DELETE RESTRICT,
  CONSTRAINT fk_ingredient_stock_movements_ingredient_receipt_id FOREIGN KEY (ingredient_receipt_id)
    REFERENCES ingredient_receipts (id) ON DELETE RESTRICT,
  CONSTRAINT fk_ingredient_stock_movements_production_batch_id FOREIGN KEY (production_batch_id)
    REFERENCES production_batches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_ingredient_stock_movements_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_ingredient_stock_movements_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_ingredient_stock_movements_type CHECK (
    movement_type IN ('RECEIPT', 'ISSUE_BATCH', 'ADJUSTMENT')
  ),
  CONSTRAINT ck_ingredient_stock_movements_quantity_non_zero CHECK (quantity_delta <> 0),
  CONSTRAINT ck_ingredient_stock_movements_unit_cost_positive CHECK (unit_cost_vnd > 0),
  CONSTRAINT ck_ingredient_stock_movements_total_value_positive CHECK (total_value_vnd > 0),
  CONSTRAINT ck_ingredient_stock_movements_adjustment_reason CHECK (
    movement_type <> 'ADJUSTMENT' OR length(trim(COALESCE(reason_code, ''))) > 0
  ),
  CONSTRAINT ck_ingredient_stock_movements_issue_batch CHECK (
    movement_type <> 'ISSUE_BATCH'
    OR (production_batch_id IS NOT NULL AND ingredient_receipt_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX uq_ingredient_stock_movements_issue
  ON ingredient_stock_movements (production_batch_id, ingredient_receipt_id, movement_type)
  WHERE production_batch_id IS NOT NULL AND ingredient_receipt_id IS NOT NULL AND movement_type = 'ISSUE_BATCH';

CREATE INDEX idx_ingredient_stock_movements_branch_occurred
  ON ingredient_stock_movements (branch_id, ingredient_id, occurred_at DESC)
  WHERE deleted_at IS NULL;

-- 7. production_batch_ingredients — Snapshot lô nguyên liệu xuất FIFO của mẻ (append-only, UC-04, UC-32)
CREATE TABLE production_batch_ingredients (
  id BIGSERIAL,
  production_batch_id BIGINT NOT NULL,
  ingredient_id BIGINT NOT NULL,
  ingredient_receipt_id BIGINT NOT NULL,
  recipe_id BIGINT NULL,
  quantity_used NUMERIC(12,3) NOT NULL,
  unit_cost_vnd INTEGER NOT NULL,
  total_cost_vnd INTEGER NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_production_batch_ingredients PRIMARY KEY (id),
  CONSTRAINT fk_production_batch_ingredients_production_batch_id FOREIGN KEY (production_batch_id)
    REFERENCES production_batches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_production_batch_ingredients_ingredient_id FOREIGN KEY (ingredient_id)
    REFERENCES ingredients (id) ON DELETE RESTRICT,
  CONSTRAINT fk_production_batch_ingredients_ingredient_receipt_id FOREIGN KEY (ingredient_receipt_id)
    REFERENCES ingredient_receipts (id) ON DELETE RESTRICT,
  CONSTRAINT fk_production_batch_ingredients_recipe_id FOREIGN KEY (recipe_id)
    REFERENCES product_recipes (id) ON DELETE RESTRICT,
  CONSTRAINT ck_production_batch_ingredients_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_production_batch_ingredients_quantity_positive CHECK (quantity_used > 0),
  CONSTRAINT ck_production_batch_ingredients_unit_cost_positive CHECK (unit_cost_vnd > 0),
  CONSTRAINT ck_production_batch_ingredients_total_cost_positive CHECK (total_cost_vnd > 0)
);

CREATE UNIQUE INDEX uq_production_batch_ingredients_batch_receipt
  ON production_batch_ingredients (production_batch_id, ingredient_receipt_id)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_production_batch_ingredients_batch
  ON production_batch_ingredients (production_batch_id)
  WHERE deleted_at IS NULL;

-- 8. Mở rộng ck_cashbook_entries_source_type thêm INGREDIENT_RECEIPT (v1.7 — 3A)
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
      'OPENING_BALANCE',
      'INGREDIENT_RECEIPT'
    )
  );

-- 9. Mở rộng ck_audit_logs_action_type thêm 5 mã v1.7 (35 -> 40 mã)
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
    'RECIPE_UPDATED'
  )
);
