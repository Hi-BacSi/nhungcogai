"use client";

import type { UserSummary } from "@/api/users";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatAssignmentLabel } from "@/components/features/users/user-utils";

export interface UserTableRowProps {
  user: UserSummary;
  isSelf: boolean;
  disabled: boolean;
  onEdit: (user: UserSummary) => void;
  onToggleStatus: (user: UserSummary) => void;
  onResetPassword: (user: UserSummary) => void;
  onRevokeSessions: (user: UserSummary) => void;
}

function UserRowActions({
  user,
  isSelf,
  disabled,
  onEdit,
  onToggleStatus,
  onResetPassword,
  onRevokeSessions,
}: UserTableRowProps) {
  return (
    <div className="flex flex-wrap" style={{ gap: "4px" }}>
      <Button type="button" size="sm" variant="secondary" disabled={disabled} onClick={() => onEdit(user)}>
        Sửa
      </Button>
      <Button
        type="button"
        size="sm"
        variant={user.is_active ? "danger" : "secondary"}
        disabled={disabled || (isSelf && user.is_active)}
        title={isSelf && user.is_active ? "Không thể tự khóa chính mình" : undefined}
        onClick={() => onToggleStatus(user)}
      >
        {user.is_active ? "Khóa" : "Mở khóa"}
      </Button>
      <Button type="button" size="sm" variant="secondary" disabled={disabled} onClick={() => onResetPassword(user)}>
        Đặt lại MK
      </Button>
      <Button type="button" size="sm" variant="secondary" disabled={disabled} onClick={() => onRevokeSessions(user)}>
        Thu hồi phiên
      </Button>
    </div>
  );
}

/** Một dòng bảng tài khoản nhân sự kèm các nút thao tác nhanh. */
export function UserTableRow(props: UserTableRowProps) {
  const { user, isSelf } = props;
  return (
    <tr style={{ borderTop: "1px solid var(--color-border)" }}>
      <td style={{ padding: "var(--space-md)" }}>
        <div className="font-medium" style={{ color: "var(--color-text)" }}>
          {user.full_name}
          {isSelf && <span className="ml-2 text-[12px]" style={{ color: "var(--color-text-muted)" }}>(Bạn)</span>}
        </div>
        <div className="text-[12px]" style={{ color: "var(--color-text-muted)" }}>
          {user.username}{user.phone ? ` · ${user.phone}` : ""}
        </div>
      </td>
      <td style={{ padding: "var(--space-md)" }}>
        <div className="flex flex-wrap" style={{ gap: "var(--space-sm)" }}>
          {user.assignments.map((a, idx) => (
            <Badge key={`${a.role_code}-${a.branch_id ?? "global"}-${idx}`} label={formatAssignmentLabel(a)} tone="primary" />
          ))}
        </div>
      </td>
      <td className="ncg-num" style={{ padding: "var(--space-md)", textAlign: "center" }}>
        {user.active_sessions_count}
      </td>
      <td style={{ padding: "var(--space-md)" }}>
        <Badge label={user.is_active ? "Đang hoạt động" : "Đã khóa"} tone={user.is_active ? "success" : "danger"} />
      </td>
      <td style={{ padding: "var(--space-md)" }}>
        <UserRowActions {...props} />
      </td>
    </tr>
  );
}

export default UserTableRow;
