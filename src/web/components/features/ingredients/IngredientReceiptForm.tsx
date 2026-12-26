"use client";

import { useState, type FormEvent } from "react";

import type { CreateReceiptInput, FundingSource, IngredientItem, PaymentChannel } from "@/api/ingredients";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { formatQty, formatVnd } from "@/components/features/ingredients/IngredientTables";
import { formatTodayVnYmd } from "@/lib/date-vn";
import type { UiActionError } from "@/lib/api-error";

export interface IngredientReceiptFormProps {
  branches: Array<{ id: number | string; code: string; name: string; status: string }>;
  ingredients: IngredientItem[];
  isBranchLocked: boolean;
  lockedBranchId: string;
  submitting: boolean;
  onSubmit: (payload: CreateReceiptInput) => Promise<{ ok: true; data: unknown } | { ok: false; error: UiActionError }>;
  onSuccess: () => void;
}

function validateReceiptFields({ isBranchLocked, lockedBranchId, branchId, ingredientId, receivedDate, quantity, unitCost }: { isBranchLocked: boolean; lockedBranchId: string; branchId: string; ingredientId: string; receivedDate: string; quantity: string; unitCost: string; }): UiActionError | null {
  const effectiveBranch = isBranchLocked ? lockedBranchId : branchId;
  if (!effectiveBranch || !ingredientId || !receivedDate || !quantity || !unitCost) {
    return { code: "VAL-001", message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu." };
  }
  const qtyNum = Number(quantity);
  const costNum = Number(unitCost);
  if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isInteger(costNum) || costNum <= 0) {
    return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." };
  }
  return null;
}

/** Form tạo phiếu nhập kho nguyên liệu (SCR-19). */
export function IngredientReceiptForm({
  branches, ingredients, isBranchLocked, lockedBranchId, submitting, onSubmit, onSuccess,
}: IngredientReceiptFormProps) {
  const [branchId, setBranchId] = useState(isBranchLocked ? lockedBranchId : "");
  const [ingredientId, setIngredientId] = useState("");
  const [receivedDate, setReceivedDate] = useState(formatTodayVnYmd());
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [fundingSource, setFundingSource] = useState<FundingSource>("BRANCH_FUND");
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>("CASH");
  const [note, setNote] = useState("");
  const [error, setError] = useState<UiActionError | null>(null);

  const activeBranches = branches.filter((b) => b.status === "ACTIVE");
  const qtyNum = Number(quantity);
  const costNum = Number(unitCost);
  const total = Number.isFinite(qtyNum) && Number.isFinite(costNum) && qtyNum > 0 && costNum > 0
    ? Math.round(qtyNum * costNum) : 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const effectiveBranch = isBranchLocked ? lockedBranchId : branchId;
    const validation = validateReceiptFields({ isBranchLocked, lockedBranchId, branchId, ingredientId, receivedDate, quantity, unitCost });
    if (validation) {
      setError(validation);
      return;
    }
    const outcome = await onSubmit({
      branch_id: Number(effectiveBranch),
      ingredient_id: Number(ingredientId),
      received_date: receivedDate,
      quantity_received: qtyNum,
      unit_cost_vnd: costNum,
      funding_source: fundingSource,
      payment_channel: paymentChannel,
      note: note.trim() || null,
    });
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    setIngredientId(""); setQuantity(""); setUnitCost(""); setNote("");
    onSuccess();
  }

  return (
    <form className="ncg-card flex flex-col" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }} onSubmit={handleSubmit}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>Nhập kho nguyên liệu</h2>
      {error && <Alert variant="error" code={error.code} message={error.message} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select id="ing-branch" label="Chi nhánh" requiredMark value={isBranchLocked ? lockedBranchId : branchId} disabled={isBranchLocked} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">Chọn chi nhánh...</option>
          {activeBranches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
        </Select>
        <Select id="ing-material" label="Nguyên liệu" requiredMark value={ingredientId} onChange={(e) => setIngredientId(e.target.value)}>
          <option value="">Chọn nguyên liệu...</option>
          {ingredients.filter((i) => i.is_active).map((i) => <option key={i.id} value={String(i.id)}>{i.name} ({i.unit})</option>)}
        </Select>
        <Input id="ing-received-date" label="Ngày nhập" requiredMark type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
        <Input id="ing-qty" label="Số lượng nhập" requiredMark type="number" min={0.001} step="any" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        <Input id="ing-unit-cost" label="Đơn giá (VND/đơn vị)" requiredMark type="number" min={1} step={1} inputMode="numeric" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
        <Select id="ing-funding" label="Nguồn tiền" value={fundingSource} onChange={(e) => setFundingSource(e.target.value as FundingSource)}>
          <option value="BRANCH_FUND">Quỹ chi nhánh</option>
          <option value="EXTERNAL_OUT_OF_POCKET">Chi riêng ngoài quỹ</option>
        </Select>
        <Select id="ing-channel" label="Kênh tiền" value={paymentChannel} onChange={(e) => setPaymentChannel(e.target.value as PaymentChannel)}>
          <option value="CASH">Tiền mặt</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
        </Select>
        <Input id="ing-note" label="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
        {qtyNum > 0 ? `${formatQty(qtyNum)} × ${formatVnd(costNum || 0)} = ` : ""}<strong>{formatVnd(total)}</strong>
      </p>
      <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">Lưu phiếu nhập</Button>
    </form>
  );
}
