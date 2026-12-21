"use client";

import { useState } from "react";

import { ExpenseTabs } from "@/components/features/expenses/ExpenseTabs";
import { MarketingExpenseFormCard } from "@/components/features/marketing-expenses/MarketingExpenseFormCard";
import { MarketingExpenseTable } from "@/components/features/marketing-expenses/MarketingExpenseTable";
import {
  MARKETING_CATEGORY_OPTIONS,
  formatVnd,
} from "@/components/features/marketing-expenses/marketing-expense-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useMarketingExpenses } from "@/hooks/use-marketing-expenses";
import type { MarketingExpenseCategory } from "@/api/marketing-expenses";

/**
 * SCR-14: Chi phí Marketing theo chi nhánh (`/chi-phi-marketing`, UC-30 v1.1).
 */
export default function MarketingExpensesPage() {
  const {
    me,
    branches,
    canView,
    canCreate,
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    reloadInit,
  } = useMarketingExpenses();

  const [showForm, setShowForm] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  function handleCreated() {
    setShowForm(false);
    setSuccessNotice("Đã ghi nhận chi phí marketing và phân bổ chi nhánh thành công.");
    void refetch();
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Chi phí Marketing theo chi nhánh
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Tổng chi phí marketing trong kỳ: {formatVnd(summary.total_amount_vnd)}
          </p>
        </div>
        {me && canCreate && (
          <Button
            type="button"
            variant="primary"
            onClick={() => setShowForm((prev) => !prev)}
          >
            {showForm ? "Ẩn biểu mẫu" : "+ Ghi nhận chi phí"}
          </Button>
        )}
      </div>

      {me && <ExpenseTabs roles={me.roles.map((r) => r.role_code)} />}

      {initError && (
        <Alert
          variant="error"
          code={initError.code ?? null}
          message={initError.message}
          onRetry={() => void reloadInit()}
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
          {successNotice && <Alert variant="success" message={successNotice} />}

          {showForm && canCreate && (
            <MarketingExpenseFormCard
              branches={branches}
              onCreated={handleCreated}
              onCancel={() => setShowForm(false)}
            />
          )}

          <div
            className="flex flex-wrap items-end gap-4"
            style={{
              padding: "var(--space-lg)",
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-card)",
              backgroundColor: "var(--color-bg)",
            }}
          >
            <Input
              id="mkt-filter-from"
              label="Từ ngày"
              type="date"
              value={params.from}
              onChange={(e) => setParams({ from: e.target.value, page: 1 })}
            />
            <Input
              id="mkt-filter-to"
              label="Đến ngày"
              type="date"
              value={params.to}
              onChange={(e) => setParams({ to: e.target.value, page: 1 })}
            />
            <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <label
                htmlFor="mkt-filter-branch"
                className="font-medium"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                Chi nhánh
              </label>
              <select
                id="mkt-filter-branch"
                value={params.branch_id}
                onChange={(e) => setParams({ branch_id: e.target.value, page: 1 })}
                className="ncg-touch-target rounded border px-3 py-2"
                style={{
                  borderRadius: "var(--radius-control)",
                  borderColor: "var(--color-border)",
                  backgroundColor: "var(--color-bg)",
                  color: "var(--color-text)",
                  fontSize: "16px",
                }}
              >
                <option value="">Tất cả chi nhánh</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={String(branch.id)}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <label
                htmlFor="mkt-filter-category"
                className="font-medium"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                Hạng mục
              </label>
              <select
                id="mkt-filter-category"
                value={params.category}
                onChange={(e) =>
                  setParams({
                    category: e.target.value as MarketingExpenseCategory | "",
                    page: 1,
                  })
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
                <option value="">Tất cả hạng mục</option>
                {MARKETING_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <MarketingExpenseTable
            items={items}
            meta={meta}
            summary={summary}
            loading={loading}
            error={error}
            canCreate={canCreate}
            onRetry={() => void refetch()}
            onPageChange={(nextPage) => setParams({ page: nextPage })}
            onCreateClick={() => setShowForm(true)}
          />
        </>
      )}
    </div>
  );
}
