"use client";

import { useMemo, useState } from "react";

import { ApiError } from "@/api/client";
import {
  createMarketingExpense,
  type BranchOption,
  type MarketingExpenseCategory,
  type MarketingFundingSource,
  type PaymentChannel,
} from "@/api/marketing-expenses";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  MARKETING_CATEGORY_OPTIONS,
  MARKETING_FUNDING_OPTIONS,
  PAYMENT_CHANNEL_OPTIONS,
  formatVnd,
  sumAllocationInputs,
  todayYmdVn,
} from "./marketing-expense-utils";

const ERROR_TEXT = {
  VAL_001: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
  VAL_003: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
  VAL_004: "Ngày đã chọn không hợp lệ, vui lòng chọn lại mốc thời gian phù hợp.",
  BIZ_016: "Tổng số tiền phân bổ cho các chi nhánh phải bằng tổng khoản chi marketing.",
  BIZ_015:
    "Số dư quỹ chi nhánh không đủ cho khoản chi này hoặc phiếu chi đã được xử lý. Vui lòng chọn nguồn tiền khác hoặc kiểm tra lại phiếu.",
  APP_002:
    "Không tìm thấy dữ liệu yêu cầu, vui lòng tải lại trang hoặc kiểm tra lại đường dẫn.",
} as const;

export interface MarketingExpenseFormCardProps {
  branches: BranchOption[];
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

  function updateAllocation(branchId: string, value: string) {
    setAllocInputs((prev) => ({ ...prev, [branchId]: value }));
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clientError = validateClient();
    if (clientError) {
      setFieldErrors(clientError.fieldErrors);
      const msg =
        clientError.code === "BIZ-016"
          ? diff > 0
            ? `${ERROR_TEXT.BIZ_016} Còn thiếu: ${formatVnd(diff)}.`
            : diff < 0
              ? `${ERROR_TEXT.BIZ_016} Phân bổ thừa: ${formatVnd(Math.abs(diff))}.`
              : ERROR_TEXT.BIZ_016
          : clientError.code === "VAL-004"
            ? ERROR_TEXT.VAL_004
            : clientError.code === "VAL-003"
              ? ERROR_TEXT.VAL_003
              : ERROR_TEXT.VAL_001;
      setSubmitError({ code: clientError.code, message: msg });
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
      await createMarketingExpense({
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
      if (err instanceof ApiError) {
        setSubmitError({ code: err.code, message: err.message });
        const mapped: Record<string, string> = {};
        for (const detail of err.details ?? []) {
          if (detail.field) mapped[detail.field] = err.message;
        }
        setFieldErrors(mapped);
      } else {
        setSubmitError({ code: "APP-000", message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút." });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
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
        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <label
            htmlFor="mkt-category"
            className="font-medium"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Hạng mục <span style={{ color: "var(--color-error)" }}>*</span>
          </label>
          <select
            id="mkt-category"
            value={category}
            disabled={submitting}
            onChange={(e) => setCategory(e.target.value as MarketingExpenseCategory | "")}
            className="ncg-touch-target rounded border px-3 py-2"
            style={{
              borderRadius: "var(--radius-control)",
              borderColor: fieldErrors.category ? "var(--color-error)" : "var(--color-border)",
              backgroundColor: "var(--color-bg)",
              color: "var(--color-text)",
              fontSize: "16px",
            }}
          >
            <option value="">-- Chọn hạng mục --</option>
            {MARKETING_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {fieldErrors.category && (
            <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
              {fieldErrors.category}
            </p>
          )}
        </div>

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
          step={1000}
          inputMode="numeric"
          placeholder="Ví dụ: 300000"
          value={totalInput}
          disabled={submitting}
          error={fieldErrors.total_amount_vnd ?? null}
          onChange={(e) => setTotalInput(e.target.value)}
        />

        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <label
            htmlFor="mkt-funding"
            className="font-medium"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Nguồn tiền <span style={{ color: "var(--color-error)" }}>*</span>
          </label>
          <select
            id="mkt-funding"
            value={fundingSource}
            disabled={submitting}
            onChange={(e) => setFundingSource(e.target.value as MarketingFundingSource)}
            className="ncg-touch-target rounded border px-3 py-2"
            style={{
              borderRadius: "var(--radius-control)",
              borderColor: "var(--color-border)",
              backgroundColor: "var(--color-bg)",
              color: "var(--color-text)",
              fontSize: "16px",
            }}
          >
            {MARKETING_FUNDING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <label
            htmlFor="mkt-channel"
            className="font-medium"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Kênh thanh toán
          </label>
          <select
            id="mkt-channel"
            value={paymentChannel}
            disabled={submitting}
            onChange={(e) => setPaymentChannel(e.target.value as PaymentChannel)}
            className="ncg-touch-target rounded border px-3 py-2"
            style={{
              borderRadius: "var(--radius-control)",
              borderColor: "var(--color-border)",
              backgroundColor: "var(--color-bg)",
              color: "var(--color-text)",
              fontSize: "16px",
            }}
          >
            {PAYMENT_CHANNEL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset
        className="flex flex-col"
        style={{ gap: "var(--space-sm)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-control)", padding: "var(--space-lg)" }}
      >
        <legend className="font-medium px-1" style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}>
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
                step={1000}
                inputMode="numeric"
                placeholder="0"
                value={val}
                disabled={submitting}
                error={fieldErrors[`alloc_${key}`] ?? null}
                onChange={(e) => updateAllocation(key, e.target.value)}
              />
            );
          })}
        </div>

        <p
          data-testid="marketing-allocation-diff"
          style={{
            color: diff === 0 && totalNumber > 0 ? "var(--color-success)" : "var(--color-text-muted)",
            fontSize: "var(--text-caption)",
          }}
        >
          {diff === 0 && totalNumber > 0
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
