"use client";

import type { ReactNode } from "react";

export interface OpeningBalanceDialogProps {
  children: ReactNode;
}

export function OpeningBalanceDialog({ children }: OpeningBalanceDialogProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nhập số dư đầu kỳ"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.45)" }}
    >
      {children}
    </div>
  );
}

export default OpeningBalanceDialog;
