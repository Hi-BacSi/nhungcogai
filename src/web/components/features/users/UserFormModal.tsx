"use client";

import { useEffect, useState } from "react";

import type { BranchOption, UserRoleOption, UserSummary } from "@/api/users";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { RoleAssignmentsEditor } from "@/components/features/users/RoleAssignmentsEditor";
import { UserFormFields } from "@/components/features/users/UserFormFields";
import { assignmentsToInput, validateUserDraft, type UserDraft } from "@/components/features/users/user-utils";
import type { ActionFailure } from "@/hooks/use-users";

export interface UserFormModalProps {
  open: boolean;
  user: UserSummary | null;
  roles: UserRoleOption[];
  branches: BranchOption[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (draft: UserDraft, isEdit: boolean) => Promise<ActionFailure | null>;
}

function emptyDraft(user: UserSummary | null): UserDraft {
  return {
    full_name: user?.full_name ?? "",
    username: user?.username ?? "",
    phone: user?.phone ?? "",
    password: "",
    assignments: user ? assignmentsToInput(user.assignments) : [],
  };
}

/** Modal tạo mới hoặc chỉnh sửa tài khoản nhân sự & phân quyền (SCR-18). */
export function UserFormModal({ open, user, roles, branches, submitting, onClose, onSubmit }: UserFormModalProps) {
  const [draft, setDraft] = useState<UserDraft>(() => emptyDraft(user));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<{ code: string | null; message: string } | null>(null);
  const isEdit = Boolean(user);

  useEffect(() => {
    if (!open) return;
    setDraft(emptyDraft(user));
    setErrors({});
    setGeneralError(null);
  }, [open, user]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !submitting) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit() {
    const clientErrors = validateUserDraft(draft, isEdit);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }
    setErrors({});
    setGeneralError(null);
    const failure = await onSubmit(draft, isEdit);
    if (failure) {
      setErrors(failure.fieldErrors ?? {});
      setGeneralError(failure.error);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="user-form-title" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgb(42 32 40 / 0.45)" }}>
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" style={{ backgroundColor: "var(--color-bg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", boxShadow: "var(--shadow-modal)", padding: "var(--space-xl)" }}>
        <h2 id="user-form-title" className="font-semibold" style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}>
          {isEdit ? `Sửa tài khoản: ${user?.full_name}` : "Tạo tài khoản nhân sự"}
        </h2>
        <div className="flex flex-col" style={{ gap: "var(--space-lg)", marginTop: "var(--space-lg)" }}>
          <UserFormFields draft={draft} isEdit={isEdit} disabled={submitting} fieldErrors={errors} onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))} />
          <RoleAssignmentsEditor roles={roles} branches={branches} value={draft.assignments} disabled={submitting} error={errors.assignments} onChange={(assignments) => setDraft((prev) => ({ ...prev, assignments }))} />
          {generalError && <Alert variant="error" code={generalError.code} message={generalError.message} />}
          <div className="flex flex-wrap justify-end" style={{ gap: "var(--space-md)" }}>
            <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>Hủy</Button>
            <Button type="button" variant="primary" loading={submitting} loadingText="Đang lưu..." onClick={() => void handleSubmit()}>
              {isEdit ? "Lưu thay đổi" : "Lưu tài khoản"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserFormModal;
