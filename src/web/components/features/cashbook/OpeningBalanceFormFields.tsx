"use client";

import type { CashbookDirection, PaymentChannel } from "@/api/cashbook";
import { OPENING_DIRECTION_OPTIONS, PAYMENT_CHANNEL_OPTIONS } from "@/components/features/cashbook/cashbook-utils";
import { OpeningBalanceNoteField } from "@/components/features/cashbook/OpeningBalanceNoteField";
import type { OpeningBalanceFormState } from "@/components/features/cashbook/opening-balance-utils";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export interface OpeningBalanceFormFieldsProps {
  branches: Array<{ id: number | string; name: string }>;
  value: OpeningBalanceFormState;
  todayVn: string;
  errorField?: string;
  errorMsg: string;
  onChange: (patch: Partial<OpeningBalanceFormState>) => void;
}

export function OpeningBalanceFormFields({
  branches, value, todayVn, errorField, errorMsg, onChange,
}: OpeningBalanceFormFieldsProps) {
  const fieldErr = (name: string) => (errorField === name ? errorMsg : null);
  return (
    <div className="flex flex-col" style={{ gap: "8px" }}>
      <Select id="opening-balance-branch" label="Chi nhánh" requiredMark value={value.branchId}
        error={fieldErr("branch_id")} className="text-[16px]"
        onChange={(e) => onChange({ branchId: e.target.value })}>
        <option value="">Chọn chi nhánh</option>
        {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
      </Select>
      <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "8px" }}>
        <Select id="opening-balance-channel" label="Kênh" requiredMark value={value.paymentChannel}
          className="text-[16px]" onChange={(e) => onChange({ paymentChannel: e.target.value as PaymentChannel })}>
          {PAYMENT_CHANNEL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        <Select id="opening-balance-direction" label="Loại bút toán" requiredMark value={value.direction}
          className="text-[16px]" onChange={(e) => onChange({ direction: e.target.value as CashbookDirection })}>
          {OPENING_DIRECTION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "8px" }}>
        <Input id="opening-balance-amount" label="Số tiền (VND)" requiredMark type="number" inputMode="numeric"
          min={1} placeholder="Nhập số tiền lớn hơn 0" value={value.amountInput} error={fieldErr("amount_vnd")}
          className="text-[16px]" onChange={(e) => onChange({ amountInput: e.target.value })} />
        <Input id="opening-balance-occurred" label="Ngày ghi nhận" requiredMark type="date" max={todayVn}
          value={value.occurredAt} error={fieldErr("occurred_at")} className="text-[16px]"
          onChange={(e) => onChange({ occurredAt: e.target.value })} />
      </div>
      <OpeningBalanceNoteField value={value.note} errorMsg={fieldErr("note") ?? undefined}
        onChange={(note) => onChange({ note })} />
    </div>
  );
}

export default OpeningBalanceFormFields;
