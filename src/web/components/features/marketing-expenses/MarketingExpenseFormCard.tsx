"use client";

import { useMemo, useState, type FormEvent } from "react";

import type {
  BranchOption,
  CreateMarketingExpensePayload,
  MarketingExpenseCategory,
  MarketingFundingSource,
  PaymentChannel,
} from "@/api/marketing-expenses";
import { MarketingAllocationInputs } from "@/components/features/marketing-expenses/MarketingAllocationInputs";
import {
  MARKETING_CATEGORY_OPTIONS,
  MARKETING_FUNDING_OPTIONS,
  PAYMENT_CHANNEL_OPTIONS,
  formatVnd,
  sumAllocationInputs,
  todayYmdVn,
} from "@/components/features/marketing-expenses/marketing-expense-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { mapApiError } from "@/lib/api-error";

const ERROR_TEXT = {
  VAL_001: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
  VAL_003: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
  VAL_004: "Ngày đã chọn không hợp lệ, vui lòng chọn lại mốc thời gian phù hợp.",
  BIZ_016: "Tổng số tiền phân bổ cho các chi nhánh phải bằng tổng khoản chi marketing.",
} as const;

export interface MarketingExpenseFormCardProps {
  branches: BranchOption[];
  onSubmit: (payload: CreateMarketingExpensePayload) => Promise<unknown>;
  onCreated: () => void;
  onCancel: () => void;
}

