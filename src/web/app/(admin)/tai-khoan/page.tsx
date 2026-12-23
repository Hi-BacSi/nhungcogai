"use client";

import { UserActionModals } from "@/components/features/users/UserActionModals";
import { UserFilters } from "@/components/features/users/UserFilters";
import { UserTable } from "@/components/features/users/UserTable";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import { useUserModals } from "@/hooks/use-user-modals";
import { useUsers } from "@/hooks/use-users";
import type { UiActionError } from "@/lib/api-error";

function UsersPageHeader({ onOpenCreate }: { onOpenCreate: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-semibold" style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}>
            Tài khoản nhân sự &amp; Phân quyền
          </h1>
          <Badge label="Toàn hệ thống" tone="primary" />
        </div>
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
          Cấp, thu hồi tài khoản nhân sự, đặt lại mật khẩu, thu hồi phiên và phân quyền chức vụ theo chi nhánh.
        </p>
      </div>
      <Button type="button" variant="primary" onClick={onOpenCreate}>
        + Tạo tài khoản
      </Button>
    </div>
  );
}

function ReferenceErrorAlert({ error, onRetry }: { error: UiActionError; onRetry: () => void }) {
  return (
    <Alert
      variant="error"
      code={error.code}
      message={error.message}
      extra={
        <div>
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Tải lại
          </Button>
        </div>
      }
    />
  );
}

type UsersState = ReturnType<typeof useUsers>;
type ModalsState = ReturnType<typeof useUserModals>;

function UsersMainSection({ usersState, modals }: { usersState: UsersState; modals: ModalsState }) {
  return (
    <section className="ncg-card flex flex-col" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}>
      {usersState.referenceError && (
        <ReferenceErrorAlert
          error={usersState.referenceError}
          onRetry={() => void usersState.reloadReference()}
        />
      )}
      <UserFilters
        params={usersState.params}
        roles={usersState.roles}
        branches={usersState.branches}
        onChange={usersState.setParams}
      />
      {modals.notice && <Alert variant="success" message={modals.notice} />}
      <StateView
        isLoading={usersState.loading}
        error={usersState.error}
        isEmpty={!usersState.loading && !usersState.error && usersState.users.length === 0}
        onRetry={() => void usersState.refetch()}
        emptyTitle="Chưa có tài khoản nhân sự nào phù hợp bộ lọc"
        emptyDescription="Thêm tài khoản nhân sự mới hoặc xóa bộ lọc để xem toàn bộ danh sách."
        emptyActionLabel="+ Tạo tài khoản"
        onEmptyAction={modals.openCreate}
      >
        <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
          <UserTable
            users={usersState.users}
            currentUserId={usersState.currentUserId}
            disabled={usersState.submitting}
            onEdit={modals.openEdit}
            onToggleStatus={modals.openStatus}
            onResetPassword={modals.openReset}
            onRevokeSessions={modals.openRevoke}
          />
          <Pagination
            meta={usersState.meta}
            disabled={usersState.loading}
            onPageChange={(page) => usersState.setParams({ page })}
          />
        </div>
      </StateView>
    </section>
  );
}

/**
 * SCR-18: Tài khoản nhân sự & Phân quyền (`/tai-khoan`, UC-33).
 * Chỉ Chủ shop (Admin) truy cập; đủ 4 UI states qua `StateView`.
 */
export default function UsersPage() {
  const usersState = useUsers();
  const modals = useUserModals(usersState);

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <UsersPageHeader onOpenCreate={modals.openCreate} />
      <UsersMainSection usersState={usersState} modals={modals} />
      <UserActionModals
        formOpen={modals.formOpen}
        editingUser={modals.editingUser}
        roles={usersState.roles}
        branches={usersState.branches}
        resetTarget={modals.resetTarget}
        statusTarget={modals.statusTarget}
        revokeTarget={modals.revokeTarget}
        submitting={usersState.submitting}
        modalError={modals.modalError}
        onCloseForm={modals.closeAll}
        onSubmitForm={modals.handleSubmitForm}
        onCloseReset={modals.closeReset}
        onSubmitReset={modals.handleResetPassword}
        onCloseStatus={modals.closeStatus}
        onConfirmStatus={() => void modals.handleConfirmStatus()}
        onCloseRevoke={modals.closeRevoke}
        onConfirmRevoke={() => void modals.handleConfirmRevoke()}
      />
    </div>
  );
}
