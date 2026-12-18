-- Migration 001 (UP): Khởi tạo 6 bảng nền tảng cho UC-01 (Xác thực & Phân quyền 2 trục)
-- và log nền UC-34 (audit_logs append-only), đối chiếu 100% docs/database/so-do.md.

-- 1. branches — Chi nhánh độc lập (SG, BL)
CREATE TABLE branches (
  id BIGSERIAL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT NULL,
  status TEXT NOT NULL DEFAULT 'NOT_OPENED',
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_branches PRIMARY KEY (id),
  CONSTRAINT ck_branches_code_name_not_blank CHECK (
    length(trim(code)) > 0 AND length(trim(name)) > 0
  ),
  CONSTRAINT ck_branches_status CHECK (status IN ('NOT_OPENED', 'ACTIVE', 'PAUSED')),
  CONSTRAINT ck_branches_active_requires_address CHECK (
    status <> 'ACTIVE' OR length(trim(COALESCE(address, ''))) > 0
  )
);

-- UC-01..UC-32: tra cứu nhanh chi nhánh SG / BL, chống trùng mã khi còn hiệu lực
CREATE UNIQUE INDEX uq_branches_code_active
  ON branches (code)
  WHERE deleted_at IS NULL;

-- Seed danh mục + UC-03 E1: chống trùng tên chi nhánh Sài Gòn / Bảo Lộc đang hoạt động
CREATE UNIQUE INDEX uq_branches_name_active
  ON branches (name)
  WHERE deleted_at IS NULL;

-- 2. roles — 5 chức vụ chuẩn
CREATE TABLE roles (
  id BIGSERIAL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_single_branch_required BOOLEAN NOT NULL DEFAULT false,
  is_global_scope_required BOOLEAN NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_roles PRIMARY KEY (id),
  CONSTRAINT ck_roles_code CHECK (
    code IN ('ADMIN', 'SALE_CSKH', 'BRANCH_OPS', 'SHIPPER', 'ACCOUNTANT')
  ),
  CONSTRAINT ck_roles_name_not_blank CHECK (length(trim(name)) > 0),
  CONSTRAINT ck_roles_scope_exclusive CHECK (
    NOT (is_single_branch_required AND is_global_scope_required)
  )
);

-- UC-01: nạp vai trò nhanh khi đăng nhập, chống trùng mã chức vụ
CREATE UNIQUE INDEX uq_roles_code_active
  ON roles (code)
  WHERE deleted_at IS NULL;

-- Seed danh mục + UC-01: chống trùng tên hiển thị 5 chức vụ (không phân biệt hoa thường)
CREATE UNIQUE INDEX uq_roles_name_active
  ON roles (LOWER(name))
  WHERE deleted_at IS NULL;

-- 3. users — Nhân sự / Founder
CREATE TABLE users (
  id BIGSERIAL,
  username TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NULL,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_users PRIMARY KEY (id),
  CONSTRAINT ck_users_username_full_name_not_blank CHECK (
    length(trim(username)) > 0 AND length(trim(full_name)) > 0
  ),
  CONSTRAINT ck_users_phone_format CHECK (
    phone IS NULL OR phone ~ '^0[0-9]{9}$'
  ),
  CONSTRAINT ck_users_failed_login_attempts_non_negative CHECK (
    failed_login_attempts >= 0
  )
);

-- UC-01: truy vấn đăng nhập theo username + đếm sai 5 lần
CREATE UNIQUE INDEX uq_users_username_active
  ON users (username)
  WHERE deleted_at IS NULL;

-- Seed nhân sự + UC-33 E7: chặn trùng SĐT liên hệ giữa các tài khoản nhân sự đang hoạt động
CREATE UNIQUE INDEX uq_users_phone_active
  ON users (phone)
  WHERE phone IS NOT NULL AND deleted_at IS NULL;

-- 4. user_branch_roles — Bảng trung gian phân quyền 2 trục (users x roles x branches)
CREATE TABLE user_branch_roles (
  id BIGSERIAL,
  user_id BIGINT NOT NULL,
  role_id BIGINT NOT NULL,
  scope_type TEXT NOT NULL,
  branch_id BIGINT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_user_branch_roles PRIMARY KEY (id),
  CONSTRAINT fk_user_branch_roles_user_id FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_user_branch_roles_role_id FOREIGN KEY (role_id)
    REFERENCES roles (id) ON DELETE RESTRICT,
  CONSTRAINT fk_user_branch_roles_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT ck_user_branch_roles_scope_type CHECK (scope_type IN ('GLOBAL', 'BRANCH')),
  CONSTRAINT ck_user_branch_roles_scope_branch_consistency CHECK (
    (scope_type = 'GLOBAL' AND branch_id IS NULL)
    OR (scope_type = 'BRANCH' AND branch_id IS NOT NULL)
  )
);

-- UC-01 / middleware AUTH-002: tổng hợp bộ quyền multi-role mỗi request
CREATE INDEX idx_user_branch_roles_user_id
  ON user_branch_roles (user_id)
  WHERE deleted_at IS NULL AND is_active = true;

-- Seed phân quyền + UC-33: chặn gán trùng cùng 1 cặp chức vụ + phạm vi chi nhánh cho 1 nhân sự
CREATE UNIQUE INDEX uq_user_branch_roles_assignment_active
  ON user_branch_roles (user_id, role_id, COALESCE(branch_id, 0))
  WHERE deleted_at IS NULL;

-- 5. user_sessions — Phiên đăng nhập & Refresh Token (hash SHA-256)
CREATE TABLE user_sessions (
  id BIGSERIAL,
  user_id BIGINT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_user_sessions PRIMARY KEY (id),
  CONSTRAINT fk_user_sessions_user_id FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  -- UC-01 / POST /api/auth/refresh: xác thực Refresh Token từ cookie ncg_refresh
  CONSTRAINT uq_user_sessions_token_hash UNIQUE (token_hash),
  CONSTRAINT ck_user_sessions_token_hash_not_blank CHECK (length(trim(token_hash)) > 0),
  CONSTRAINT ck_user_sessions_expires_after_created CHECK (expires_at > created_at),
  CONSTRAINT ck_user_sessions_revoked_after_created CHECK (
    revoked_at IS NULL OR revoked_at >= created_at
  )
);

-- UC-01 / thu hồi mọi phiên đang mở khi khóa tài khoản hoặc đổi mật khẩu
CREATE INDEX idx_user_sessions_user_id
  ON user_sessions (user_id)
  WHERE revoked_at IS NULL AND deleted_at IS NULL;

-- 6. audit_logs — Nhật ký thao tác nhạy cảm (log nền UC-34, append-only)
CREATE TABLE audit_logs (
  id BIGSERIAL,
  actor_user_id BIGINT NULL,
  branch_id BIGINT NULL,
  action_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id BIGINT NULL,
  before_value JSONB NULL,
  after_value JSONB NULL,
  reason TEXT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz NULL,
  CONSTRAINT pk_audit_logs PRIMARY KEY (id),
  CONSTRAINT fk_audit_logs_actor_user_id FOREIGN KEY (actor_user_id)
    REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_audit_logs_branch_id FOREIGN KEY (branch_id)
    REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT ck_audit_logs_not_soft_deleted CHECK (deleted_at IS NULL),
  CONSTRAINT ck_audit_logs_entity_type_not_blank CHECK (length(trim(entity_type)) > 0),
  CONSTRAINT ck_audit_logs_action_type CHECK (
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
  )
);
