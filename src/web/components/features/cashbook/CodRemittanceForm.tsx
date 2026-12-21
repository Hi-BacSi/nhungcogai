"use client";

import { useState, type FormEvent } from "react";

import type { CreateCodRemittancePayload, PaymentChannel } from "@/api/cashbook";
import {
  PAYMENT_CHANNEL_LABEL,
  PAYMENT_CHANNEL_OPTIONS,
  formatSignedVnd,
  formatVnd,
} from "@/components/features/cashbook/cashbook-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { mapApiFieldError } from "@/lib/api-error";

export interface CodRemittanceFormProps {
  pendingByChannel: { CASH: number; BANK_TRANSFER: number; total_vnd: number };
  branches: Array<{ id: number | string; name: string }>;
  isBranchLocked: boolean;
  lockedBranchId: string;
  selectedBranchId: string;
  onSubmit: (payload: CreateCodRemittancePayload) => Promise<void>;
}

interface SubmitErrorState {
  code?: string | null;
  message: string;
  field?: string;
}

/**
 * Form ghi nhận phiếu nộp tiền thu hộ (Shipper/Admin).
 * Khi số tiền nộp lệch tổng đơn đã thu -> hiển thị chênh lệch và bắt buộc nhập ghi chú giải trình (`E4`).
 */
