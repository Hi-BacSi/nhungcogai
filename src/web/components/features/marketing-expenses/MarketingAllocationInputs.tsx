"use client";

import type { BranchOption } from "@/api/marketing-expenses";
import { formatVnd } from "@/components/features/marketing-expenses/marketing-expense-utils";
import { Input } from "@/components/ui/Input";

export interface MarketingAllocationInputsProps {
  branches: BranchOption[];
  allocInputs: Record<string, string>;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  totalNumber: number;
  diff: number;
  readOnlySingleBranch?: boolean;
  onAllocationChange: (branchId: string, value: string) => void;
}

/** Khối phân bổ chi phí marketing theo từng chi nhánh (`SCR-14` · `UC-30`). */
export function MarketingAllocationInputs({
  branches,
  allocInputs,
  fieldErrors,
  submitting,
  totalNumber,
  diff,
  readOnlySingleBranch = false,
  onAllocationChange,
}: MarketingAllocationInputsProps) {
  const isMatched = diff === 0 && totalNumber > 0;

  return (
    <fieldset
      className="flex flex-col"
      style={{
        gap: "var(--space-sm)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-control)",
        padding: "var(--space-lg)",
      }}
    >
      <legend
        className="font-medium px-1"
        style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
      >
        Phân bổ theo chi nhánh <span style={{ color: "var(--color-error)" }}>*</span>
      </legend>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {branches.map((branch) => {
          const key = String(branch.id);
          const val = allocInputs[key] ?? "";
          return (
            <Input
              key={key}
              id={`mkt-alloc-${key}`}
              label={`Phân bổ ${branch.name} (VND)`}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              placeholder="0"
              value={val}
              disabled={submitting || readOnlySingleBranch}
              error={fieldErrors[`alloc_${key}`] ?? null}
              onChange={(e) => onAllocationChange(key, e.target.value)}
            />
          );
        })}
      </div>

      <p
        data-testid="marketing-allocation-diff"
        style={{
          color: isMatched ? "var(--color-success)" : "var(--color-text-muted)",
          fontSize: "var(--text-caption)",
        }}
      >
        {isMatched
          ? "Đã phân bổ đủ tổng khoản chi."
          : diff > 0
            ? `Chênh lệch còn thiếu: ${formatVnd(diff)}`
            : `Chênh lệch phân bổ thừa: ${formatVnd(Math.abs(diff))}`}
      </p>
      {fieldErrors.allocations && (
        <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
          {fieldErrors.allocations}
        </p>
      )}
    </fieldset>
  );
}

export default MarketingAllocationInputs;
