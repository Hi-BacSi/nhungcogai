"use client";

import type { BranchOption, UserRoleOption, UserSummary } from "@/api/users";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ResetPasswordDialog } from "@/components/features/users/ResetPasswordDialog";
import { UserFormModal } from "@/components/features/users/UserFormModal";
import type { UserDraft } from "@/components/features/users/user-utils";
import type { ActionFailure } from "@/hooks/use-users";
import type { UiActionError } from "@/lib/api-error";

export interface UserActionModalsProps {
  formOpen: boolean;
  editingUser: UserSummary | null;
  roles: UserRoleOption[];
  branches: BranchOption[];
  resetTarget: UserSummary | null;
  statusTarget: UserSummary | null;
  revokeTarget: UserSummary | null;
  submitting: boolean;
  modalError: UiActionError | null;
  onCloseForm: () => void;
  onSubmitForm: (draft: UserDraft, isEdit: boolean) => Promise<ActionFailure | null>;
  onCloseReset: () => void;
  onSubmitReset: (password: string) => Promise<boolean>;
  onCloseStatus: () => void;
  onConfirmStatus: () => void;
  onCloseRevoke: () => void;
  onConfirmRevoke: () => void;
}

/** Gom toàn bộ modal/hộp thoại xác nhận của màn SCR-18 (UC-33). */
export function UserActionModals(props: UserActionModalsProps) {
  const {
    formOpen, editingUser, roles, branches, resetTarget, statusTarget, revokeTarget,
    submitting, modalError, onCloseForm, onSubmitForm, onCloseReset, onSubmitReset,
    onCloseStatus, onConfirmStatus, onCloseRevoke, onConfirmRevoke,
  } = props;

  const lockAction = statusTarget ? !statusTarget.is_active : false;

  return (
    <>
      <UserFormModal
        open={formOpen}
        user={editingUser}
        roles={roles}
        branches={branches}
        submitting={submitting}
        onClose={onCloseForm}
        onSubmit={onSubmitForm}
      />
      <ResetPasswordDialog
        open={Boolean(resetTarget)}
        user={resetTarget}
        submitting={submitting}
        error={modalError}
        onClose={onCloseReset}
        onSubmit={onSubmitReset}
      />
      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={lockAction ? `Mở khóa tài khoản ${statusTarget?.full_name}?` : `Khóa tài khoản ${statusTarget?.full_name}?`}
        description={
          lockAction
            ? "Tài khoản sẽ có thể đăng nhập lại ngay sau khi mở khóa."
            : "Khi khóa tài khoản, mọi phiên đang mở của nhân sự sẽ bị thu hồi ngay lập tức."
        }
        confirmLabel={lockAction ? "Mở khóa" : "Khóa tài khoản"}
        confirmVariant={lockAction ? "primary" : "danger"}
        showReasonInput={false}
        loading={submitting}
        error={modalError}
        onCancel={onCloseStatus}
        onConfirm={() => onConfirmStatus()}
      />
      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={`Thu hồi mọi phiên của ${revokeTarget?.full_name}?`}
        description="Toàn bộ phiên đang đăng nhập của tài khoản này sẽ bị đăng xuất ngay lập tức."
        confirmLabel="Thu hồi phiên"
        confirmVariant="danger"
        showReasonInput={false}
        loading={submitting}
        error={modalError}
        onCancel={onCloseRevoke}
        onConfirm={() => onConfirmRevoke()}
      />
    </>
  );
}

export default UserActionModals;
