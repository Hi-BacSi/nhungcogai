"use client";

import { useEffect, useState, type FormEvent } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export interface FailDeliveryDialogProps {
  open: boolean;
  orderCode: string;
  loading?: boolean;
  error?: { code?: string | null; message: string } | null;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

/**
 * Hộp thoại xác nhận giao thất bại (`SCR-08`): bắt buộc nhập lý do để lưu
 * `order_status_histories`; báo rõ không tự hoàn kho (`BIZ-010` khi thiếu lý do).
 */
export function FailDeliveryDialog({
  open,
  orderCode,
  loading = false,
  error = null,
  onCancel,
  onConfirm,
}: FailDeliveryDialogProps) {
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setReasonError(null);
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      setReasonError("Vui lòng nhập lý do để lưu vào nhật ký đối chiếu.");
      return;
    }
    setReasonError(null);
    await onConfirm(trimmed);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fail-delivery-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgb(42 32 40 / 0.45)" }}
    >
      <div
        className="w-full max-w-md"
        style={{
          backgroundColor: "var(--color-bg)",
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-card)",
          boxShadow: "var(--shadow-modal)",
          padding: "var(--space-xl)",
        }}
      >
        <h2
          id="fail-delivery-dialog-title"
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
        >
          Báo giao thất bại — #{orderCode}
        </h2>
        <p
          style={{
            color: "var(--color-text-muted)",
            fontSize: "var(--text-body)",
            marginTop: "var(--space-md)",
          }}
        >
          Báo giao thất bại không tự hoàn kho — Vận hành chi nhánh sẽ kiểm hàng và xác nhận
          nhập hoàn tủ.
        </p>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col"
          style={{ gap: "var(--space-lg)", marginTop: "var(--space-xl)" }}
        >
          <Input
            id="fail-delivery-reason"
            label="Lý do giao thất bại"
            requiredMark
            placeholder="Ví dụ: Khách không nghe máy, không có nhà"
            value={reason}
            disabled={loading}
            error={reasonError}
            onChange={(e) => setReason(e.target.value)}
          />

          {reasonError && (
            <Alert
              variant="error"
              code="BIZ-010"
              message="Vui lòng nhập lý do giao thất bại để lưu nhật ký đối chiếu."
            />
          )}

          {error && (
            <Alert variant="error" code={error.code ?? null} message={error.message} />
          )}

          <div className="flex flex-wrap justify-end" style={{ gap: "var(--space-md)" }}>
            <Button type="button" variant="secondary" disabled={loading} onClick={onCancel}>
              Đóng lại
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={loading}
              loadingText="Đang lưu..."
            >
              Xác nhận giao thất bại
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default FailDeliveryDialog;
