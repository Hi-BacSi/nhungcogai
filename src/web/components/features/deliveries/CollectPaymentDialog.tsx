"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import type { CollectPaymentPayload, PaymentMethod } from "@/api/deliveries";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MoneyText } from "@/components/ui/MoneyText";

export interface CollectPaymentDialogProps {
  open: boolean;
  orderCode: string;
  customerName: string;
  totalPayableVnd: number;
  loading?: boolean;
  error?: { code?: string | null; message: string } | null;
  onCancel: () => void;
  onConfirm: (payload: CollectPaymentPayload) => Promise<void> | void;
}

const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: "CASH", label: "Tiền mặt" },
  { value: "BANK_TRANSFER", label: "Chuyển khoản" },
];

/**
 * Hộp thoại dùng chung cho `SCR-07` (thu tại quầy) & `SCR-08` (giao hàng) —
 * UC-16: chọn hình thức thanh toán (bắt buộc — E2), nhập số thực thu >= 0 (E1/E4/E5),
 * ghi chú tùy chọn và hiển thị lỗi theo đúng mã trong `docs/bang-ma-loi.md`.
 */
export function CollectPaymentDialog({
  open,
  orderCode,
  customerName,
  totalPayableVnd,
  loading = false,
  error = null,
  onCancel,
  onConfirm,
}: CollectPaymentDialogProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("");
  const [amountInput, setAmountInput] = useState<string>(String(totalPayableVnd));
  const [note, setNote] = useState<string>("");
  const [methodError, setMethodError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);

  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setPaymentMethod("");
      setAmountInput(String(totalPayableVnd));
      setNote("");
      setMethodError(null);
      setAmountError(null);
    }
    prevOpenRef.current = open;
  }, [open, totalPayableVnd]);

  if (!open) return null;

  const parsedAmount = Number(amountInput.trim());
  const hasValidAmount =
    amountInput.trim().length > 0 &&
    Number.isFinite(parsedAmount) &&
    Number.isInteger(parsedAmount) &&
    parsedAmount >= 0;
  const isDifferentAmount = hasValidAmount && parsedAmount !== totalPayableVnd;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let hasError = false;

    if (!paymentMethod) {
      setMethodError("Vui lòng chọn hình thức thanh toán (Tiền mặt hoặc Chuyển khoản).");
      hasError = true;
    } else {
      setMethodError(null);
    }

    const trimmedAmount = amountInput.trim();
    if (trimmedAmount.length === 0) {
      setAmountError("Vui lòng nhập số tiền thực thu (số nguyên từ 0 VND trở lên).");
      hasError = true;
    } else if (
      !Number.isFinite(parsedAmount) ||
      !Number.isInteger(parsedAmount) ||
      parsedAmount < 0
    ) {
      setAmountError("Số tiền thực thu phải là số nguyên từ 0 VND trở lên.");
      hasError = true;
    } else {
      setAmountError(null);
    }

    if (hasError || !paymentMethod || !hasValidAmount) return;

    const trimmedNote = note.trim();
    await onConfirm({
      payment_method: paymentMethod,
      amount_paid_vnd: parsedAmount,
      note: trimmedNote.length > 0 ? trimmedNote : null,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="collect-payment-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgb(42 32 40 / 0.45)" }}
    >
      <div
        className="w-full max-w-md overflow-y-auto"
        style={{
          backgroundColor: "var(--color-bg)",
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-card)",
          boxShadow: "var(--shadow-modal)",
          padding: "var(--space-xl)",
          maxHeight: "90vh",
        }}
      >
        <h2
          id="collect-payment-dialog-title"
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
        >
          Xác nhận thu tiền — #{orderCode}
        </h2>

        <div
          className="flex flex-col"
          style={{ gap: "4px", marginTop: "var(--space-md)" }}
        >
          <p style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}>
            <span style={{ color: "var(--color-text-muted)" }}>Khách: </span>
            <span className="font-medium">{customerName || "Khách vãng lai"}</span>
          </p>
          <p className="font-semibold" style={{ color: "var(--color-primary)" }}>
            <span>Cần thu: </span>
            <MoneyText amountVnd={totalPayableVnd} />
          </p>
        </div>

        {totalPayableVnd === 0 && (
          <div style={{ marginTop: "var(--space-md)" }}>
            <Alert variant="info" message="Cần thu: 0 VND (Đã trả trước gói tháng)" />
          </div>
        )}

        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col"
          style={{ gap: "var(--space-lg)", marginTop: "var(--space-lg)" }}
        >
          <fieldset className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <legend className="font-medium">
              Hình thức thanh toán
              <span style={{ color: "var(--color-error)" }} aria-hidden="true">
                {" "}
                *
              </span>
            </legend>
            <div className="flex flex-wrap gap-3">
              {PAYMENT_METHOD_OPTIONS.map((option) => {
                const radioId = `collect-payment-method-${option.value.toLowerCase()}`;
                const checked = paymentMethod === option.value;
                return (
                  <label
                    key={option.value}
                    htmlFor={radioId}
                    className="ncg-touch-target flex cursor-pointer items-center gap-2 px-3"
                    style={{
                      borderRadius: "var(--radius-control)",
                      border: `1px solid ${checked ? "var(--color-primary)" : "var(--color-border)"}`,
                      backgroundColor: "var(--color-bg)",
                      color: "var(--color-text)",
                    }}
                  >
                    <input
                      id={radioId}
                      type="radio"
                      name="collect-payment-method"
                      value={option.value}
                      checked={checked}
                      disabled={loading}
                      onChange={() => {
                        setPaymentMethod(option.value);
                        setMethodError(null);
                      }}
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
            {methodError && (
              <p
                role="alert"
                style={{
                  color: "var(--color-error)",
                  fontSize: "var(--text-caption)",
                }}
              >
                {methodError}
              </p>
            )}
          </fieldset>

          <Input
            id="collect-payment-amount"
            label="Số tiền thực thu (VND)"
            requiredMark
            type="number"
            inputMode="numeric"
            step="1"
            value={amountInput}
            disabled={loading}
            error={amountError}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setAmountError(null);
            }}
          />

          {isDifferentAmount && (
            <Alert
              variant="info"
              message="Số tiền thực thu khác số dự kiến (ví dụ khách mua thêm hộp). Vui lòng ghi chú lý do để đối soát."
            />
          )}

          <Input
            id="collect-payment-note"
            label="Ghi chú"
            maxLength={500}
            placeholder="Ví dụ: Khách mua thêm 2 hộp lẻ"
            value={note}
            disabled={loading}
            onChange={(e) => setNote(e.target.value)}
          />

          {error && (
            <Alert variant="error" code={error.code ?? null} message={error.message} />
          )}

          <div className="flex flex-wrap justify-end" style={{ gap: "var(--space-md)" }}>
            <Button type="button" variant="secondary" disabled={loading} onClick={onCancel}>
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              loadingText="Đang xác nhận..."
            >
              Xác nhận thu tiền &amp; Hoàn tất
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CollectPaymentDialog;
