"use client";

import type { FormEvent } from "react";

import type {
  OperatingExpenseCategory,
  OperatingExpenseStatus,
} from "@/api/operating-expenses";
import {
  EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_STATUS_OPTIONS,
} from "@/components/features/operating-expenses/operating-expense-utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { OperatingExpenseFilterParams } from "@/hooks/use-operating-expenses";

export interface OperatingExpenseFiltersProps {
  branches: Array<{ id: number | string; code?: string; name: string }>;
  isBranchLocked: boolean;
  params: OperatingExpenseFilterParams;
  loading: boolean;
  onFilterChange: (patch: Partial<OperatingExpenseFilterParams>) => void;
  onSubmit: () => void;
}

/** Thanh lọc danh sách chi phí vận hành theo chi nhánh, trạng thái, danh mục, ngày. */
export function OperatingExpenseFilters({
  branches,
  isBranchLocked,
  params,
  loading,
  onFilterChange,
  onSubmit,
}: OperatingExpenseFiltersProps) {
  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="ncg-card flex flex-wrap items-end gap-3"
      style={{
        padding: "var(--space-lg)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-bg)",
      }}
    >
      {!isBranchLocked && branches.length > 0 && (
        <div className="min-w-[170px] flex-1">
          <Select
            id="chi-phi-branch-filter"
            label="Chi nhánh"
            value={params.branch_id}
            onChange={(e) => onFilterChange({ branch_id: e.target.value, page: 1 })}
          >
            <option value="">Toàn hệ thống</option>
            {branches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="min-w-[160px] flex-1">
        <Select
          id="chi-phi-status-filter"
          label="Trạng thái"
          value={params.status}
          onChange={(e) =>
            onFilterChange({
              status: e.target.value as OperatingExpenseStatus | "",
              page: 1,
            })
          }
        >
          <option value="">Tất cả trạng thái</option>
          {EXPENSE_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[180px] flex-1">
        <Select
          id="chi-phi-category-filter"
          label="Danh mục"
          value={params.category}
          onChange={(e) =>
            onFilterChange({
              category: e.target.value as OperatingExpenseCategory | "",
              page: 1,
            })
          }
        >
          <option value="">Tất cả danh mục</option>
          {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[150px]">
        <Input
          id="chi-phi-from-date"
          label="Từ ngày"
          type="date"
          value={params.from}
          onChange={(e) => onFilterChange({ from: e.target.value, page: 1 })}
        />
      </div>

      <div className="min-w-[150px]">
        <Input
          id="chi-phi-to-date"
          label="Đến ngày"
          type="date"
          value={params.to}
          onChange={(e) => onFilterChange({ to: e.target.value, page: 1 })}
        />
      </div>

      <Button type="submit" variant="primary" disabled={loading}>
        Xem
      </Button>
    </form>
  );
}

export default OperatingExpenseFilters;
