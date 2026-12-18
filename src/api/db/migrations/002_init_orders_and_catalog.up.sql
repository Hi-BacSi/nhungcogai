-- Migration 002 (UP): Khởi tạo 10 bảng còn lại cho UC-09 (Đơn hàng), UC-02 (Sản phẩm & Combo),
-- UC-04/UC-06 (Mẻ nấu & Tồn kho FEFO), UC-14/UC-16/UC-32 (Soạn giao, thu tiền, báo cáo),
-- đối chiếu 100% docs/database/so-do.md Mục 3.6 – 3.14 và 3.16 + Mục 5 (danh sách index).

-- tìm khách theo tiền tố SĐT / 4 số cuối / tên không dấu (docs/database/so-do.md Mục 3.9)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. products — Danh mục sản phẩm (UC-02, UC-04, UC-09)
CREATE TABLE products (
  id BIGSERIAL,
  name TEXT NOT NULL,
  shelf_life_days INTEGER NOT NULL DEFAULT 9,
  expiring_soon_days INTEGER NOT NULL DEFAULT 2,
  unit_sale_price_vnd INTEGER NOT NULL,
  unit_ref_cost_vnd INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  is_loyalty_eligible BOOLEAN NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_products PRIMARY KEY (id),
  CONSTRAINT ck_products_name_not_blank CHECK (length(trim(name)) > 0),
  CONSTRAINT ck_products_shelf_life_days_positive CHECK (shelf_life_days > 0),
  CONSTRAINT ck_products_expiring_soon_days_range CHECK (
    expiring_soon_days > 0 AND expiring_soon_days <= shelf_life_days
  ),
  CONSTRAINT ck_products_unit_sale_price_positive CHECK (unit_sale_price_vnd > 0),
  CONSTRAINT ck_products_unit_ref_cost_positive CHECK (unit_ref_cost_vnd > 0),
  CONSTRAINT ck_products_status CHECK (status IN ('ACTIVE', 'DISCONTINUED'))
);

-- UC-02 E1: chặn trùng tên sản phẩm không phân biệt hoa thường
CREATE UNIQUE INDEX uq_products_name_active
  ON products (LOWER(name))
  WHERE deleted_at IS NULL;

-- 2. product_combos — Cấu hình combo theo sản phẩm (UC-02, UC-09)
CREATE TABLE product_combos (
  id BIGSERIAL,
  product_id BIGINT NOT NULL,
  name TEXT NOT NULL,
  paid_quantity INTEGER NOT NULL,
  bonus_quantity INTEGER NOT NULL DEFAULT 0,
  combo_price_vnd INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_product_combos PRIMARY KEY (id),
  CONSTRAINT fk_product_combos_product_id FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE RESTRICT,
  CONSTRAINT ck_product_combos_name_not_blank CHECK (length(trim(name)) > 0),
  CONSTRAINT ck_product_combos_paid_quantity_positive CHECK (paid_quantity > 0),
  CONSTRAINT ck_product_combos_bonus_quantity_non_negative CHECK (bonus_quantity >= 0),
  CONSTRAINT ck_product_combos_combo_price_positive CHECK (combo_price_vnd > 0)
);

-- UC-02, UC-09: lấy danh sách combo đang mở của sản phẩm khi lên đơn
CREATE INDEX idx_product_combos_product_id
  ON product_combos (product_id)
  WHERE deleted_at IS NULL AND is_active = true;

-- UC-02: mỗi mốc số hộp (5/10/20) chỉ có 1 cấu hình combo hoạt động cho 1 sản phẩm
CREATE UNIQUE INDEX uq_product_combos_product_paid_active
  ON product_combos (product_id, paid_quantity)
  WHERE deleted_at IS NULL;

-- UC-02 E1: chặn trùng tên combo trên cùng 1 sản phẩm
CREATE UNIQUE INDEX uq_product_combos_product_name_active
  ON product_combos (product_id, LOWER(name))
  WHERE deleted_at IS NULL;

