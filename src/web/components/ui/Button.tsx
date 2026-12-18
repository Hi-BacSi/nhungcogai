"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger";
type ButtonSize = "md" | "sm";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  children: ReactNode;
}

/**
 * Nút bấm chuẩn giao diện Những Cô Gái (vùng chạm tối thiểu 44px, chống bấm đúp khi đang xử lý).
 */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingText = "Đang xử lý...",
  disabled,
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  const variantStyle: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      backgroundColor: "var(--color-primary)",
      color: "var(--color-bg)",
      border: "1px solid var(--color-primary)",
    },
    secondary: {
      backgroundColor: "var(--color-bg)",
      color: "var(--color-text)",
      border: "1px solid var(--color-border)",
    },
    danger: {
      backgroundColor: "var(--color-error)",
      color: "var(--color-bg)",
      border: "1px solid var(--color-error)",
    },
  };

  const isSm = size === "sm";

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading}
      style={{
        borderRadius: isSm ? "6px" : "var(--radius-control)",
        paddingInline: isSm ? "10px" : "var(--space-xl)",
        paddingBlock: isSm ? "5px" : "var(--space-lg)",
        fontSize: isSm ? "var(--text-caption)" : "var(--text-body)",
        ...variantStyle[variant],
      }}
      className={`${isSm ? "" : "ncg-touch-target "}inline-flex items-center justify-center gap-2 font-medium transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      <span>{loading ? loadingText : children}</span>
    </button>
  );
}

export default Button;
