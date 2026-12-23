"use client";

import type { BranchOption, UserAssignmentInput, UserRoleOption } from "@/api/users";
import { Select } from "@/components/ui/Select";

export interface RoleAssignmentRowProps {
  role: UserRoleOption;
  assignments: UserAssignmentInput[];
  branches: BranchOption[];
  disabled: boolean;
  onToggle: (role: UserRoleOption) => void;
  onScopeChange: (role: UserRoleOption, scope: "GLOBAL" | "BRANCH") => void;
  onBranchToggle: (roleCode: string, branchId: number) => void;
}

function BranchChoices({
  role,
  branchIds,
  branches,
  disabled,
  onBranchToggle,
}: {
  role: UserRoleOption;
  branchIds: number[];
  branches: BranchOption[];
  disabled: boolean;
  onBranchToggle: (roleCode: string, branchId: number) => void;
}) {
  return (
    <div className="flex flex-wrap" style={{ gap: "var(--space-md)" }}>
      {branches.map((b) => (
        <label key={b.id} className="flex items-center gap-1 text-sm">
          <input
            type={role.is_single_branch_required ? "radio" : "checkbox"}
            name={`branch-${role.code}`}
            checked={branchIds.includes(Number(b.id))}
            disabled={disabled}
            onChange={() => onBranchToggle(role.code, Number(b.id))}
          />
          <span>{b.name}</span>
        </label>
      ))}
    </div>
  );
}

/** Một dòng chọn chức vụ và phạm vi chi nhánh trong modal nhân sự (SCR-18). */
export function RoleAssignmentRow({
  role,
  assignments,
  branches,
  disabled,
  onToggle,
  onScopeChange,
  onBranchToggle,
}: RoleAssignmentRowProps) {
  const selected = assignments.some((a) => a.role_code === role.code);
  const current = assignments.find((a) => a.role_code === role.code);
  const branchIds = assignments
    .filter((a) => a.role_code === role.code && a.scope_type === "BRANCH")
    .map((a) => Number(a.branch_id));
  const scope = role.is_global_scope_required ? "GLOBAL" : (current?.scope_type ?? "BRANCH");

  return (
    <div className="flex flex-col rounded-lg" style={{ border: "1px solid var(--color-border)", padding: "var(--space-md)", gap: "var(--space-sm)" }}>
      <label className="flex items-center gap-2 font-medium" style={{ fontSize: "var(--text-body)" }}>
        <input type="checkbox" checked={selected} disabled={disabled} onChange={() => onToggle(role)} className="ncg-touch-target" />
        <span>{role.name}</span>
      </label>
      {selected && role.is_global_scope_required && (
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
          Phạm vi: Toàn hệ thống (mặc định)
        </p>
      )}
      {selected && role.is_single_branch_required && (
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
          Bắt buộc chọn đúng 1 chi nhánh
        </p>
      )}
      {selected && !role.is_global_scope_required && !role.is_single_branch_required && (
        <Select id={`scope-${role.code}`} label="Phạm vi" value={scope} disabled={disabled} onChange={(e) => onScopeChange(role, e.target.value as "GLOBAL" | "BRANCH")}>
          <option value="GLOBAL">Toàn hệ thống</option>
          <option value="BRANCH">Chỉ chi nhánh được gán</option>
        </Select>
      )}
      {selected && scope === "BRANCH" && (
        <BranchChoices role={role} branchIds={branchIds} branches={branches} disabled={disabled} onBranchToggle={onBranchToggle} />
      )}
    </div>
  );
}

export default RoleAssignmentRow;
