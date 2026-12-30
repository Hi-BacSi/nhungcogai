"use client";

import { useState } from "react";

import type { OperatingExpenseItem } from "@/api/operating-expenses";
import { ExpenseTabs } from "@/components/features/expenses/ExpenseTabs";
import { OperatingExpenseDeleteModal } from "@/components/features/operating-expenses/OperatingExpenseDeleteModal";
import { OperatingExpenseEditModal } from "@/components/features/operating-expenses/OperatingExpenseEditModal";
import { OperatingExpenseFilters } from "@/components/features/operating-expenses/OperatingExpenseFilters";
import { OperatingExpenseFormCard } from "@/components/features/operating-expenses/OperatingExpenseFormCard";
import { OperatingExpenseTable } from "@/components/features/operating-expenses/OperatingExpenseTable";
import { formatVnd } from "@/components/features/operating-expenses/operating-expense-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MoneyText } from "@/components/ui/MoneyText";
import { useOperatingExpenses } from "@/hooks/use-operating-expenses";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

/**
 * SCR-13: Chi phí Vận hành chi nhánh (`/chi-phi`, UC-29 v1.1).
 * Mọi thao tác ghi/duyệt/từ chối đi qua hook `useOperatingExpenses`.
 */
export default function OperatingExpensesPage() {
  const {
    me,
    branches,
    isBranchLocked,
    lockedBranchId,
    canView,
    canCreate,
    canReview,
    isAdmin,
    submitting,
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    createExpense,
    approveExpense,
    rejectExpense,
    updateExpense,
    deleteExpense,
    reloadMe,
  } = useOperatingExpenses();

  const [showForm, setShowForm] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [approving, setApproving] = useState<OperatingExpenseItem | null>(null);
  const [rejecting, setRejecting] = useState<OperatingExpenseItem | null>(null);
  const [editing, setEditing] = useState<OperatingExpenseItem | null>(null);
  const [deleting, setDeleting] = useState<OperatingExpenseItem | null>(null);
  const [deleteError, setDeleteError] = useState<UiActionError | null>(null);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [dialogError, setDialogError] = useState<UiActionError | null>(null);

  function handleRefresh(notice?: string) {
    setSuccessNotice(notice ?? null);
    void refetch();
  }

  async function runDialogAction(
    action: () => Promise<void>,
    onDone: () => void,
    notice: string,
  ) {
    setDialogLoading(true);
    setDialogError(null);
    try {
      await action();
      onDone();
      handleRefresh(notice);
    } catch (err) {
      setDialogError(toUiErrorState(err));
    } finally {
      setDialogLoading(false);
    }
  }

  function confirmApprove() {
    if (!approving) return;
    void runDialogAction(
      () => approveExpense(approving.id).then(() => undefined),
      () => setApproving(null),
      "Đã duyệt phiếu chi vận hành thành công.",
    );
  }

  function confirmReject(reason: string) {
    if (!rejecting) return;
    void runDialogAction(
      () => rejectExpense(rejecting.id, reason).then(() => undefined),
      () => setRejecting(null),
      "Đã từ chối phiếu chi vận hành.",
    );
  }

  async function confirmDelete() {
    if (!deleting || submitting) return;
    setDeleteError(null);
    const outcome = await deleteExpense(deleting.id);
    if (!outcome.ok) {
      setDeleteError(outcome.error);
      return;
    }
    setDeleting(null);
    setSuccessNotice("Đã xóa mềm phiếu chi vận hành.");
  }

  function handleFilterSubmit() {
    if (params.page === 1) {
      setParams((prev) => ({ ...prev, page: 1 }));
      void refetch();
    } else {
      setParams((prev) => ({ ...prev, page: 1 }));
    }
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Chi phí Vận hành chi nhánh
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Chờ duyệt: {formatVnd(summary.pending_amount_vnd)} · Đã duyệt:{" "}
            {formatVnd(summary.approved_amount_vnd)}
          </p>
        </div>
        {me && canCreate && (
          <Button
            type="button"
            variant="primary"
            onClick={() => setShowForm((prev) => !prev)}
          >
            {showForm ? "Ẩn biểu mẫu" : "+ Tạo phiếu chi"}
          </Button>
        )}
      </div>

      {me && <ExpenseTabs roles={me.roles.map((r) => r.role_code)} />}

      {initError && (
        <Alert
          variant="error"
          code={initError.code ?? null}
          message={initError.message}
          onRetry={() => void reloadMe()}
        />
      )}

      {me && !canView && (
        <Alert
          variant="error"
          code="AUTH-002"
          message="Không đủ quyền theo chức vụ và phạm vi chi nhánh."
        />
      )}

      {me && canView && (
        <>
          {summary.missing_electricity_or_fuel_in_month && (
            <Alert variant="info" message="Tháng này chưa ghi nhận chi phí điện/xăng" />
          )}

          {successNotice && <Alert variant="success" message={successNotice} />}

          <OperatingExpenseFilters
            branches={branches}
            isBranchLocked={isBranchLocked}
            params={params}
            loading={loading}
            onFilterChange={setParams}
            onSubmit={handleFilterSubmit}
          />

          {canCreate && showForm && (
            <OperatingExpenseFormCard
              branches={branches}
              isBranchLocked={isBranchLocked}
              lockedBranchId={lockedBranchId}
              onSubmit={createExpense}
              onCancel={() => setShowForm(false)}
              onCreated={() => {
                setShowForm(false);
                handleRefresh("Đã tạo phiếu chi vận hành ở trạng thái Chờ duyệt.");
              }}
            />
          )}

          <div className="flex flex-wrap gap-4">
            <div
              className="ncg-card flex-1"
              style={{
                padding: "var(--space-lg)",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-card)",
                backgroundColor: "var(--color-bg)",
              }}
            >
              <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                Tổng chờ duyệt
              </p>
              <p className="mt-1 font-semibold">
                <MoneyText amountVnd={summary.pending_amount_vnd} />
              </p>
            </div>
            <div
              className="ncg-card flex-1"
              style={{
                padding: "var(--space-lg)",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-card)",
                backgroundColor: "var(--color-bg)",
              }}
            >
              <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                Tổng đã duyệt
              </p>
              <p className="mt-1 font-semibold">
                <MoneyText amountVnd={summary.approved_amount_vnd} />
              </p>
            </div>
          </div>

          <OperatingExpenseTable
            items={items}
            meta={meta}
            loading={loading}
            error={error}
            canReview={canReview}
            canCreate={canCreate}
            isAdmin={isAdmin}
            showBranchColumn={!isBranchLocked && !params.branch_id}
            onRetry={() => void refetch()}
            onPageChange={(nextPage) => setParams((prev) => ({ ...prev, page: nextPage }))}
            onApprove={(item) => {
              setDialogError(null);
              setApproving(item);
            }}
            onReject={(item) => {
              setDialogError(null);
              setRejecting(item);
            }}
            onEdit={(item) => {
              setEditing(item);
            }}
            onDelete={(item) => {
              setDeleteError(null);
              setDeleting(item);
            }}
            onCreateClick={() => setShowForm(true)}
          />
        </>
      )}

      {approving && (
        <ConfirmDialog
          key={`approve-${approving.id}`}
          open
          title="Duyệt phiếu chi vận hành"
          description={`Xác nhận duyệt phiếu #${approving.id} số tiền ${formatVnd(approving.amount_vnd)}? Nếu chi từ quỹ chi nhánh, hệ thống sẽ trừ quỹ tương ứng.`}
          confirmLabel="Duyệt"
          confirmVariant="primary"
          showReasonInput={false}
          loading={dialogLoading}
          error={dialogError}
          onCancel={() => setApproving(null)}
          onConfirm={confirmApprove}
        />
      )}

      {rejecting && (
        <ConfirmDialog
          key={`reject-${rejecting.id}`}
          open
          title="Từ chối phiếu chi vận hành"
          description={`Xác nhận từ chối phiếu #${rejecting.id} (${formatVnd(rejecting.amount_vnd)})?`}
          confirmLabel="Từ chối"
          confirmVariant="danger"
          requireReason
          showReasonInput
          reasonLabel="Lý do từ chối"
          reasonPlaceholder="Nhập lý do từ chối phiếu chi"
          loading={dialogLoading}
          error={dialogError}
          onCancel={() => setRejecting(null)}
          onConfirm={confirmReject}
        />
      )}

      {isAdmin && editing && (
        <OperatingExpenseEditModal
          key={`edit-${editing.id}`}
          expense={editing}
          submitting={submitting}
          onClose={() => setEditing(null)}
          onSubmit={(id, payload) => updateExpense(id, payload)}
          onSuccess={(msg) => setSuccessNotice(msg)}
        />
      )}

      {isAdmin && deleting && (
        <OperatingExpenseDeleteModal
          key={`delete-${deleting.id}`}
          expense={deleting}
          loading={submitting}
          error={deleteError}
          onCancel={() => setDeleting(null)}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  );
}
