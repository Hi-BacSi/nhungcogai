"use client";

import { useEffect } from "react";
import { useLandingOrder } from "@/hooks/use-landing-order";
import { ZaloFallbackBox } from "./ZaloFallbackBox";
import { ZaloOrderForm } from "./ZaloOrderForm";

interface QuickOrderModalProps {
  open: boolean;
  defaultPackageId: string;
  onClose: () => void;
}

export function QuickOrderModal({ open, defaultPackageId, onClose }: QuickOrderModalProps) {
  const { submitting, outcome, submitOrder, copyAgain, resetOutcome } = useLandingOrder();

  useEffect(() => {
    if (!open) return;
    resetOutcome();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, resetOutcome]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-order-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#180a14]/60 p-4 backdrop-blur-[3px]"
    >
      <div className="max-h-[92vh] w-full max-w-[500px] overflow-y-auto rounded-[18px] bg-white p-[22px]" style={{ boxShadow: "var(--shadow-modal)" }}>
        <div className="mb-[14px] flex items-center justify-between gap-[8px] border-b border-[var(--color-border)] pb-[12px]">
          <h2 id="quick-order-title" className="text-[18px] font-bold text-[var(--color-primary)]">Đặt Hàng Nhanh Qua Zalo</h2>
          <button type="button" onClick={onClose} className="ncg-touch-target rounded-[8px] border border-[var(--color-border)] px-[14px] text-[13px] font-bold text-[var(--color-primary)]">Đóng</button>
        </div>
        <ZaloOrderForm key={defaultPackageId} defaultPackageId={defaultPackageId} idPrefix="quick-order" submitting={submitting} onSubmitOrder={submitOrder} />
        {outcome && (
          <ZaloFallbackBox
            title={outcome.title}
            notice={outcome.notice}
            isError={!outcome.ok}
            message={outcome.message}
            copied={outcome.copied}
            onCopyAgain={copyAgain}
          />
        )}
      </div>
    </div>
  );
}
