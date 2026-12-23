"use client";

import { Input } from "@/components/ui/Input";
import { PasswordWithActions } from "@/components/features/users/PasswordWithActions";
import type { UserDraft } from "@/components/features/users/user-utils";

export interface UserFormFieldsProps {
  draft: UserDraft;
  isEdit: boolean;
  disabled: boolean;
  fieldErrors: Record<string, string>;
  onChange: (patch: Partial<UserDraft>) => void;
}

/** Khối ô nhập thông tin định danh & mật khẩu trong modal nhân sự (SCR-18). */
export function UserFormFields({
  draft,
  isEdit,
  disabled,
  fieldErrors,
  onChange,
}: UserFormFieldsProps) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <Input
        id="user-form-full-name"
        label="Họ và tên"
        requiredMark
        value={draft.full_name}
        error={fieldErrors.full_name}
        disabled={disabled}
        placeholder="VD: Nguyễn Văn A"
        onChange={(e) => onChange({ full_name: e.target.value })}
      />
      {!isEdit && (
        <Input
          id="user-form-username"
          label="Tên đăng nhập (SĐT / Email / Username)"
          requiredMark
          value={draft.username}
          error={fieldErrors.username}
          disabled={disabled}
          placeholder="VD: 0912345678 hoặc nhanvien@nhungcogai.vn"
          onChange={(e) => onChange({ username: e.target.value })}
        />
      )}
      <Input
        id="user-form-phone"
        label="Số điện thoại liên hệ"
        value={draft.phone}
        error={fieldErrors.phone}
        disabled={disabled}
        placeholder="VD: 0912345678"
        inputMode="tel"
        onChange={(e) => onChange({ phone: e.target.value })}
      />
      {!isEdit && (
        <PasswordWithActions
          id="user-form-password"
          label="Mật khẩu ban đầu"
          value={draft.password}
          error={fieldErrors.password}
          disabled={disabled}
          onChange={(password) => onChange({ password })}
        />
      )}
    </div>
  );
}

export default UserFormFields;
