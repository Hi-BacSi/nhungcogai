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
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#180a14]/60 p-4 backdrop-blur-[3px]"
    >
      <div className="max-h-[92vh] w-full max-w-[500px] overflow-y-auto rounded-[18px] bg-white p-[22px]" style={{ boxShadow: "var(--shadow-modal)" }}>
        <div className="mb-[14px] flex items-center justify-between gap-[8px] border-b border-[var(--color-border)] pb-[12px]">
          <h2 id="quick-order-title" className="text-[18px] font-bold text-[var(--color-primary)]">Đặt Hàng Nhanh Qua Zalo</h2>
          <button type="button" onClick={onClose} className="ncg-touch-target rounded-[8px] border border-[var(--color-border)] px-[14px] text-[13px] font-bold text-[var(--color-primary)]">Đóng</button>
        </div>
        <ZaloOrderForm
          key={defaultPackageId}
          defaultPackageId={defaultPackageId}
          idPrefix="quick-order"
          onSubmitted={(message, copied) => setResult({ message, copied })}
        />
        {result && (
          <ZaloFallbackBox
            title="Đã tạo tin nhắn đặt hàng qua Zalo!"
            message={result.message}
            copied={result.copied}
            onCopyAgain={() => copyTextSafely(result.message).then((ok) => setResult({ message: result.message, copied: ok }))}
          />
        )}
      </div>
    </div>
  );
}