export function CodRemittanceForm({
  pendingByChannel,
  branches,
  isBranchLocked,
  lockedBranchId,
  selectedBranchId,
  onSubmit,
}: CodRemittanceFormProps) {
  const [channel, setChannel] = useState<PaymentChannel>("CASH");
  const [localBranchId, setLocalBranchId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<SubmitErrorState | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const expectedForChannel = pendingByChannel[channel] ?? 0;
  const parsedAmount = amountInput.trim() === "" ? null : Number(amountInput);
  const variance =
    parsedAmount != null && Number.isFinite(parsedAmount)
      ? parsedAmount - expectedForChannel
      : null;
  const needsNote = variance != null && variance !== 0;
  const trimmedNote = note.trim();

  function validateClient(): SubmitErrorState | null {
    if (parsedAmount == null) {
      return {
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        field: "remitted_amount_vnd",
      };
    }
    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      return {
        code: "VAL-003",
        message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
        field: "remitted_amount_vnd",
      };
    }
    if (needsNote && trimmedNote.length === 0) {
      return {
        code: "BIZ-010",
        message: "Vui lòng nhập lý do để lưu vào nhật ký đối chiếu.",
        field: "note",
      };
    }
    if (trimmedNote.length > 500) {
      return {
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        field: "note",
      };
    }
    const effectiveBranchId = isBranchLocked
      ? lockedBranchId
      : selectedBranchId || localBranchId;
    if (!effectiveBranchId) {
      return {
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        field: "branch_id",
      };
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSuccessMsg(null);

    const validation = validateClient();
    if (validation) {
      setSubmitError(validation);
      return;
    }

    const effectiveBranchId = isBranchLocked
      ? lockedBranchId
      : selectedBranchId || localBranchId;

    setSubmitting(true);
    try {
      await onSubmit({
        branch_id: Number(effectiveBranchId),
        payment_channel: channel,
        remitted_amount_vnd: parsedAmount as number,
        note: trimmedNote || null,
      });
      setAmountInput("");
      setNote("");
      setSuccessMsg("Đã ghi nhận phiếu nộp tiền thu hộ thành công.");
    } catch (err) {
      const mapped = mapApiFieldError(err);
      setSubmitError({
        code: mapped.general.code,
        message: mapped.general.message,
        field: mapped.field,
      });
    } finally {
      setSubmitting(false);
    }
  }

  const prefixError = (err: SubmitErrorState) =>
    `${err.code ? `[${err.code}] ` : ""}${err.message}`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="ncg-card flex flex-col"
      style={{
        padding: "var(--space-xl)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-bg)",
        gap: "var(--space-lg)",
      }}
    >
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
        Tổng tiền thu hộ chờ nộp — Tiền mặt:{" "}
        <strong>{formatVnd(pendingByChannel.CASH)}</strong> · Chuyển khoản:{" "}
        <strong>{formatVnd(pendingByChannel.BANK_TRANSFER)}</strong>
      </p>

      {!isBranchLocked && !selectedBranchId && (
        <Select
          id="cod-remittance-branch"
          label="Chi nhánh nhận nộp"
          requiredMark
          value={localBranchId}
          error={
            submitError?.field === "branch_id" ? prefixError(submitError) : null
          }
          onChange={(e) => {
            setLocalBranchId(e.target.value);
            setSubmitError(null);
          }}
        >
          <option value="">Chọn chi nhánh nhận nộp</option>
          {branches.map((b) => (
            <option key={b.id} value={String(b.id)}>
              {b.name}
            </option>
          ))}
        </Select>
      )}

      <fieldset className="flex flex-wrap items-center gap-4 border-0 p-0">
        <legend
          className="font-medium"
          style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
        >
          Hình thức nộp *
        </legend>
        {PAYMENT_CHANNEL_OPTIONS.map((opt) => (
          <label
            key={opt.value}
            className="ncg-touch-target inline-flex cursor-pointer items-center gap-2 px-2"
            style={{ fontSize: "var(--text-body)" }}
          >
            <input
              type="radio"
              name="cod-payment-channel"
              value={opt.value}
              checked={channel === opt.value}
              onChange={() => {
                setChannel(opt.value);
                setSubmitError(null);
              }}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </fieldset>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
          id="cod-remitted-amount"
          label="Số tiền nộp (VND)"
          requiredMark
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="Nhập số tiền nộp thực tế"
          value={amountInput}
          error={
            submitError?.field === "remitted_amount_vnd"
              ? prefixError(submitError)
              : null
          }
          onChange={(e) => {
            setAmountInput(e.target.value);
            setSubmitError(null);
          }}
        />

        <div
          className="flex flex-col justify-center rounded p-3"
          style={{
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-control)",
            backgroundColor: "#faf7f2",
            gap: "var(--space-sm)",
          }}
        >
          <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Tổng đơn đã thu chờ nộp ({PAYMENT_CHANNEL_LABEL[channel]}):{" "}
            <strong className="ncg-num">{formatVnd(expectedForChannel)}</strong>
          </span>
          <span style={{ fontSize: "var(--text-body)" }}>
            Chênh lệch (Thực nộp − Tổng đã thu):{" "}
            {variance === null ? (
              <span style={{ color: "var(--color-text-muted)" }}>Chưa nhập số tiền</span>
            ) : (
              <strong
                className="ncg-num"
                style={{
                  color: variance === 0 ? "var(--color-success)" : "var(--color-error)",
                }}
              >
                {variance === 0 ? "Khớp 0 đ" : formatSignedVnd(variance)}
              </strong>
            )}
          </span>
        </div>
      </div>

      <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
        <label
          htmlFor="cod-remittance-note"
          className="font-medium"
          style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
        >
          Ghi chú giải trình{" "}
          {needsNote ? (
            <span style={{ color: "var(--color-error)" }}>* (bắt buộc khi lệch tiền)</span>
          ) : (
            <span style={{ color: "var(--color-text-muted)" }}>(tùy chọn khi khớp đủ)</span>
          )}
        </label>
        <textarea
          id="cod-remittance-note"
          rows={2}
          placeholder="Nhập lý do chênh lệch nếu số tiền nộp khác tổng đơn đã thu..."
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setSubmitError(null);
          }}
          aria-invalid={submitError?.field === "note"}
          className="ncg-touch-target w-full rounded outline-none"
          style={{
            borderRadius: "var(--radius-control)",
            border: `1px solid ${
              submitError?.field === "note" ? "var(--color-error)" : "var(--color-border)"
            }`,
            backgroundColor: "var(--color-bg)",
            color: "var(--color-text)",
            padding: "var(--space-md) var(--space-lg)",
            fontSize: "16px",
          }}
        />
        <div className="flex justify-between text-xs text-neutral-500">
          <span>Ghi chú giải trình được lưu vào nhật ký đối chiếu thu hộ.</span>
          <span>{trimmedNote.length}/500 ký tự</span>
        </div>
        {submitError?.field === "note" && (
          <p role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
            {prefixError(submitError)}
          </p>
        )}
      </div>

      {submitError &&
        !["remitted_amount_vnd", "note", "branch_id"].includes(submitError.field ?? "") && (
          <Alert
            variant="error"
            code={submitError.code ?? null}
            message={submitError.message}
          />
        )}

      {successMsg && <Alert variant="success" message={successMsg} />}

      <div>
        <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
          Ghi nhận nộp tiền thu hộ
        </Button>
      </div>
    </form>
  );
}

export default CodRemittanceForm;
