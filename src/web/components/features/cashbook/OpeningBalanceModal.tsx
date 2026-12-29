"use client";

import { useState, type FormEvent } from "react";
import type { CreateOpeningBalancePayload } from "@/api/cashbook";
import { OpeningBalanceDialog } from "@/components/features/cashbook/OpeningBalanceDialog";
import { OpeningBalanceFormFields } from "@/components/features/cashbook/OpeningBalanceFormFields";
import {
  makeInitialOpeningState, runOpeningSubmit,
  type OpeningBalanceFormState, type OpeningFieldError,
} from "@/components/features/cashbook/opening-balance-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { formatTodayVnYmd } from "@/lib/date-vn";

export interface OpeningBalanceModalProps {
  open: boolean;
  branches: Array<{ id: number | string; name: string }>;
  defaultBranchId: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateOpeningBalancePayload) => Promise<{ outOfRange: boolean } | null>;
  onSuccess: (message: string) => void;
}

const INLINE_FIELDS = ["branch_id", "amount_vnd", "occurred_at", "note"];
export function OpeningBalanceModal({
  open, branches, defaultBranchId, submitting, onClose, onSubmit, onSuccess,
}: OpeningBalanceModalProps) {
  const todayVn = formatTodayVnYmd();
  const [form, setForm] = useState<OpeningBalanceFormState>(() => makeInitialOpeningState(defaultBranchId, todayVn));
  const [err, setErr] = useState<OpeningFieldError | null>(null);
  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const ok = await runOpeningSubmit({ form, todayVn, defaultBranchId, onSubmit, onSuccess, setForm, setErr });
    if (ok) onClose();
  }

  return (
    <OpeningBalanceDialog>
      <form onSubmit={handleSubmit} noValidate className="ncg-card flex w-full max-w-lg flex-col gap-[8px]" style={{ padding: "var(--space-xl)", borderRadius: "var(--radius-card)", boxShadow: "var(--shadow-modal)", backgroundColor: "var(--color-bg)" }}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>Nhập số dư đầu kỳ</h2>
          <Button variant="secondary" size="sm" disabled={submitting} onClick={onClose}>Đóng</Button>
        </div>
        {err && !INLINE_FIELDS.includes(err.field ?? "") && <Alert variant="error" code={err.code} message={err.message} />}
        <OpeningBalanceFormFields branches={branches} value={form} todayVn={todayVn}
          errorField={err?.field} errorMsg={err ? (err.code ? `[${err.code}] ${err.message}` : err.message) : ""}
          onChange={(patch) => { setForm((p) => ({ ...p, ...patch })); setErr(null); }} />
        <div className="flex items-center justify-end gap-[8px]">
          <Button variant="secondary" disabled={submitting} onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">Lưu số dư đầu kỳ</Button>
        </div>
      </form>
    </OpeningBalanceDialog>
  );
}

export default OpeningBalanceModal;
