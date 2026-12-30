"use client";

import type { OperatingExpenseCategory, OperatingExpenseFundingSource, PaymentChannel } from "@/api/operating-expenses";
import type { ExpenseEditDraft } from "@/components/features/operating-expenses/operating-expense-edit-utils";
import {
  EXPENSE_CATEGORY_OPTIONS,
  FUNDING_SOURCE_OPTIONS,
  PAYMENT_CHANNEL_OPTIONS,
  todayYmdVn,
} from "@/components/features/operating-expenses/operating-expense-utils";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export interface OperatingExpenseEditFieldsProps {
  branchLabel: string;
  draft: ExpenseEditDraft;
  onChange: (patch: Partial<ExpenseEditDraft>) => void;
}

export function OperatingExpenseEditFields({ branchLabel, draft, onChange }: OperatingExpenseEditFieldsProps) {
  const today = todayYmdVn();
  return (
    <div className="flex flex-col" style={{ gap: "8px" }}>
      <Input id="edit-oe-branch" label="Chi nhánh (không đổi)" disabled value={branchLabel} className="text-[16px]" onChange={() => {}} />
      <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "8px" }}>
        <Select id="edit-oe-category" label="Danh mục" requiredMark className="text-[16px]" value={draft.category}
          onChange={(e) => onChange({ category: e.target.value as OperatingExpenseCategory })}>
          {EXPENSE_CATEGORY_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </Select>
        <Input id="edit-oe-date" label="Ngày chi" requiredMark type="date" max={today} className="text-[16px]"
          value={draft.expenseDate} onChange={(e) => onChange({ expenseDate: e.target.value })} />
      </div>
      <Input id="edit-oe-amount" label="Số tiền (VND)" requiredMark type="number" min={1} step={1} inputMode="numeric"
        className="text-[16px]" value={draft.amountInput} onChange={(e) => onChange({ amountInput: e.target.value })} />
      <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "8px" }}>
        <Select id="edit-oe-funding" label="Nguồn tiền" requiredMark className="text-[16px]" value={draft.fundingSource}
          onChange={(e) => onChange({ fundingSource: e.target.value as OperatingExpenseFundingSource })}>
          {FUNDING_SOURCE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </Select>
        <Select id="edit-oe-channel" label="Kênh tiền" requiredMark className="text-[16px]" value={draft.paymentChannel}
          onChange={(e) => onChange({ paymentChannel: e.target.value as PaymentChannel })}>
          {PAYMENT_CHANNEL_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </Select>
      </div>
      <Input id="edit-oe-note" label="Ghi chú" className="text-[16px]" value={draft.note}
        onChange={(e) => onChange({ note: e.target.value })} />
    </div>
  );
}
