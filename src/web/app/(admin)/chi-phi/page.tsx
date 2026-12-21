"use client";

import { useState } from "react";

import { ApiError } from "@/api/client";
import {
  approveOperatingExpense,
  rejectOperatingExpense,
  type OperatingExpenseCategory,
  type OperatingExpenseItem,
  type OperatingExpenseStatus,
} from "@/api/operating-expenses";
import { ExpenseTabs } from "@/components/features/expenses/ExpenseTabs";
import { OperatingExpenseFormCard } from "@/components/features/operating-expenses/OperatingExpenseFormCard";
import { OperatingExpenseTable } from "@/components/features/operating-expenses/OperatingExpenseTable";
import {
  EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_STATUS_OPTIONS,
  formatVnd,
} from "@/components/features/operating-expenses/operating-expense-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { MoneyText } from "@/components/ui/MoneyText";
import { useOperatingExpenses } from "@/hooks/use-operating-expenses";

/**
 * SCR-13: Chi phí Vận hành chi nhánh (`/chi-phi`, UC-29 v1.1).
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
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    reloadMe,
  } = useOperatingExpenses();

  const [showForm, setShowForm] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [approving, setApproving] = useState<OperatingExpenseItem | null>(null);
  const [rejecting, setRejecting] = useState<OperatingExpenseItem | null>(null);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [dialogError, setDialogError] = useState<{ code?: string | null; message: string } | null>(
    null,
  );

  function handleRefresh(notice?: string) {
    setSuccessNotice(notice ?? null);
    void refetch();
  }

  async function confirmApprove() {
    if (!approving) return;
    setDialogLoading(true);
    setDialogError(null);
    try {
      await approveOperatingExpense(approving.id);
      setApproving(null);
      handleRefresh("Đã duyệt phiếu chi vận hành thành công.");
    } catch (err) {
      if (err instanceof ApiError) {
        setDialogError({ code: err.code, message: err.message });
      } else {
        setDialogError({
          code: "APP-000",
          message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        });
      }
    } finally {
      setDialogLoading(false);
    }
  }

  async function confirmReject(reason: string) {
    if (!rejecting) return;
    setDialogLoading(true);
    setDialogError(null);
    try {
      await rejectOperatingExpense(rejecting.id, reason);
      setRejecting(null);
      handleRefresh("Đã từ chối phiếu chi vận hành.");
    } catch (err) {
      if (err instanceof ApiError) {
        setDialogError({ code: err.code, message: err.message });
      } else {
        setDialogError({
          code: "APP-000",
          message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        });
      }
    } finally {
      setDialogLoading(false);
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (params.page === 1) {
                setParams((prev) => ({ ...prev, page: 1 }));
                void refetch();
              } else {
                setParams((prev) => ({ ...prev, page: 1 }));
              }
            }}
            className="ncg-card flex flex-wrap items-end gap-3"
            style={{
              padding: "var(--space-lg)",
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-card)",
              backgroundColor: "var(--color-bg)",
            }}
          >
            {!isBranchLocked && branches.length > 0 && (
              <div className="flex min-w-[170px] flex-col" style={{ gap: "var(--space-sm)" }}>
                <label
                  htmlFor="chi-phi-branch-filter"
                  className="font-medium"
                  style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
                >
                  Chi nhánh
                </label>
                <select
                  id="chi-phi-branch-filter"
                  value={params.branch_id}
                  onChange={(e) =>
                    setParams((prev) => ({ ...prev, branch_id: e.target.value, page: 1 }))
                  }
                  className="ncg-touch-target rounded border px-3 py-2"
                  style={{
                    borderRadius: "var(--radius-control)",
                    borderColor: "var(--color-border)",
                    backgroundColor: "var(--color-bg)",
                    color: "var(--color-text)",
                    fontSize: "16px",
                  }}
                >
                  <option value="">Toàn hệ thống</option>
                  {branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex min-w-[160px] flex-col" style={{ gap: "var(--space-sm)" }}>
              <label
                htmlFor="chi-phi-status-filter"
                className="font-medium"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                Trạng thái
              </label>
              <select
                id="chi-phi-status-filter"
                value={params.status}
                onChange={(e) =>
                  setParams((prev) => ({
                    ...prev,
                    status: e.target.value as OperatingExpenseStatus | "",
                    page: 1,
                  }))
                }
                className="ncg-touch-target rounded border px-3 py-2"
                style={{
                  borderRadius: "var(--radius-control)",
                  borderColor: "var(--color-border)",
                  backgroundColor: "var(--color-bg)",
                  color: "var(--color-text)",
                  fontSize: "16px",
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {EXPENSE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-[180px] flex-col" style={{ gap: "var(--space-sm)" }}>
              <label
                htmlFor="chi-phi-category-filter"
                className="font-medium"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                Danh mục
              </label>
              <select
                id="chi-phi-category-filter"
                value={params.category}
                onChange={(e) =>
                  setParams((prev) => ({
                    ...prev,
                    category: e.target.value as OperatingExpenseCategory | "",
                    page: 1,
                  }))
                }
                className="ncg-touch-target rounded border px-3 py-2"
                style={{
                  borderRadius: "var(--radius-control)",
                  borderColor: "var(--color-border)",
                  backgroundColor: "var(--color-bg)",
                  color: "var(--color-text)",
                  fontSize: "16px",
                }}
              >
                <option value="">Tất cả danh mục</option>
                {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[150px]">
              <Input
                id="chi-phi-from-date"
                label="Từ ngày"
                type="date"
                value={params.from}
                onChange={(e) =>
                  setParams((prev) => ({ ...prev, from: e.target.value, page: 1 }))
                }
              />
            </div>

            <div className="min-w-[150px]">
              <Input
                id="chi-phi-to-date"
                label="Đến ngày"
                type="date"
                value={params.to}
                onChange={(e) => setParams((prev) => ({ ...prev, to: e.target.value, page: 1 }))}
              />
            </div>

            <Button type="submit" variant="primary" disabled={loading}>
              Xem
            </Button>
          </form>

          {canCreate && showForm && (
            <OperatingExpenseFormCard
              branches={branches}
              isBranchLocked={isBranchLocked}
              lockedBranchId={lockedBranchId}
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
          onConfirm={() => confirmApprove()}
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
          onConfirm={(reason) => confirmReject(reason)}
        />
      )}
    </div>
  );
}
