"use client";

import { useState, type FormEvent } from "react";

import type { CreateReceiptInput, FundingSource, IngredientItem, PaymentChannel } from "@/api/ingredients";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { formatQty, formatVnd } from "@/components/features/ingredients/IngredientTables";
import { IngredientSelectField } from "@/components/features/ingredients/IngredientSelectField";
import { formatTodayVnYmd } from "@/lib/date-vn";
import type { UiActionError } from "@/lib/api-error";

export interface IngredientReceiptFormProps {
  branches: Array<{ id: number | string; code: string; name: string; status: string }>;
  ingredients: IngredientItem[];
  isAdmin?: boolean;
  isBranchLocked: boolean;
  lockedBranchId: string;
  submitting: boolean;
  onSubmit: (payload: CreateReceiptInput) => Promise<{ ok: true; data: unknown } | { ok: false; error: UiActionError }>;
  onSuccess: () => void;
}

interface ReceiptDraft {
  branchId: string;
  ingredientId: string;
  receivedDate: string;
  quantity: string;
  unitCost: string;
  fundingSource: FundingSource;
  paymentChannel: PaymentChannel;
  note: string;
}

function validateReceiptFields(draft: ReceiptDraft, isBranchLocked: boolean, lockedBranchId: string): UiActionError | null {
  const effectiveBranch = isBranchLocked ? lockedBranchId : draft.branchId;
  if (!effectiveBranch || !draft.ingredientId || !draft.receivedDate || !draft.quantity || !draft.unitCost) {
    return { code: "VAL-001", message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu." };
  }
  const qtyNum = Number(draft.quantity);
  const costNum = Number(draft.unitCost);
  if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isInteger(costNum) || costNum <= 0) {
    return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." };
  }
  return null;
}

function ReceiptFields({
  draft, branches, ingredients, isAdmin, isBranchLocked, lockedBranchId, onChange,
}: {
  draft: ReceiptDraft;
  branches: IngredientReceiptFormProps["branches"];
  ingredients: IngredientItem[];
  isAdmin: boolean;
  isBranchLocked: boolean;
  lockedBranchId: string;
  onChange: (patch: Partial<ReceiptDraft>) => void;
}) {
  const activeBranches = branches.filter((b) => b.status === "ACTIVE");
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Select id="ing-branch" label="Chi nhánh" requiredMark value={isBranchLocked ? lockedBranchId : draft.branchId} disabled={isBranchLocked} onChange={(e) => onChange({ branchId: e.target.value })}>
        <option value="">Chọn chi nhánh...</option>
        {activeBranches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
      </Select>
      <IngredientSelectField id="ing-material" value={draft.ingredientId} ingredients={ingredients} isAdmin={isAdmin} showUnit onChange={(ingredientId) => onChange({ ingredientId })} />
      <Input id="ing-received-date" label="Ngày nhập" requiredMark type="date" value={draft.receivedDate} onChange={(e) => onChange({ receivedDate: e.target.value })} />
      <Input id="ing-qty" label="Số lượng nhập" requiredMark type="number" min={0.001} step="any" inputMode="decimal" value={draft.quantity} onChange={(e) => onChange({ quantity: e.target.value })} />
      <Input id="ing-unit-cost" label="Đơn giá (VND/đơn vị)" requiredMark type="number" min={1} step={1} inputMode="numeric" value={draft.unitCost} onChange={(e) => onChange({ unitCost: e.target.value })} />
      <Select id="ing-funding" label="Nguồn tiền" value={draft.fundingSource} onChange={(e) => onChange({ fundingSource: e.target.value as FundingSource })}>
        <option value="BRANCH_FUND">Quỹ chi nhánh</option>
        <option value="EXTERNAL_OUT_OF_POCKET">Chi riêng ngoài quỹ</option>
      </Select>
      <Select id="ing-channel" label="Kênh tiền" value={draft.paymentChannel} onChange={(e) => onChange({ paymentChannel: e.target.value as PaymentChannel })}>
        <option value="CASH">Tiền mặt</option>
        <option value="BANK_TRANSFER">Chuyển khoản</option>
      </Select>
      <Input id="ing-note" label="Ghi chú" value={draft.note} onChange={(e) => onChange({ note: e.target.value })} />
    </div>
  );
}

/** Form tạo phiếu nhập kho nguyên liệu (SCR-19). */
export function IngredientReceiptForm({
  branches, ingredients, isAdmin = false, isBranchLocked, lockedBranchId, submitting, onSubmit, onSuccess,
}: IngredientReceiptFormProps) {
  const [draft, setDraft] = useState<ReceiptDraft>({
    branchId: isBranchLocked ? lockedBranchId : "",
    ingredientId: "",
    receivedDate: formatTodayVnYmd(),
    quantity: "",
    unitCost: "",
    fundingSource: "BRANCH_FUND",
    paymentChannel: "CASH",
    note: "",
  });
  const [error, setError] = useState<UiActionError | null>(null);
  const qtyNum = Number(draft.quantity);
  const costNum = Number(draft.unitCost);
  const total = Number.isFinite(qtyNum) && Number.isFinite(costNum) && qtyNum > 0 && costNum > 0 ? Math.round(qtyNum * costNum) : 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validation = validateReceiptFields(draft, isBranchLocked, lockedBranchId);
    if (validation) { setError(validation); return; }
    const outcome = await onSubmit({
      branch_id: Number(isBranchLocked ? lockedBranchId : draft.branchId),
      ingredient_id: Number(draft.ingredientId),
      received_date: draft.receivedDate,
      quantity_received: qtyNum,
      unit_cost_vnd: costNum,
      funding_source: draft.fundingSource,
      payment_channel: draft.paymentChannel,
      note: draft.note.trim() || null,
    });
    if (!outcome.ok) { setError(outcome.error); return; }
    setDraft((prev) => ({ ...prev, ingredientId: "", quantity: "", unitCost: "", note: "" }));
    onSuccess();
  }

  return (
    <form noValidate className="ncg-card flex flex-col" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }} onSubmit={handleSubmit}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>Nhập kho nguyên liệu</h2>
      {error && <Alert variant="error" code={error.code} message={error.message} />}
      <ReceiptFields draft={draft} branches={branches} ingredients={ingredients} isAdmin={isAdmin} isBranchLocked={isBranchLocked} lockedBranchId={lockedBranchId} onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))} />
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
        {qtyNum > 0 ? `${formatQty(qtyNum)} × ${formatVnd(costNum || 0)} = ` : ""}<strong>{formatVnd(total)}</strong>
      </p>
      <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">Lưu phiếu nhập</Button>
    </form>
  );
}
