"use client";

import type { ReactNode } from "react";

type AlertVariant = "error" | "success" | "info";

export interface AlertProps {
  variant?: AlertVariant;
  code?: string | null;
  message: string;
  extra?: ReactNode;
  onRetry?: () => void;
}

/**
 * Khối thông báo chuẩn theo docs/bang-ma-loi.md (luôn dùng câu tiếng Việt từ bảng mã lỗi).
 */
export function Alert({
  variant = "error",
  code = null,
  message,
  extra = null,
  onRetry,
}: AlertProps) {
  const borderColor =
    variant === "success"
      ? "var(--color-success)"
      : variant === "error"
        ? "var(--color-error)"
        : "var(--color-primary)";

  const rootClass = variant === "error" ? "ncg-error" : "ncg-data";

  return (
    <div
      role="alert"
      className={`${rootClass} flex flex-col`}
      style={{
        border: `1px solid ${borderColor}`,
        borderRadius: "var(--radius-control)",
        padding: "var(--space-lg)",
        gap: "var(--space-sm)",
        backgroundColor: "var(--color-bg)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className="font-medium"
          style={{
            color: borderColor,
            fontSize: "var(--text-body)",
          }}
        >
          {code ? `[${code}] ` : ""}
          {message}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="ncg-touch-target underline"
            style={{
              color: borderColor,
              fontSize: "var(--text-body)",
            }}
          >
            Thử lại
          </button>
        )}
      </div>
      {extra}
    </div>
  );
}

export default Alert;
