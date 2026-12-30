"use client";

import { useState, type FormEvent } from "react";
import type { IngredientItem, IngredientReceiptItem, UpdateReceiptInput } from "@/api/ingredients";
import { IngredientReceiptEditFields } from "@/components/features/ingredients/IngredientReceiptEditFields";
import {
  buildReceiptEditPayload, getReceiptEditState, makeReceiptEditDraft, validateReceiptEditDraft,
  type ReceiptEditDraft,
} from "@/components/features/ingredients/receipt-edit-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { formatTodayVnYmd } from "@/lib/date-vn";
import type { UiActionError } from "@/lib/api-error";

export interface IngredientReceiptEditModalProps {
  receipt: IngredientReceiptItem;
  ingredients: IngredientItem[];
  isAdmin: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (id: number, payload: UpdateReceiptInput) => Promise<{ ok: true; data: unknown } | { ok: false; error: UiActionError }>;
  onSuccess: (message: string) => void;
}

export function IngredientReceiptEditModal({
  receipt, ingredients, isAdmin, submitting, onClose, onSubmit, onSuccess,
}: IngredientReceiptEditModalProps) {
  const [draft, setDraft] = useState<ReceiptEditDraft>(() => makeReceiptEditDraft(receipt));
  const [error, setError] = useState<UiActionError | null>(null);
  const state = getReceiptEditState(receipt);
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validation = validateReceiptEditDraft(draft, state, formatTodayVnYmd());
    if (validation) { setError(validation); return; }
    const outcome = await onSubmit(receipt.id, buildReceiptEditPayload(draft, state));
    if (!outcome.ok) { setError(outcome.error); return; }
    onSuccess(state.isExpired ? "Đã cập nhật ghi chú phiếu nhập kho." : "Đã cập nhật phiếu nhập kho.");
    onClose();
  }
  return (
    <div role="dialog" aria-modal="true" aria-label="Sửa phiếu nhập kho" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}>
      <form noValidate onSubmit={handleSubmit} className="ncg-card flex w-full max-w-lg flex-col gap-[8px]" style={{ padding: "var(--space-xl)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-bg)" }}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Sửa phiếu {receipt.receipt_code}</h2>
          <Button type="button" variant="secondary" size="sm" disabled={submitting} onClick={onClose}>Đóng</Button>
        </div>
        {state.isExpired && <Alert variant="info" message="Quá 60 phút — chỉ sửa Ghi chú" />}
        {error && <Alert variant="error" code={error.code} message={error.message} />}
        <IngredientReceiptEditFields ingredients={ingredients} draft={draft} state={state} isAdmin={isAdmin}
          onChange={(patch) => { setDraft((p) => ({ ...p, ...patch })); setError(null); }} />
        <div className="flex justify-end gap-[8px]">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">Lưu thay đổi</Button>
        </div>
      </form>
    </div>
  );
}
