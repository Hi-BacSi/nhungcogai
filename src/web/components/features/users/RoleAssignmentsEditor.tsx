"use client";

import type { BranchOption, UserAssignmentInput, UserRoleOption } from "@/api/users";
import { RoleAssignmentRow } from "@/components/features/users/RoleAssignmentRow";

export interface RoleAssignmentsEditorProps {
  roles: UserRoleOption[];
  branches: BranchOption[];
  value: UserAssignmentInput[];
  disabled: boolean;
  error?: string | null;
  onChange: (next: UserAssignmentInput[]) => void;
}

function toggleRole(
  value: UserAssignmentInput[],
  role: UserRoleOption,
  firstBranchId: number | null,
): UserAssignmentInput[] {
  if (value.some((a) => a.role_code === role.code)) {
    return value.filter((a) => a.role_code !== role.code);
  }
  const next: UserAssignmentInput = role.is_global_scope_required
    ? { role_code: role.code, scope_type: "GLOBAL", branch_id: null }
    : { role_code: role.code, scope_type: "BRANCH", branch_id: firstBranchId };
  return [...value, next];
}

function changeScope(
  value: UserAssignmentInput[],
  role: UserRoleOption,
  scope: "GLOBAL" | "BRANCH",
  firstBranchId: number | null,
): UserAssignmentInput[] {
  const filtered = value.filter((a) => a.role_code !== role.code);
  if (scope === "GLOBAL") {
    return [...filtered, { role_code: role.code, scope_type: "GLOBAL", branch_id: null }];
  }
  return [...filtered, { role_code: role.code, scope_type: "BRANCH", branch_id: firstBranchId }];
}

function toggleBranch(
  value: UserAssignmentInput[],
  roleCode: string,
  branchId: number,
  isSingleBranch: boolean,
): UserAssignmentInput[] {
  const filtered = value.filter((a) => a.role_code !== roleCode);
  if (isSingleBranch) {
    return [...filtered, { role_code: roleCode, scope_type: "BRANCH", branch_id: branchId }];
  }
  const current = value.filter((a) => a.role_code === roleCode && a.scope_type === "BRANCH");
  const exists = current.some((a) => Number(a.branch_id) === branchId);
  const next = exists
    ? current.filter((a) => Number(a.branch_id) !== branchId)
    : [...current, { role_code: roleCode, scope_type: "BRANCH" as const, branch_id: branchId }];
  return [...filtered, ...next];
}

/** Khối chọn nhiều chức vụ kèm phạm vi chi nhánh cho 1 tài khoản (UC-33). */
export function RoleAssignmentsEditor({
  roles,
  branches,
  value,
  disabled,
  error = null,
  onChange,
}: RoleAssignmentsEditorProps) {
  const firstBranchId = branches[0] != null ? Number(branches[0].id) : null;
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <p className="font-medium" style={{ fontSize: "var(--text-body)" }}>
        Chức vụ &amp; phạm vi chi nhánh <span style={{ color: "var(--color-error)" }}>*</span>
      </p>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {roles.map((role) => (
          <RoleAssignmentRow
            key={role.code}
            role={role}
            assignments={value}
            branches={branches}
            disabled={disabled}
            onToggle={(r) => onChange(toggleRole(value, r, firstBranchId))}
            onScopeChange={(r, s) => onChange(changeScope(value, r, s, firstBranchId))}
            onBranchToggle={(code, id) => onChange(toggleBranch(value, code, id, Boolean(role.is_single_branch_required)))}
          />
        ))}
      </div>
      {error && (
        <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
          {error}
        </p>
      )}
    </div>
  );
}

export default RoleAssignmentsEditor;
