"use client";

import { useState } from "react";

import type {
  CreateUserInput,
  UpdateUserInput,
  UserSummary,
} from "@/api/users";
import type { UserDraft } from "@/components/features/users/user-utils";
import type { ActionFailure, ActionOutcome } from "@/hooks/use-users";
import type { UiActionError } from "@/lib/api-error";

export interface UserModalsActions {
  submitCreate: (payload: CreateUserInput) => Promise<ActionOutcome<{ user: UserSummary }>>;
  submitUpdate: (
    id: number,
    payload: UpdateUserInput,
  ) => Promise<ActionOutcome<{ user: UserSummary }>>;
  submitStatus: (
    id: number,
    active: boolean,
  ) => Promise<ActionOutcome<{ user: { id: number; is_active: boolean; revoked_sessions_count: number } }>>;
  submitResetPassword: (
    id: number,
    pwd: string,
  ) => Promise<ActionOutcome<{ updated: boolean; revoked_sessions_count: number }>>;
  submitRevokeSessions: (
    id: number,
  ) => Promise<ActionOutcome<{ revoked: boolean; revoked_sessions_count: number }>>;
}

function useUserModalState() {
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [resetTarget, setResetTarget] = useState<UserSummary | null>(null);
  const [statusTarget, setStatusTarget] = useState<UserSummary | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<UserSummary | null>(null);
  const [modalError, setModalError] = useState<UiActionError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const closeAll = () => {
    setFormOpen(false);
    setEditingUser(null);
    setResetTarget(null);
    setStatusTarget(null);
    setRevokeTarget(null);
    setModalError(null);
  };

  const openCreate = () => { setModalError(null); setEditingUser(null); setFormOpen(true); };
  const openEdit = (user: UserSummary) => { setModalError(null); setEditingUser(user); setFormOpen(true); };
  const openReset = (user: UserSummary) => { setModalError(null); setResetTarget(user); };
  const openStatus = (user: UserSummary) => { setModalError(null); setStatusTarget(user); };
  const openRevoke = (user: UserSummary) => { setModalError(null); setRevokeTarget(user); };
  const closeReset = () => { setResetTarget(null); setModalError(null); };
  const closeStatus = () => { setStatusTarget(null); setModalError(null); };
  const closeRevoke = () => { setRevokeTarget(null); setModalError(null); };

  return {
    formOpen, editingUser, resetTarget, statusTarget, revokeTarget, modalError, notice,
    setEditingUser, setStatusTarget, setRevokeTarget, setModalError, setNotice,
    closeAll, openCreate, openEdit, openReset, openStatus, openRevoke,
    closeReset, closeStatus, closeRevoke,
  };
}

type ModalState = ReturnType<typeof useUserModalState>;

function useUserFormModal(actions: UserModalsActions, state: ModalState) {
  async function handleSubmitForm(
    draft: UserDraft,
    isEdit: boolean,
  ): Promise<ActionFailure | null> {
    const outcome =
      isEdit && state.editingUser
        ? await actions.submitUpdate(state.editingUser.id, {
            full_name: draft.full_name.trim(),
            phone: draft.phone.trim() || null,
            assignments: draft.assignments,
          })
        : await actions.submitCreate({
            full_name: draft.full_name.trim(),
            username: draft.username.trim(),
            phone: draft.phone.trim() || null,
            password: draft.password,
            assignments: draft.assignments,
          });
    if (!outcome.ok) {
      state.setModalError(outcome.error);
      return outcome;
    }
    state.closeAll();
    state.setNotice(isEdit ? "Đã cập nhật tài khoản nhân sự." : "Đã tạo tài khoản nhân sự.");
    return null;
  }
  return { handleSubmitForm };
}

function useUserAccountModals(actions: UserModalsActions, state: ModalState) {
  async function handleResetPassword(password: string): Promise<boolean> {
    if (!state.resetTarget) return false;
    const outcome = await actions.submitResetPassword(state.resetTarget.id, password);
    if (!outcome.ok) {
      state.setModalError(outcome.error);
      return false;
    }
    const revoked = outcome.data.revoked_sessions_count ?? 0;
    state.closeAll();
    state.setNotice(`Đã đặt lại mật khẩu và thu hồi ${revoked} phiên đang mở.`);
    return true;
  }

  async function handleConfirmStatus() {
    if (!state.statusTarget) return;
    const outcome = await actions.submitStatus(state.statusTarget.id, !state.statusTarget.is_active);
    if (!outcome.ok) {
      state.setModalError(outcome.error);
      return;
    }
    const revoked = outcome.data.user?.revoked_sessions_count ?? 0;
    const active = outcome.data.user?.is_active;
    state.setNotice(
      active
        ? "Đã mở khóa tài khoản nhân sự."
        : `Đã khóa tài khoản và thu hồi ${revoked} phiên đang mở.`,
    );
    state.setStatusTarget(null);
  }

  async function handleConfirmRevoke() {
    if (!state.revokeTarget) return;
    const outcome = await actions.submitRevokeSessions(state.revokeTarget.id);
    if (!outcome.ok) {
      state.setModalError(outcome.error);
      return;
    }
    state.setNotice(
      `Đã thu hồi ${outcome.data.revoked_sessions_count} phiên của ${state.revokeTarget.full_name}.`,
    );
    state.setRevokeTarget(null);
  }

  return { handleResetPassword, handleConfirmStatus, handleConfirmRevoke };
}

/** Quản lý state và handler cho toàn bộ modal/hộp thoại của màn SCR-18 (`UC-33`). */
export function useUserModals(actions: UserModalsActions) {
  const state = useUserModalState();
  const form = useUserFormModal(actions, state);
  const account = useUserAccountModals(actions, state);
  return { ...state, ...form, ...account };
}

export default useUserModals;
