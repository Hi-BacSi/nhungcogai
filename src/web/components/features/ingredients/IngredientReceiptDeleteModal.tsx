"use client";

import { useState } from "react";
import type { IngredientReceiptItem } from "@/api/ingredients";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import type { UiActionError } from "@/lib/api-error";

export interface IngredientReceiptDeleteModalProps {
  receipt: IngredientReceiptItem;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (id: number) => Promise<{ ok: true; data: unknown } | { ok: false; error: UiActionError }>;
  onSuccess: () => void;
}

export function IngredientReceiptDeleteModal({
  receipt, submitting, onClose, onConfirm, onSuccess,
}: IngredientReceiptDeleteModalProps) {
  const [error, setError] = useState<UiActionError | null>(null);
  async function handleDelete() {
    setError(null);
    const outcome = await onConfirm(receipt.id);
    if (!outcome.ok) { setError(outcome.error); return; }
    onSuccess();
    onClose();
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Xóa phiếu nhập kho" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}>
      <div className="ncg-card flex w-full max-w-md flex-col gap-[8px]" style={{ padding: "var(--space-xl)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-bg)" }}>
        <h2 className="font-semibold">Xác nhận xóa phiếu {receipt.receipt_code}</h2>
        <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
          Phiếu nhập sẽ bị xóa mềm, hoàn lại {receipt.quantity_received} {receipt.unit} vào kho
          {receipt.funding_source === "BRANCH_FUND" ? " và hoàn quỹ IN vào sổ quỹ chi nhánh." : "."}
        </p>
        {error && <Alert variant="error" code={error.code} message={error.message} />}
        <div className="flex justify-end gap-[8px]">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>Hủy</Button>
          <Button type="button" variant="danger" className="ncg-touch-target" loading={submitting} loadingText="Đang xóa..." onClick={() => void handleDelete()}>
            Xác nhận xóa
          </Button>
        </div>
      </div>
    </div>
  );
}

export default IngredientReceiptDeleteModal;
