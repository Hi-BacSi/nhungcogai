"use client";

import { useState, type FormEvent } from "react";

import { Alert } from "./Alert";
import { Button } from "./Button";
import { Input } from "./Input";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmVariant?: "primary" | "danger";
  requireReason?: boolean;
  showReasonInput?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  loading?: boolean;
  error?: { code?: string | null; message: string } | null;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

/**
 * Hộp thoại xác nhận thao tác nhạy cảm (hủy đơn, duyệt miễn phí ship),
 * hỗ trợ ô nhập lý do bắt buộc để lưu `audit_logs` (`BIZ-010`).
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Xác nhận",
  confirmVariant = "primary",
  requireReason = false,
  showReasonInput = true,
  reasonLabel = "Lý do thực hiện",
  reasonPlaceholder = "Nhập lý do ngắn gọn để lưu nhật ký đối chiếu",
  loading = false,
  error = null,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = reason.trim();
    if (showReasonInput && requireReason && trimmed.length === 0) {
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
      aria-labelledby="confirm-dialog-title"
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
          id="confirm-dialog-title"
          className="font-semibold"
          style={{
            color: "var(--color-text)",
            fontSize: "var(--text-heading-sm)",
          }}
        >
          {title}
        </h2>
        <p
          style={{
            color: "var(--color-text-muted)",
            fontSize: "var(--text-body)",
            marginTop: "var(--space-md)",
          }}
        >
          {description}
        </p>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col"
          style={{ gap: "var(--space-lg)", marginTop: "var(--space-xl)" }}
        >
          {showReasonInput && (
            <Input
              id="confirm-dialog-reason"
              label={reasonLabel}
              requiredMark={requireReason}
              placeholder={reasonPlaceholder}
              value={reason}
              disabled={loading}
              error={reasonError}
              onChange={(e) => setReason(e.target.value)}
            />
          )}

          {error && (
            <Alert
              variant="error"
              code={error.code ?? null}
              message={error.message}
            />
          )}

          <div
            className="flex flex-wrap justify-end"
            style={{ gap: "var(--space-md)" }}
          >
            <Button
              type="button"
              variant="secondary"
              disabled={loading}
              onClick={onCancel}
            >
              Đóng lại
            </Button>
            <Button
              type="submit"
              variant={confirmVariant}
              loading={loading}
              loadingText="Đang thực hiện..."
            >
              {confirmLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ConfirmDialog;
