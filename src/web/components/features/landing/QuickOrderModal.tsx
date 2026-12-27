"use client";

import { useEffect, useState } from "react";
import { copyTextSafely } from "@/lib/landing-zalo";
import { ZaloFallbackBox } from "./ZaloFallbackBox";
import { ZaloOrderForm } from "./ZaloOrderForm";

interface QuickOrderModalProps {
  open: boolean;
  defaultPackageId: string;
  onClose: () => void;
}

export function QuickOrderModal({ open, defaultPackageId, onClose }: QuickOrderModalProps) {
  const [result, setResult] = useState<{ message: string; copied: boolean } | null>(null);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-order-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-[var(--radius-card)] bg-white p-5" style={{ boxShadow: "var(--shadow-modal)" }}>
        <div className="mb-3 flex items-center justify-between border-b border-[var(--color-border)] pb-3">
          <h2 id="quick-order-title" className="text-lg font-bold text-[var(--color-primary)]">Đặt Hũ Tươi Nhanh Qua Zalo</h2>
          <button type="button" onClick={onClose} className="ncg-touch-target rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-primary)]">Đóng</button>
        </div>
        <ZaloOrderForm
          key={defaultPackageId}
          mode="order"
          defaultPackageId={defaultPackageId}
          idPrefix="quick-order"
          submitLabel="Gửi đơn & Mở Zalo 0911 682 786"
          onSubmitted={(message, copied) => setResult({ message, copied })}
        />
        {result && (
          <ZaloFallbackBox
            message={result.message}
            copied={result.copied}
            onCopyAgain={() => copyTextSafely(result.message).then((ok) => setResult({ message: result.message, copied: ok }))}
          />
        )}
      </div>
    </div>
  );
}
