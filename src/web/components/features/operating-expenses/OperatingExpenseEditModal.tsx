"use client";

import { useState, type FormEvent } from "react";
import type { OperatingExpenseItem, UpdateOperatingExpenseResponse } from "@/api/operating-expenses";
import { OperatingExpenseEditFields } from "@/components/features/operating-expenses/OperatingExpenseEditFields";
import {
  buildExpenseEditPayload, makeExpenseEditDraft, validateExpenseEditDraft, type ExpenseEditDraft,
} from "@/components/features/operating-expenses/operating-expense-edit-utils";
import { todayYmdVn } from "@/components/features/operating-expenses/operating-expense-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import type { UiActionError } from "@/lib/api-error";

export interface OperatingExpenseEditModalProps {
  expense: OperatingExpenseItem;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (id: number | string, payload: ReturnType<typeof buildExpenseEditPayload>) => Promise<
    { ok: true; data: UpdateOperatingExpenseResponse } | { ok: false; error: UiActionError }
  >;
  onSuccess: (message: string) => void;
}

export function OperatingExpenseEditModal({ expense, submitting, onClose, onSubmit, onSuccess }: OperatingExpenseEditModalProps) {
  const [draft, setDraft] = useState<ExpenseEditDraft>(() => makeExpenseEditDraft(expense));
  const [error, setError] = useState<UiActionError | null>(null);
  const isApprovedFund = expense.status === "APPROVED" && expense.funding_source === "BRANCH_FUND";
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validation = validateExpenseEditDraft(draft, todayYmdVn());
    if (validation) { setError(validation); return; }
    const outcome = await onSubmit(expense.id, buildExpenseEditPayload(draft));
    if (!outcome.ok) { setError(outcome.error); return; }
    onSuccess("Đã cập nhật phiếu chi vận hành.");
    onClose();
  }
  return (
    <div role="dialog" aria-modal="true" aria-label="Sửa phiếu chi vận hành" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}>
      <form noValidate onSubmit={handleSubmit} className="ncg-card flex w-full max-w-lg flex-col gap-[8px]" style={{ padding: "var(--space-xl)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-bg)" }}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Sửa phiếu chi #{expense.id}</h2>
          <Button type="button" variant="secondary" size="sm" className="ncg-touch-target" disabled={submitting} onClick={onClose}>Đóng</Button>
        </div>
        {isApprovedFund && <Alert variant="info" message="Phiếu đã duyệt dùng Quỹ chi nhánh: lưu sẽ tự ghi bút toán bù trừ và cập nhật báo cáo lãi lỗ." />}
        {error && <Alert variant="error" code={error.code} message={error.message} />}
        <OperatingExpenseEditFields branchLabel={expense.branch_name ?? expense.branch_code ?? `#${expense.branch_id}`}
          draft={draft} onChange={(patch) => { setDraft((prev) => ({ ...prev, ...patch })); setError(null); }} />
        <div className="flex justify-end gap-[8px]">
          <Button type="button" variant="secondary" className="ncg-touch-target" disabled={submitting} onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="primary" className="ncg-touch-target" loading={submitting} loadingText="Đang lưu...">Lưu thay đổi</Button>
        </div>
      </form>
    </div>
  );
}