-- 3. production_batches — Mẻ nấu & lô tồn tủ lạnh FEFO (UC-04, UC-06, UC-14, UC-32)
CREATE TABLE production_batches (
  id BIGSERIAL,
  branch_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  created_by_user_id BIGINT NOT NULL,
  batch_code TEXT NOT NULL,
  cooked_date DATE NOT NULL,
  expires_at timestamptz NOT NULL,
  initial_quantity INTEGER NOT NULL,
  remaining_quantity INTEGER NOT NULL,
  ingredient_cost_vnd INTEGER NOT NULL,
  unit_actual_cost_vnd INTEGER NOT NULL,
  funding_source TEXT NOT NULL DEFAULT 'BRANCH_FUND',
  purchase_note TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_production_batches PRIMARY KEY (id),
  CONSTRAINT fk_production_batches_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_production_batches_product_id FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE RESTRICT,
  CONSTRAINT fk_production_batches_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_production_batches_batch_code_not_blank CHECK (length(trim(batch_code)) > 0),
  CONSTRAINT ck_production_batches_initial_quantity_positive CHECK (initial_quantity > 0),
  CONSTRAINT ck_production_batches_remaining_quantity_range CHECK (
    remaining_quantity >= 0 AND remaining_quantity <= initial_quantity
  ),
  CONSTRAINT ck_production_batches_ingredient_cost_positive CHECK (ingredient_cost_vnd > 0),
  CONSTRAINT ck_production_batches_unit_actual_cost_positive CHECK (unit_actual_cost_vnd > 0),
  CONSTRAINT ck_production_batches_expires_after_cooked_date CHECK (
    expires_at > cooked_date::timestamptz
  ),
  CONSTRAINT ck_production_batches_funding_source CHECK (
    funding_source IN ('BRANCH_FUND', 'EXTERNAL_OUT_OF_POCKET')
  )
);

-- UC-04, UC-06: tra cứu nhanh mã lô, chống trùng mã lô
CREATE UNIQUE INDEX uq_production_batches_batch_code_active
  ON production_batches (batch_code)
  WHERE deleted_at IS NULL;

-- UC-06 xem tủ lạnh FEFO; UC-09 tính tồn khả dụng (expires_at > NOW());
-- UC-14 khóa dòng SELECT ... FOR UPDATE trừ kho FEFO
CREATE INDEX idx_production_batches_branch_product_expires
  ON production_batches (branch_id, product_id, expires_at ASC)
  WHERE deleted_at IS NULL AND remaining_quantity > 0;

