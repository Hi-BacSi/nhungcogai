"use client";

import type { UserSummary } from "@/api/users";
import { UserTableRow } from "@/components/features/users/UserTableRow";

export interface UserTableProps {
  users: UserSummary[];
  currentUserId: number | null;
  disabled: boolean;
  onEdit: (user: UserSummary) => void;
  onToggleStatus: (user: UserSummary) => void;
  onResetPassword: (user: UserSummary) => void;
  onRevokeSessions: (user: UserSummary) => void;
}

/** Bảng danh sách tài khoản nhân sự (cuộn ngang trên màn nhỏ). */
export function UserTable({
  users,
  currentUserId,
  disabled,
  onEdit,
  onToggleStatus,
  onResetPassword,
  onRevokeSessions,
}: UserTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr style={{ color: "var(--color-text-muted)" }}>
            <th style={{ padding: "var(--space-md)" }}>Nhân sự</th>
            <th style={{ padding: "var(--space-md)" }}>Chức vụ &amp; Phạm vi</th>
            <th style={{ padding: "var(--space-md)", textAlign: "center" }}>Phiên mở</th>
            <th style={{ padding: "var(--space-md)" }}>Trạng thái</th>
            <th style={{ padding: "var(--space-md)" }}>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <UserTableRow
              key={user.id}
              user={user}
              isSelf={currentUserId !== null && Number(user.id) === currentUserId}
              disabled={disabled}
              onEdit={onEdit}
              onToggleStatus={onToggleStatus}
              onResetPassword={onResetPassword}
              onRevokeSessions={onRevokeSessions}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default UserTable;
