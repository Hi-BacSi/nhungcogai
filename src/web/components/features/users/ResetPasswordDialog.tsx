"use client";

import { useEffect, useState } from "react";

import type { UserSummary } from "@/api/users";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { PasswordWithActions } from "@/components/features/users/PasswordWithActions";
import type { UiActionError } from "@/lib/api-error";

export interface ResetPasswordDialogProps {
  open: boolean;
  user: UserSummary | null;
  submitting: boolean;
  error: UiActionError | null;
  onClose: () => void;
  onSubmit: (password: string) => Promise<boolean>;
}

/** Hộp thoại đặt lại mật khẩu nhân sự — tự động thu hồi toàn bộ phiên cũ (UC-33). */
export function ResetPasswordDialog({
  open,
  user,
  submitting,
  error,
  onClose,
  onSubmit,
}: ResetPasswordDialogProps) {
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPassword("");
      setFieldError(null);
    }
  }, [open, user?.id]);

  if (!open || !user) return null;

  async function handleConfirm() {
    if (password.length < 8) {
      setFieldError("Mật khẩu phải có tối thiểu 8 ký tự.");
      return;
    }
    setFieldError(null);
    await onSubmit(password);
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="reset-pw-title" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgb(42 32 40 / 0.45)" }}>
      <div className="w-full max-w-md" style={{ backgroundColor: "var(--color-bg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", boxShadow: "var(--shadow-modal)", padding: "var(--space-xl)" }}>
        <h2 id="reset-pw-title" className="font-semibold" style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}>
          Đặt lại mật khẩu — {user.full_name}
        </h2>
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)", marginTop: "var(--space-sm)" }}>
          Đặt lại mật khẩu sẽ thu hồi ngay toàn bộ phiên đang mở của tài khoản này.
        </p>
        <div className="flex flex-col" style={{ gap: "var(--space-lg)", marginTop: "var(--space-lg)" }}>
          <PasswordWithActions id="reset-password-input" label="Mật khẩu mới" value={password} error={fieldError} disabled={submitting} onChange={setPassword} />
          {error && <Alert variant="error" code={error.code} message={error.message} />}
          <div className="flex flex-wrap justify-end" style={{ gap: "var(--space-md)" }}>
            <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>Hủy</Button>
            <Button type="button" variant="primary" loading={submitting} loadingText="Đang đặt lại..." onClick={() => void handleConfirm()}>
              Xác nhận đặt lại
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ResetPasswordDialog;
