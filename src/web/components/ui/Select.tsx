"use client";

import type { CSSProperties, ReactNode, SelectHTMLAttributes } from "react";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label?: string;
  requiredMark?: boolean;
  error?: string | null;
  containerClassName?: string;
  children: ReactNode;
  selectStyleOverride?: CSSProperties;
}

/** Style chuẩn dùng chung cho ô chọn (cỡ chữ 16px chống auto-zoom iOS). */
export const SELECT_BASE_STYLE: CSSProperties = {
  borderRadius: "var(--radius-control)",
  border: "1px solid var(--color-border)",
  backgroundColor: "var(--color-bg)",
  color: "var(--color-text)",
  paddingInline: "var(--space-lg)",
  paddingBlock: "var(--space-md)",
  fontSize: "16px",
  width: "100%",
};

/**
 * Ô chọn chuẩn dùng chung cho toàn bộ form & bộ lọc.
 * Hỗ trợ nhãn tiếng Việt, dấu bắt buộc, thông báo lỗi `role="alert"` và touch target ≥ 44px.
 */
export function Select({
  id,
  label,
  requiredMark = false,
  error = null,
  containerClassName = "flex flex-col",
  children,
  selectStyleOverride,
  className = "",
  style,
  ...rest
}: SelectProps) {
  const errorId = `${id}-error`;

  const selectElement = (
    <select
      id={id}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
      className={`ncg-touch-target w-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${className}`}
      style={{
        ...SELECT_BASE_STYLE,
        border: `1px solid ${error ? "var(--color-error)" : "var(--color-border)"}`,
        ...selectStyleOverride,
        ...style,
      }}
      {...rest}
    >
      {children}
    </select>
  );

  if (!label) {
    return (
      <div className={containerClassName} style={{ gap: "var(--space-sm)" }}>
        {selectElement}
        {error && (
          <p
            id={errorId}
            role="alert"
            style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}
          >
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={containerClassName} style={{ gap: "var(--space-sm)" }}>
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

      {selectElement}

      {error && (
        <p
          id={errorId}
          role="alert"
          style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

export default Select;