function parsePositiveInt(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function MarketingExpenseFormCard({
  branches,
  onSubmit,
  onCreated,
  onCancel,
}: MarketingExpenseFormCardProps) {
  const [category, setCategory] = useState<MarketingExpenseCategory | "">("");
  const [expenseDate, setExpenseDate] = useState(todayYmdVn());
  const [totalInput, setTotalInput] = useState("");
  const [fundingSource, setFundingSource] = useState<MarketingFundingSource>("BRANCH_FUND");
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>("CASH");
  const [allocInputs, setAllocInputs] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<{ code?: string | null; message: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);

  const maxDate = todayYmdVn();
  const totalNumber = parsePositiveInt(totalInput) ?? 0;
  const allocatedSum = useMemo(() => sumAllocationInputs(allocInputs), [allocInputs]);
  const diff = totalNumber - allocatedSum;
  const isSingleBranch = branches.length === 1;

  function updateAllocation(branchId: string, value: string) {
    if (isSingleBranch && branchId !== String(branches[0].id)) return;
    setAllocInputs((prev) => ({ ...prev, [branchId]: value }));
  }

  function handleTotalChange(value: string) {
    setTotalInput(value);
    if (isSingleBranch) {
      const branchKey = String(branches[0].id);
      setAllocInputs((prev) => ({ ...prev, [branchKey]: value }));
    }
  }

  function validateClient(): { fieldErrors: Record<string, string>; code: string } | null {
    const next: Record<string, string> = {};
    if (!category) next.category = ERROR_TEXT.VAL_001;
    if (!expenseDate) {
      next.expense_date = ERROR_TEXT.VAL_001;
    } else if (expenseDate > maxDate) {
      next.expense_date = ERROR_TEXT.VAL_004;
    }
    const totalTrimmed = totalInput.trim();
    const total = parsePositiveInt(totalInput);
    if (totalTrimmed === "") {
      next.total_amount_vnd = ERROR_TEXT.VAL_001;
    } else if (!total) {
      next.total_amount_vnd = ERROR_TEXT.VAL_003;
    }

    const allocations: Array<{ branch_id: number; allocated_amount_vnd: number }> = [];
    for (const branch of branches) {
      const raw = allocInputs[String(branch.id)] ?? "";
      if (!raw.trim()) continue;
      const num = Number(raw.trim());
      if (!Number.isInteger(num) || num < 0) {
        next[`alloc_${branch.id}`] = ERROR_TEXT.VAL_003;
      } else if (num > 0) {
        allocations.push({ branch_id: Number(branch.id), allocated_amount_vnd: num });
      }
    }
    if (Object.keys(next).length === 0) {
      if (allocations.length === 0 || (total != null && allocatedSum !== total)) {
        next.allocations = ERROR_TEXT.BIZ_016;
      }
    }

    if (Object.keys(next).length === 0) return null;
    const code =
      next.expense_date === ERROR_TEXT.VAL_004
        ? "VAL-004"
        : Object.values(next).includes(ERROR_TEXT.VAL_003)
          ? "VAL-003"
          : next.allocations
            ? "BIZ-016"
            : "VAL-001";
    return { fieldErrors: next, code };
  }

  function buildClientErrorMessage(code: string): string {
    if (code === "BIZ-016") {
      if (diff > 0) return `${ERROR_TEXT.BIZ_016} Còn thiếu: ${formatVnd(diff)}.`;
      if (diff < 0) return `${ERROR_TEXT.BIZ_016} Phân bổ thừa: ${formatVnd(Math.abs(diff))}.`;
      return ERROR_TEXT.BIZ_016;
    }
    if (code === "VAL-004") return ERROR_TEXT.VAL_004;
    if (code === "VAL-003") return ERROR_TEXT.VAL_003;
    return ERROR_TEXT.VAL_001;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const clientError = validateClient();
    if (clientError) {
      setFieldErrors(clientError.fieldErrors);
      setSubmitError({
        code: clientError.code,
        message: buildClientErrorMessage(clientError.code),
      });
      return;
    }

    const allocations = branches
      .map((branch) => ({
        branch_id: Number(branch.id),
        allocated_amount_vnd: Number((allocInputs[String(branch.id)] ?? "").trim()),
      }))
      .filter((item) => Number.isInteger(item.allocated_amount_vnd) && item.allocated_amount_vnd > 0);

    setSubmitting(true);
    setFieldErrors({});
    setSubmitError(null);
    try {
      await onSubmit({
        category: category as MarketingExpenseCategory,
        expense_date: expenseDate,
        total_amount_vnd: totalNumber,
        funding_source: fundingSource,
        payment_channel: paymentChannel,
        note: note.trim() || null,
        allocations,
      });
      onCreated();
    } catch (err) {
      const mapped = mapApiError(err);
      setSubmitError(mapped.general);
      setFieldErrors(mapped.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="ncg-card flex flex-col"
      style={{
        padding: "var(--space-xl)",
        gap: "var(--space-lg)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-bg)",
      }}
      data-testid="marketing-expense-form"
    >
      <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>
        Ghi nhận chi phí Marketing
      </h2>

      {submitError && (
        <Alert variant="error" code={submitError.code ?? null} message={submitError.message} />
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Select
          id="mkt-category"
          label="Hạng mục"
          requiredMark
          value={category}
          disabled={submitting}
          error={fieldErrors.category ?? null}
          onChange={(e) => setCategory(e.target.value as MarketingExpenseCategory | "")}
        >
          <option value="">-- Chọn hạng mục --</option>
          {MARKETING_CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>

        <Input
          id="mkt-date"
          label="Ngày chi"
          requiredMark
          type="date"
          max={maxDate}
          value={expenseDate}
          disabled={submitting}
          error={fieldErrors.expense_date ?? null}
          onChange={(e) => setExpenseDate(e.target.value)}
        />

        <Input
          id="mkt-total"
          label="Tổng khoản chi (VND)"
          requiredMark
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          placeholder="Ví dụ: 300000"
          value={totalInput}
          disabled={submitting}
          error={fieldErrors.total_amount_vnd ?? null}
          onChange={(e) => handleTotalChange(e.target.value)}
        />

        <Select
          id="mkt-funding"
          label="Nguồn tiền"
          requiredMark
          value={fundingSource}
          disabled={submitting}
          onChange={(e) => setFundingSource(e.target.value as MarketingFundingSource)}
        >
          {MARKETING_FUNDING_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>

        <Select
          id="mkt-channel"
          label="Kênh thanh toán"
          value={paymentChannel}
          disabled={submitting}
          onChange={(e) => setPaymentChannel(e.target.value as PaymentChannel)}
        >
          {PAYMENT_CHANNEL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>

      <MarketingAllocationInputs
        branches={branches}
        allocInputs={allocInputs}
        fieldErrors={fieldErrors}
        submitting={submitting}
        totalNumber={totalNumber}
        diff={diff}
        readOnlySingleBranch={isSingleBranch}
        onAllocationChange={updateAllocation}
      />

      <Input
        id="mkt-note"
        label="Ghi chú"
        type="text"
        maxLength={500}
        placeholder="Tùy chọn (tối đa 500 ký tự)"
        value={note}
        disabled={submitting}
        error={fieldErrors.note ?? null}
        onChange={(e) => setNote(e.target.value)}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? "Đang lưu..." : "Lưu chi phí marketing"}
        </Button>
        <Button type="button" variant="secondary" disabled={submitting} onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

export default MarketingExpenseFormCard;
