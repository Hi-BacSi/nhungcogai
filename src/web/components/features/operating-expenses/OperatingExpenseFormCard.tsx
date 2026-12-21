"use client";

import { useState } from "react";

import { ApiError } from "@/api/client";
import {
  createOperatingExpense,
  type OperatingExpenseCategory,
  type OperatingExpenseFundingSource,
  type PaymentChannel,
} from "@/api/operating-expenses";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  EXPENSE_CATEGORY_OPTIONS,
  FUNDING_SOURCE_OPTIONS,
  PAYMENT_CHANNEL_OPTIONS,
  todayYmdVn,
} from "./operating-expense-utils";

const ERROR_MESSAGES = {
  VAL_001: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
  VAL_003: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
  VAL_004: "Ngày đã chọn không hợp lệ, vui lòng chọn lại mốc thời gian phù hợp.",
} as const;

export interface OperatingExpenseFormCardProps {
  branches: Array<{ id: number | string; code: string; name: string }>;
  isBranchLocked: boolean;
  lockedBranchId: string;
  onCreated: () => void;
  onCancel: () => void;
}

export function OperatingExpenseFormCard({
  branches,
  isBranchLocked,
  lockedBranchId,
  onCreated,
  onCancel,
}: OperatingExpenseFormCardProps) {
  const [branchId, setBranchId] = useState(isBranchLocked ? lockedBranchId : "");
  const [category, setCategory] = useState<OperatingExpenseCategory | "">("");
  const [expenseDate, setExpenseDate] = useState(todayYmdVn());
  const [amountInput, setAmountInput] = useState("");
  const [fundingSource, setFundingSource] = useState<OperatingExpenseFundingSource>("BRANCH_FUND");
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>("CASH");
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<{ code?: string | null; message: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);

  const effectiveBranchId = isBranchLocked ? lockedBranchId : branchId;
  const maxDate = todayYmdVn();

  function resetForm() {
    if (!isBranchLocked) setBranchId("");
    setCategory("");
    setExpenseDate(todayYmdVn());
    setAmountInput("");
    setFundingSource("BRANCH_FUND");
    setPaymentChannel("CASH");
    setNote("");
    setFieldErrors({});
    setSubmitError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextFieldErrors: Record<string, string> = {};
    if (!effectiveBranchId) {
      nextFieldErrors.branch_id = ERROR_MESSAGES.VAL_001;
    }
    if (!category) {
      nextFieldErrors.category = ERROR_MESSAGES.VAL_001;
    }
    if (!expenseDate) {
      nextFieldErrors.expense_date = ERROR_MESSAGES.VAL_001;
    } else if (expenseDate > maxDate) {
      nextFieldErrors.expense_date = ERROR_MESSAGES.VAL_004;
    }
    const amount = Number(amountInput);
    if (amountInput.trim() === "") {
      nextFieldErrors.amount_vnd = ERROR_MESSAGES.VAL_001;
    } else if (!Number.isInteger(amount) || amount <= 0) {
      nextFieldErrors.amount_vnd = ERROR_MESSAGES.VAL_003;
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      const firstCode =
        nextFieldErrors.expense_date === ERROR_MESSAGES.VAL_004
          ? "VAL-004"
          : nextFieldErrors.amount_vnd === ERROR_MESSAGES.VAL_003
            ? "VAL-003"
            : "VAL-001";
      setFieldErrors(nextFieldErrors);
      setSubmitError({
        code: firstCode,
        message:
          firstCode === "VAL-004"
            ? ERROR_MESSAGES.VAL_004
            : firstCode === "VAL-003"
              ? ERROR_MESSAGES.VAL_003
              : ERROR_MESSAGES.VAL_001,
      });
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setSubmitError(null);
    try {
      await createOperatingExpense({
        branch_id: Number(effectiveBranchId),
        category: category as OperatingExpenseCategory,
        expense_date: expenseDate,
        amount_vnd: amount,
        funding_source: fundingSource,
        payment_channel: paymentChannel,
        note: note.trim() || null,
      });
      resetForm();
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
        setSubmitError({
          code: "APP-000",
          message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        });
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
    >
      <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>
        Lập phiếu chi vận hành
      </h2>

      {submitError && (
        <Alert
          variant="error"
          code={submitError.code ?? null}
          message={submitError.message}
        />
      )}

      {!isBranchLocked && (
        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <label
            htmlFor="expense-branch"
            className="font-medium"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Chi nhánh <span style={{ color: "var(--color-error)" }}>*</span>
          </label>
          <select
            id="expense-branch"
            value={branchId}
            disabled={submitting}
            onChange={(e) => setBranchId(e.target.value)}
            className="ncg-touch-target rounded border px-3 py-2"
            style={{
              borderRadius: "var(--radius-control)",
              borderColor: fieldErrors.branch_id ? "var(--color-error)" : "var(--color-border)",
              backgroundColor: "var(--color-bg)",
              color: "var(--color-text)",
              fontSize: "16px",
            }}
          >
            <option value="">-- Chọn chi nhánh --</option>
            {branches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.name}
              </option>
            ))}
          </select>
          {fieldErrors.branch_id && (
            <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
              {fieldErrors.branch_id}
            </p>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <label
            htmlFor="expense-category"
            className="font-medium"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Danh mục <span style={{ color: "var(--color-error)" }}>*</span>
          </label>
          <select
            id="expense-category"
            value={category}
            disabled={submitting}
            onChange={(e) => setCategory(e.target.value as OperatingExpenseCategory | "")}
            className="ncg-touch-target rounded border px-3 py-2"
            style={{
              borderRadius: "var(--radius-control)",
              borderColor: fieldErrors.category ? "var(--color-error)" : "var(--color-border)",
              backgroundColor: "var(--color-bg)",
              color: "var(--color-text)",
              fontSize: "16px",
            }}
          >
            <option value="">-- Chọn danh mục --</option>
            {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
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

        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <label
            htmlFor="expense-funding-source"
            className="font-medium"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Nguồn tiền <span style={{ color: "var(--color-error)" }}>*</span>
          </label>
          <select
            id="expense-funding-source"
            value={fundingSource}
            disabled={submitting}
            onChange={(e) => setFundingSource(e.target.value as OperatingExpenseFundingSource)}
            className="ncg-touch-target rounded border px-3 py-2"
            style={{
              borderRadius: "var(--radius-control)",
              borderColor: fieldErrors.funding_source ? "var(--color-error)" : "var(--color-border)",
              backgroundColor: "var(--color-bg)",
              color: "var(--color-text)",
              fontSize: "16px",
            }}
          >
            {FUNDING_SOURCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {fieldErrors.funding_source && (
            <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
              {fieldErrors.funding_source}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="expense-date"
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
          id="expense-amount"
          label="Số tiền (VND)"
          requiredMark
          type="number"
          min={1}
          step={1}
          value={amountInput}
          disabled={submitting}
          error={fieldErrors.amount_vnd ?? null}
          onChange={(e) => setAmountInput(e.target.value)}
        />
      </div>

      <fieldset className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
        <legend
          className="font-medium"
          style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
        >
          Kênh thanh toán
        </legend>
        <div className="flex flex-wrap gap-4">
          {PAYMENT_CHANNEL_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="ncg-touch-target inline-flex cursor-pointer items-center gap-2"
              style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
            >
              <input
                type="radio"
                name="expense-payment-channel"
                value={opt.value}
                checked={paymentChannel === opt.value}
                disabled={submitting}
                onChange={() => setPaymentChannel(opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Input
        id="expense-note"
        label="Ghi chú"
        type="text"
        maxLength={500}
        placeholder="Nhập ghi chú ngắn gọn (tùy chọn)"
        value={note}
        disabled={submitting}
        error={fieldErrors.note ?? null}
        onChange={(e) => setNote(e.target.value)}
      />

      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
          Lưu phiếu (Chờ duyệt)
        </Button>
        <Button type="button" variant="secondary" disabled={submitting} onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

export default OperatingExpenseFormCard;
