"use client";

import { useEffect, useState } from "react";

import type { BranchOption, UserRoleOption } from "@/api/users";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { UserFilterState } from "@/hooks/use-users";

export interface UserFiltersProps {
  params: UserFilterState;
  roles: UserRoleOption[];
  branches: BranchOption[];
  onChange: (next: Partial<UserFilterState>) => void;
}

function UserFilterSelects({
  params,
  roles,
  branches,
  onChange,
}: Omit<UserFiltersProps, "params"> & { params: UserFilterState }) {
  return (
    <>
      <Select
        id="user-filter-role"
        label="Chức vụ"
        value={params.role_code}
        onChange={(e) => onChange({ role_code: e.target.value, page: 1 })}
      >
        <option value="">Tất cả chức vụ</option>
        {roles.map((role) => (
          <option key={role.code} value={role.code}>{role.name}</option>
        ))}
      </Select>
      <Select
        id="user-filter-status"
        label="Trạng thái"
        value={params.status}
        onChange={(e) => onChange({ status: e.target.value as UserFilterState["status"], page: 1 })}
      >
        <option value="">Tất cả trạng thái</option>
        <option value="ACTIVE">Đang hoạt động</option>
        <option value="INACTIVE">Đã khóa</option>
      </Select>
      <Select
        id="user-filter-branch"
        label="Chi nhánh"
        value={params.branch_id}
        onChange={(e) => onChange({ branch_id: e.target.value, page: 1 })}
      >
        <option value="">Tất cả chi nhánh</option>
        {branches.map((branch) => (
          <option key={branch.id} value={String(branch.id)}>{branch.name}</option>
        ))}
      </Select>
    </>
  );
}

/** Hàng tìm kiếm & bộ lọc danh sách tài khoản nhân sự (SCR-18). */
export function UserFilters({ params, roles, branches, onChange }: UserFiltersProps) {
  const [draftQ, setDraftQ] = useState(params.q);
  useEffect(() => { setDraftQ(params.q); }, [params.q]);

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          id="user-filter-q"
          label="Tìm theo tên / tài khoản / SĐT"
          placeholder="Nhập từ khóa..."
          value={draftQ}
          onChange={(e) => setDraftQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") onChange({ q: draftQ.trim(), page: 1 }); }}
        />
        <UserFilterSelects params={params} roles={roles} branches={branches} onChange={onChange} />
      </div>
      <div className="flex flex-wrap items-center" style={{ gap: "var(--space-md)" }}>
        <Button type="button" variant="primary" onClick={() => onChange({ q: draftQ.trim(), page: 1 })}>
          Tìm kiếm
        </Button>
        <Button type="button" variant="secondary" onClick={() => { setDraftQ(""); onChange({ q: "", status: "", role_code: "", branch_id: "", page: 1 }); }}>
          Xóa bộ lọc
        </Button>
      </div>
    </div>
  );
}

export default UserFilters;
