-- Migration 009 (down) — Hoàn nguyên về schema v1.5 (sau Migration 008)

-- 1. Khôi phục cờ phạm vi của ACCOUNTANT về GLOBAL (v1.5)
UPDATE roles
SET
  is_global_scope_required = true,
  is_single_branch_required = false,
  updated_at = NOW()
WHERE code = 'ACCOUNTANT'
  AND deleted_at IS NULL;

-- 2. Tránh trùng uq_user_branch_roles_assignment_active khi đổi nhiều dòng BRANCH về GLOBAL (branch_id = NULL):
--    Xóa mềm các dòng BRANCH trùng lặp, giữ lại dòng id nhỏ nhất cho mỗi user
UPDATE user_branch_roles ubr
SET
  is_active = false,
  deleted_at = NOW(),
  updated_at = NOW()
FROM roles r
WHERE ubr.role_id = r.id
  AND r.code = 'ACCOUNTANT'
  AND r.deleted_at IS NULL
  AND ubr.scope_type = 'BRANCH'
  AND ubr.deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM user_branch_roles keep
    WHERE keep.user_id = ubr.user_id
      AND keep.role_id = ubr.role_id
      AND keep.scope_type = 'BRANCH'
      AND keep.deleted_at IS NULL
      AND keep.id < ubr.id
  );

-- 3. Xóa mềm dòng BRANCH nếu user đã có sẵn dòng GLOBAL đang hoạt động
UPDATE user_branch_roles ubr
SET
  is_active = false,
  deleted_at = NOW(),
  updated_at = NOW()
FROM roles r
WHERE ubr.role_id = r.id
  AND r.code = 'ACCOUNTANT'
  AND r.deleted_at IS NULL
  AND ubr.scope_type = 'BRANCH'
  AND ubr.deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM user_branch_roles g
    WHERE g.user_id = ubr.user_id
      AND g.role_id = ubr.role_id
      AND g.scope_type = 'GLOBAL'
      AND g.deleted_at IS NULL
  );

-- 4. Khôi phục các dòng ACCOUNTANT / BRANCH còn lại về GLOBAL
UPDATE user_branch_roles ubr
SET
  scope_type = 'GLOBAL',
  branch_id = NULL,
  updated_at = NOW()
FROM roles r
WHERE ubr.role_id = r.id
  AND r.code = 'ACCOUNTANT'
  AND r.deleted_at IS NULL
  AND ubr.scope_type = 'BRANCH'
  AND ubr.deleted_at IS NULL;
