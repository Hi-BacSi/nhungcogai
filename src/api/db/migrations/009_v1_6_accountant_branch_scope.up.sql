-- Migration 009 (up) — v1.6 Thu hẹp phạm vi Kế toán (ACCOUNTANT) theo chi nhánh (1B, 6A)
-- Idempotent cho cả Staging lẫn Production; không sửa 001–008; không thêm bảng/cột mới.

-- 1. Cập nhật cờ phạm vi của ACCOUNTANT: bắt buộc đúng 1 chi nhánh (BRANCH), bỏ GLOBAL
UPDATE roles
SET
  is_global_scope_required = false,
  is_single_branch_required = true,
  updated_at = NOW()
WHERE code = 'ACCOUNTANT'
  AND deleted_at IS NULL;

-- 2. Tránh trùng uq_user_branch_roles_assignment_active:
--    Nếu user đã có sẵn dòng ACCOUNTANT tại chi nhánh SG đang hoạt động thì xóa mềm dòng GLOBAL cũ
UPDATE user_branch_roles ubr
SET
  is_active = false,
  deleted_at = NOW(),
  updated_at = NOW()
FROM roles r, branches b
WHERE ubr.role_id = r.id
  AND r.code = 'ACCOUNTANT'
  AND r.deleted_at IS NULL
  AND ubr.scope_type = 'GLOBAL'
  AND ubr.deleted_at IS NULL
  AND b.code = 'SG'
  AND b.deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM user_branch_roles existing
    WHERE existing.user_id = ubr.user_id
      AND existing.role_id = ubr.role_id
      AND existing.scope_type = 'BRANCH'
      AND existing.branch_id = b.id
      AND existing.deleted_at IS NULL
  );

-- 3. Chuyển các dòng ACCOUNTANT / GLOBAL đang hoạt động còn lại sang BRANCH / SG
UPDATE user_branch_roles ubr
SET
  scope_type = 'BRANCH',
  branch_id = b.id,
  updated_at = NOW()
FROM roles r, branches b
WHERE ubr.role_id = r.id
  AND r.code = 'ACCOUNTANT'
  AND r.deleted_at IS NULL
  AND b.code = 'SG'
  AND b.deleted_at IS NULL
  AND ubr.scope_type = 'GLOBAL'
  AND ubr.deleted_at IS NULL;
