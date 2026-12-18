"use client";

import type { ReactNode } from "react";

import { Alert } from "./Alert";
import { Button } from "./Button";

export interface StateViewProps {
  isLoading: boolean;
  error: { code?: string | null; message: string } | null;
  isEmpty: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  children: ReactNode;
}

/**
 * Khung xử lý chuẩn đủ 4 trạng thái giao diện (Loading / Error / Empty / Data)
 * theo docs/quy-uoc-giao-dien.md.
 */
export function StateView({
  isLoading,
  error,
  isEmpty,
  onRetry,
  emptyTitle = "Chưa có dữ liệu phù hợp",
  emptyDescription = "Thử thay đổi bộ lọc thời gian hoặc tạo bản ghi mới.",
  emptyActionLabel,
  onEmptyAction,
  children,
}: StateViewProps) {
  if (isLoading) {
    return (
      <div
        className="ncg-loading ncg-card flex flex-col"
        style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
        aria-busy="true"
        aria-live="polite"
      >
        <p
          style={{
            color: "var(--color-text-muted)",
            fontSize: "var(--text-body)",
          }}
        >
          Đang tải dữ liệu...
        </p>
        <div
          className="h-10 w-full animate-pulse"
          style={{
            backgroundColor: "var(--color-border)",
            borderRadius: "var(--radius-control)",
          }}
        />
        <div
          className="h-10 w-full animate-pulse"
          style={{
            backgroundColor: "var(--color-border)",
            borderRadius: "var(--radius-control)",
          }}
        />
        <div
          className="h-10 w-3/4 animate-pulse"
          style={{
            backgroundColor: "var(--color-border)",
            borderRadius: "var(--radius-control)",
          }}
        />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        variant="error"
        code={error.code ?? null}
        message={error.message}
        onRetry={onRetry}
      />
    );
  }

  if (isEmpty) {
    return (
      <div
        className="ncg-empty ncg-card flex flex-col items-start"
        style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      >
        <div>
          <h2
            className="font-semibold"
            style={{
              color: "var(--color-text)",
              fontSize: "var(--text-heading-sm)",
            }}
          >
            {emptyTitle}
          </h2>
          <p
            style={{
              color: "var(--color-text-muted)",
              fontSize: "var(--text-body)",
              marginTop: "var(--space-sm)",
            }}
          >
            {emptyDescription}
          </p>
        </div>
        {emptyActionLabel && onEmptyAction && (
          <Button variant="primary" onClick={onEmptyAction}>
            {emptyActionLabel}
          </Button>
        )}
      </div>
    );
  }

  return <div className="ncg-data">{children}</div>;
}

export default StateView;
