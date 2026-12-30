"use client";

import type { FundingSource, IngredientItem, PaymentChannel } from "@/api/ingredients";
import { IngredientSelectField } from "@/components/features/ingredients/IngredientSelectField";
import type { ReceiptEditDraft, ReceiptEditState } from "@/components/features/ingredients/receipt-edit-utils";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { formatTodayVnYmd } from "@/lib/date-vn";

export interface IngredientReceiptEditFieldsProps {
  ingredients: IngredientItem[];
  draft: ReceiptEditDraft;
  state: ReceiptEditState;
  isAdmin: boolean;
  onChange: (patch: Partial<ReceiptEditDraft>) => void;
}

export function IngredientReceiptEditFields({
  ingredients, draft, state, isAdmin, onChange,
}: IngredientReceiptEditFieldsProps) {
  const today = formatTodayVnYmd();
  const lockCore = state.isExpired;
  const lockUsed = state.isUsed;
  return (
    <div className="flex flex-col" style={{ gap: "8px" }}>
      <IngredientSelectField id="edit-ing-receipt-ing" value={draft.ingredientId} ingredients={ingredients}
        isAdmin={isAdmin} disabled={lockCore || lockUsed} showUnit onChange={(ingredientId) => onChange({ ingredientId })} />
      <Input id="edit-ing-receipt-date" label="Ngày nhập" requiredMark type="date" max={today}
        disabled={lockCore || lockUsed} value={draft.receivedDate} className="text-[16px]"
        onChange={(e) => onChange({ receivedDate: e.target.value })} />
      <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "8px" }}>
        <Input id="edit-ing-receipt-qty" label={state.isUsed ? `Số lượng nhập (tối thiểu ${state.usedQty})` : "Số lượng nhập"}
          requiredMark type="number" min={state.isUsed ? state.usedQty : 0.001} step="any" inputMode="decimal"
          disabled={lockCore} value={draft.quantity} className="text-[16px]" onChange={(e) => onChange({ quantity: e.target.value })} />
        <Input id="edit-ing-receipt-cost" label="Đơn giá (VND/đơn vị)" requiredMark type="number" min={1} step={1}
          inputMode="numeric" disabled={lockCore || lockUsed} value={draft.unitCost} className="text-[16px]"
          onChange={(e) => onChange({ unitCost: e.target.value })} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "8px" }}>
        <Select id="edit-ing-receipt-funding" label="Nguồn tiền" disabled={lockCore} className="text-[16px]"
          value={draft.fundingSource} onChange={(e) => onChange({ fundingSource: e.target.value as FundingSource })}>
          <option value="BRANCH_FUND">Quỹ chi nhánh</option>
          <option value="EXTERNAL_OUT_OF_POCKET">Chi riêng ngoài quỹ</option>
        </Select>
        <Select id="edit-ing-receipt-channel" label="Kênh tiền" disabled={lockCore} className="text-[16px]"
          value={draft.paymentChannel} onChange={(e) => onChange({ paymentChannel: e.target.value as PaymentChannel })}>
          <option value="CASH">Tiền mặt</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
        </Select>
      </div>
      <Input id="edit-ing-receipt-note" label="Ghi chú" value={draft.note} className="text-[16px]"
        onChange={(e) => onChange({ note: e.target.value })} />
    </div>
  );
}