-- 4. customers — Khách hàng & Thẻ tích điểm (UC-09, UC-16)
CREATE TABLE customers (
  id BIGSERIAL,
  phone TEXT NOT NULL,
  full_name TEXT NOT NULL,
  default_address TEXT NULL,
  care_owner_user_id BIGINT NOT NULL,
  loyalty_stamp_count INTEGER NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_customers PRIMARY KEY (id),
  CONSTRAINT fk_customers_care_owner_user_id FOREIGN KEY (care_owner_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_customers_phone_format CHECK (phone ~ '^0[0-9]{9}$'),
  CONSTRAINT ck_customers_full_name_not_blank CHECK (length(trim(full_name)) > 0),
  -- Thẻ tích điểm dùng chung toàn hệ thống, đơn thứ 5 chốt về 0 nên không bao giờ lên 5.
  CONSTRAINT ck_customers_loyalty_stamp_count_range CHECK (loyalty_stamp_count BETWEEN 0 AND 4)
);

-- UC-09: tìm khách chính xác theo SĐT chuẩn hóa khi tạo đơn
CREATE UNIQUE INDEX uq_customers_phone_active
  ON customers (phone)
  WHERE deleted_at IS NULL;

-- UC-09: tìm nhanh khách theo đầu số hoặc 4 số cuối (tối thiểu 3 ký tự) tại SCR-06
CREATE INDEX idx_customers_phone_trgm
  ON customers USING gin (phone gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- UC-09: tìm nhanh khách theo tên, hỗ trợ gõ không dấu (tối thiểu 3 ký tự) tại SCR-06
CREATE INDEX idx_customers_full_name_trgm
  ON customers USING gin (LOWER(full_name) gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- 5. orders — Đơn hàng chi nhánh (UC-09, UC-14, UC-16, UC-32)
CREATE TABLE orders (
  id BIGSERIAL,
  order_code TEXT NOT NULL,
  branch_id BIGINT NOT NULL,
  customer_id BIGINT NULL,
  created_by_user_id BIGINT NOT NULL,
  assigned_picker_user_id BIGINT NULL,
  assigned_shipper_user_id BIGINT NULL,
  customer_name_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT NULL,
  delivery_address_snapshot TEXT NULL,
  delivery_scheduled_at timestamptz NOT NULL,
  delivery_method TEXT NOT NULL DEFAULT 'INTERNAL_BIKE',
  status TEXT NOT NULL DEFAULT 'WAITING_PREP',
  payment_status TEXT NOT NULL DEFAULT 'UNPAID',
  is_first_order_freeship BOOLEAN NOT NULL DEFAULT false,
  is_freeship_overridden BOOLEAN NOT NULL DEFAULT false,
  freeship_override_reason TEXT NULL,
  shipping_fee_customer_vnd INTEGER NOT NULL DEFAULT 0,
  shipping_fee_shop_vnd INTEGER NOT NULL DEFAULT 0,
  subtotal_vnd INTEGER NOT NULL,
  total_payable_vnd INTEGER NOT NULL,
  note TEXT NULL,
  cancel_reason TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_orders PRIMARY KEY (id),
  CONSTRAINT fk_orders_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_customer_id FOREIGN KEY (customer_id)
    REFERENCES customers (id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_assigned_picker_user_id FOREIGN KEY (assigned_picker_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_assigned_shipper_user_id FOREIGN KEY (assigned_shipper_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_orders_order_code_customer_name_not_blank CHECK (
    length(trim(order_code)) > 0 AND length(trim(customer_name_snapshot)) > 0
  ),
  CONSTRAINT ck_orders_customer_phone_format CHECK (
    customer_phone_snapshot IS NULL OR customer_phone_snapshot ~ '^0[0-9]{9}$'
  ),
  CONSTRAINT ck_orders_delivery_method CHECK (
    delivery_method IN ('INTERNAL_BIKE', 'SELF_PICKUP')
  ),
  CONSTRAINT ck_orders_status CHECK (
    status IN (
      'WAITING_PREP',
      'WAITING_NEXT_BATCH',
      'PREPARING',
      'READY_FOR_DELIVERY',
      'DELIVERING',
      'COMPLETED',
      'DELIVERY_FAILED',
      'CANCELLED'
    )
  ),
  CONSTRAINT ck_orders_payment_status CHECK (payment_status IN ('UNPAID', 'PAID')),
  CONSTRAINT ck_orders_amounts_valid CHECK (
    shipping_fee_customer_vnd >= 0
    AND shipping_fee_shop_vnd >= 0
    AND subtotal_vnd > 0
    AND total_payable_vnd >= 0
  ),
  CONSTRAINT ck_orders_total_payable CHECK (
    total_payable_vnd = subtotal_vnd + shipping_fee_customer_vnd
  ),
  CONSTRAINT ck_orders_freeship_no_customer_fee CHECK (
    NOT is_first_order_freeship OR shipping_fee_customer_vnd = 0
  ),
  CONSTRAINT ck_orders_override_implies_freeship CHECK (
    NOT is_freeship_overridden OR is_first_order_freeship
  ),
  CONSTRAINT ck_orders_override_requires_reason CHECK (
    NOT is_freeship_overridden OR length(trim(COALESCE(freeship_override_reason, ''))) > 0
  ),
  -- Đơn giao tận nơi bắt buộc có địa chỉ; khách vãng lai tại quầy thì không.
  CONSTRAINT ck_orders_delivery_requires_address CHECK (
    delivery_method = 'SELF_PICKUP'
    OR length(trim(COALESCE(delivery_address_snapshot, ''))) > 0
  ),
  -- Chống lạm dụng khách vãng lai: chỉ SELF_PICKUP mới được thiếu hồ sơ khách.
  CONSTRAINT ck_orders_delivery_requires_customer CHECK (
    delivery_method = 'SELF_PICKUP'
    OR (customer_id IS NOT NULL AND customer_phone_snapshot IS NOT NULL)
  ),
  CONSTRAINT ck_orders_customer_phone_consistency CHECK (
    (customer_id IS NULL) = (customer_phone_snapshot IS NULL)
  ),
  CONSTRAINT ck_orders_preparing_requires_picker CHECK (
    status <> 'PREPARING' OR assigned_picker_user_id IS NOT NULL
  ),
  CONSTRAINT ck_orders_delivering_requires_shipper CHECK (
    status <> 'DELIVERING'
    OR delivery_method = 'SELF_PICKUP'
    OR assigned_shipper_user_id IS NOT NULL
  ),
  CONSTRAINT ck_orders_completed_requires_paid CHECK (
    status <> 'COMPLETED' OR payment_status = 'PAID'
  ),
  CONSTRAINT ck_orders_cancelled_paid_requires_reason CHECK (
    NOT (status = 'CANCELLED' AND payment_status = 'PAID')
    OR length(trim(COALESCE(cancel_reason, ''))) > 0
  )
);

-- UC-09, UC-14, UC-16: tra cứu nhanh mã đơn, chống trùng mã đơn
CREATE UNIQUE INDEX uq_orders_order_code_active
  ON orders (order_code)
  WHERE deleted_at IS NULL;

-- UC-09, UC-14: màn hình danh sách đơn Chờ soạn / Chờ mẻ mới / Sẵn sàng giao theo chi nhánh
CREATE INDEX idx_orders_branch_status_created
  ON orders (branch_id, status, created_at DESC)
  WHERE deleted_at IS NULL;

-- UC-09 bước 4 & E7: kiểm khách đã có đơn COMPLETED giao tận nơi để gắn Freeship đơn đầu
-- (đơn SELF_PICKUP không làm mất quyền freeship) và phát hiện trùng đơn trong ngày
CREATE INDEX idx_orders_customer_status_created
  ON orders (customer_id, status, created_at DESC)
  WHERE deleted_at IS NULL AND customer_id IS NOT NULL;

-- UC-14 bước 5: shipper chỉ thấy đơn được phân công cho mình
CREATE INDEX idx_orders_shipper_status
  ON orders (assigned_shipper_user_id, status)
  WHERE deleted_at IS NULL;

-- 6. order_items — Dòng sản phẩm trong đơn, chụp cứng giá tại thời điểm đặt (UC-09, UC-14, UC-32)
CREATE TABLE order_items (
  id BIGSERIAL,
  order_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  product_combo_id BIGINT NULL,
  product_name_snapshot TEXT NOT NULL,
  paid_quantity INTEGER NOT NULL,
  bonus_quantity INTEGER NOT NULL DEFAULT 0,
  loyalty_bonus_quantity INTEGER NOT NULL DEFAULT 0,
  -- Cột sinh tự động: không bao giờ lệch giữa hộp tính tiền, hộp tặng combo và hộp tặng tích điểm.
  total_quantity INTEGER GENERATED ALWAYS AS (
    paid_quantity + bonus_quantity + loyalty_bonus_quantity
  ) STORED,
  unit_sale_price_vnd INTEGER NOT NULL,
  unit_ref_cost_vnd INTEGER NOT NULL,
  line_total_vnd INTEGER NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_order_items PRIMARY KEY (id),
  CONSTRAINT fk_order_items_order_id FOREIGN KEY (order_id)
    REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_items_product_id FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_items_product_combo_id FOREIGN KEY (product_combo_id)
    REFERENCES product_combos (id) ON DELETE RESTRICT,
  CONSTRAINT ck_order_items_product_name_not_blank CHECK (length(trim(product_name_snapshot)) > 0),
  CONSTRAINT ck_order_items_paid_quantity_positive CHECK (paid_quantity > 0),
  CONSTRAINT ck_order_items_bonus_quantity_non_negative CHECK (bonus_quantity >= 0),
  CONSTRAINT ck_order_items_loyalty_bonus_quantity_non_negative CHECK (loyalty_bonus_quantity >= 0),
  CONSTRAINT ck_order_items_amounts_positive CHECK (
    unit_sale_price_vnd > 0 AND unit_ref_cost_vnd > 0 AND line_total_vnd > 0
  )
);

-- UC-09, UC-14: tải chi tiết dòng sản phẩm của đơn
CREATE INDEX idx_order_items_order_id
  ON order_items (order_id)
  WHERE deleted_at IS NULL;

-- 7. order_status_histories — Lịch sử đổi trạng thái đơn, append-only (UC-09, UC-14)
CREATE TABLE order_status_histories (
  id BIGSERIAL,
  order_id BIGINT NOT NULL,
  changed_by_user_id BIGINT NOT NULL,
  from_status TEXT NULL,
  to_status TEXT NOT NULL,
  reason TEXT NULL,
  changed_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_order_status_histories PRIMARY KEY (id),
  CONSTRAINT fk_order_status_histories_order_id FOREIGN KEY (order_id)
    REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_status_histories_changed_by_user_id FOREIGN KEY (changed_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_order_status_histories_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_order_status_histories_from_status CHECK (
    from_status IS NULL
    OR from_status IN (
      'WAITING_PREP',
      'WAITING_NEXT_BATCH',
      'PREPARING',
      'READY_FOR_DELIVERY',
      'DELIVERING',
      'COMPLETED',
      'DELIVERY_FAILED',
      'CANCELLED'
    )
  ),
  CONSTRAINT ck_order_status_histories_to_status CHECK (
    to_status IN (
      'WAITING_PREP',
      'WAITING_NEXT_BATCH',
      'PREPARING',
      'READY_FOR_DELIVERY',
      'DELIVERING',
      'COMPLETED',
      'DELIVERY_FAILED',
      'CANCELLED'
    )
  ),
  CONSTRAINT ck_order_status_histories_status_changed CHECK (
    from_status IS NULL OR from_status <> to_status
  )
);

-- UC-09, UC-14: hiển thị dòng thời gian chuyển trạng thái trên chi tiết đơn
CREATE INDEX idx_order_status_histories_order_changed
  ON order_status_histories (order_id, changed_at DESC);

-- 8. batch_allocations — Xuất FEFO / nhập hoàn giữa order_items và production_batches (UC-14, UC-32)
CREATE TABLE batch_allocations (
  id BIGSERIAL,
  order_item_id BIGINT NOT NULL,
  production_batch_id BIGINT NOT NULL,
  allocated_by_user_id BIGINT NOT NULL,
  allocation_type TEXT NOT NULL DEFAULT 'OUTBOUND',
  quantity INTEGER NOT NULL,
  unit_actual_cost_vnd INTEGER NOT NULL,
  allocated_at timestamptz NOT NULL DEFAULT NOW(),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_batch_allocations PRIMARY KEY (id),
  CONSTRAINT fk_batch_allocations_order_item_id FOREIGN KEY (order_item_id)
    REFERENCES order_items (id) ON DELETE RESTRICT,
  CONSTRAINT fk_batch_allocations_production_batch_id FOREIGN KEY (production_batch_id)
    REFERENCES production_batches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_batch_allocations_allocated_by_user_id FOREIGN KEY (allocated_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_batch_allocations_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_batch_allocations_allocation_type CHECK (
    allocation_type IN ('OUTBOUND', 'RETURN_RESTOCK')
  ),
  CONSTRAINT ck_batch_allocations_quantity_positive CHECK (quantity > 0),
  CONSTRAINT ck_batch_allocations_unit_actual_cost_positive CHECK (unit_actual_cost_vnd > 0)
);

-- UC-14, UC-32: cộng dồn giá vốn thực xuất theo từng đơn
CREATE INDEX idx_batch_allocations_order_item_id
  ON batch_allocations (order_item_id);

-- UC-06, UC-14: truy vết một lô đã xuất cho những đơn nào
CREATE INDEX idx_batch_allocations_batch_allocated
  ON batch_allocations (production_batch_id, allocated_at DESC);

-- 9. order_payments — Chứng từ thực thu tiền đơn hàng (UC-16, UC-32)
CREATE TABLE order_payments (
  id BIGSERIAL,
  order_id BIGINT NOT NULL,
  collected_by_user_id BIGINT NOT NULL,
  payment_method TEXT NOT NULL,
  amount_paid_vnd INTEGER NOT NULL,
  paid_at timestamptz NOT NULL DEFAULT NOW(),
  note TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_order_payments PRIMARY KEY (id),
  CONSTRAINT fk_order_payments_order_id FOREIGN KEY (order_id)
    REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_payments_collected_by_user_id FOREIGN KEY (collected_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_order_payments_payment_method CHECK (payment_method IN ('CASH', 'BANK_TRANSFER')),
  CONSTRAINT ck_order_payments_amount_paid_non_negative CHECK (amount_paid_vnd >= 0)
);

-- UC-16 E3: chống thu trùng 2 lần cho cùng 1 đơn hàng ở tầng CSDL
CREATE UNIQUE INDEX uq_order_payments_order_id_active
  ON order_payments (order_id)
  WHERE deleted_at IS NULL;

-- UC-32: lọc các giao dịch thu tiền theo khoảng ngày kỳ báo cáo (kèm orders.branch_id)
CREATE INDEX idx_order_payments_paid_at
  ON order_payments (paid_at)
  WHERE deleted_at IS NULL;

-- 10. customer_loyalty_ledgers — Sổ cái Thẻ tích điểm, append-only (UC-09, UC-16)
CREATE TABLE customer_loyalty_ledgers (
  id BIGSERIAL,
  customer_id BIGINT NOT NULL,
  order_id BIGINT NOT NULL,
  branch_id BIGINT NOT NULL,
  created_by_user_id BIGINT NOT NULL,
  event_type TEXT NOT NULL,
  delta_stamps INTEGER NOT NULL,
  note TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_customer_loyalty_ledgers PRIMARY KEY (id),
  CONSTRAINT fk_customer_loyalty_ledgers_customer_id FOREIGN KEY (customer_id)
    REFERENCES customers (id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_loyalty_ledgers_order_id FOREIGN KEY (order_id)
    REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_loyalty_ledgers_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_loyalty_ledgers_created_by_user_id FOREIGN KEY (created_by_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_customer_loyalty_ledgers_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_customer_loyalty_ledgers_event_type CHECK (
    event_type IN ('EARN', 'REDEEM', 'EARN_REVERT', 'REDEEM_REVERT')
  ),
  -- Mỗi loại bút toán chỉ có đúng 1 giá trị delta: EARN +1, REDEEM -5, EARN_REVERT -1, REDEEM_REVERT +5.
  CONSTRAINT ck_customer_loyalty_ledgers_delta_consistency CHECK (
    (event_type = 'EARN' AND delta_stamps = 1)
    OR (event_type = 'REDEEM' AND delta_stamps = -5)
    OR (event_type = 'EARN_REVERT' AND delta_stamps = -1)
    OR (event_type = 'REDEEM_REVERT' AND delta_stamps = 5)
  )
);

-- UC-09: tra cứu tiến độ x/5 lần và lịch sử tích điểm của khách ngay khi nhập SĐT tại SCR-06
CREATE INDEX idx_customer_loyalty_ledgers_customer_created
  ON customer_loyalty_ledgers (customer_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- UC-16: chống cộng trùng lần tích cho cùng 1 đơn (double-tap khi mạng yếu)
CREATE UNIQUE INDEX uq_customer_loyalty_ledgers_order_earn
  ON customer_loyalty_ledgers (order_id)
  WHERE event_type = 'EARN';

-- UC-09: mỗi đơn chỉ được đổi thưởng 1 lần (không trừ 2 lần 5 lần tích)
CREATE UNIQUE INDEX uq_customer_loyalty_ledgers_order_redeem
  ON customer_loyalty_ledgers (order_id)
  WHERE event_type = 'REDEEM';
