"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  requiredMark?: boolean;
  error?: string | null;
  rightElement?: ReactNode;
}

/**
 * Ô nhập liệu chuẩn (cỡ chữ 16px trên mobile chống iOS auto-zoom, báo lỗi tiếng Việt ngay dưới ô).
 */
export function Input({
  id,
  label,
  requiredMark = false,
  error = null,
  rightElement,
  className = "",
  ...rest
}: InputProps) {
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      <label
        htmlFor={id}
        className="font-medium"
        style={{
          color: "var(--color-text)",
          fontSize: "var(--text-body)",
        }}
      >
        {label}
        {requiredMark && (
          <span style={{ color: "var(--color-error)" }} aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>

      <div className="relative flex items-center" style={{ gap: "var(--space-md)" }}>
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          style={{
            borderRadius: "var(--radius-control)",
            border: `1px solid ${error ? "var(--color-error)" : "var(--color-border)"}`,
            backgroundColor: "var(--color-bg)",
            color: "var(--color-text)",
            paddingInline: "var(--space-lg)",
            paddingBlock: "var(--space-md)",
            fontSize: "16px",
          }}
          className={`ncg-touch-target w-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${className}`}
          {...rest}
        />
        {rightElement}
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          style={{
            color: "var(--color-error)",
            fontSize: "var(--text-caption)",
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

export default Input;
