"use client";

import { useState, type FormEvent } from "react";

import type { AdjustStockInput, IngredientItem, IngredientStockRow } from "@/api/ingredients";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { formatQty } from "@/components/features/ingredients/IngredientTables";
import { IngredientSelectField } from "@/components/features/ingredients/IngredientSelectField";
import type { UiActionError } from "@/lib/api-error";

export interface IngredientAdjustFormProps {
  stock: IngredientStockRow[];
  ingredients: IngredientItem[];
  isAdmin?: boolean;
  isBranchLocked: boolean;
  lockedBranchId: string;
  submitting: boolean;
  onSubmit: (payload: AdjustStockInput) => Promise<{ ok: true; data: unknown } | { ok: false; error: UiActionError }>;
  onSuccess: () => void;
}

interface AdjustDraft {
  branchId: string;
  ingredientId: string;
  actual: string;
  reason: string;
}

function validateAdjustFields(effectiveBranch: string, draft: AdjustDraft): UiActionError | null {
  if (!effectiveBranch || !draft.ingredientId || draft.actual === "") {
    return { code: "VAL-001", message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu." };
  }
  const actualNum = Number(draft.actual);
  if (!Number.isFinite(actualNum) || actualNum < 0) {
    return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." };
  }
  if (!draft.reason.trim()) {
    return { code: "BIZ-010", message: "Vui lòng nhập lý do để lưu vào nhật ký đối chiếu." };
  }
  return null;
}

function AdjustFields({
  draft, stock, ingredients, isAdmin, isBranchLocked, onChange,
}: {
  draft: AdjustDraft;
  stock: IngredientStockRow[];
  ingredients: IngredientItem[];
  isAdmin: boolean;
  isBranchLocked: boolean;
  onChange: (patch: Partial<AdjustDraft>) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {!isBranchLocked && (
        <Select id="adj-branch" label="Chi nhánh" requiredMark value={draft.branchId} onChange={(e) => onChange({ branchId: e.target.value })}>
          <option value="">Chọn chi nhánh...</option>
          {Array.from(new Map(stock.map((s) => [s.branch_id, s.branch_name])).entries()).map(([id, name]) => (
            <option key={id} value={String(id)}>{name}</option>
          ))}
        </Select>
      )}
      <IngredientSelectField id="adj-ingredient" value={draft.ingredientId} ingredients={ingredients} isAdmin={isAdmin} onChange={(ingredientId) => onChange({ ingredientId })} />
      <Input id="adj-actual" label="Số lượng thực tế" requiredMark type="number" min={0} step="any" inputMode="decimal" value={draft.actual} onChange={(e) => onChange({ actual: e.target.value })} />
      <Input id="adj-reason" label="Lý do điều chỉnh" requiredMark value={draft.reason} onChange={(e) => onChange({ reason: e.target.value })} placeholder="VD: hao hụt đong đếm định kỳ" />
    </div>
  );
}

/** Form kiểm kê điều chỉnh tồn nguyên liệu (SCR-19). */
export function IngredientAdjustForm({
  stock, ingredients, isAdmin = false, isBranchLocked, lockedBranchId, submitting, onSubmit, onSuccess,
}: IngredientAdjustFormProps) {
  const [draft, setDraft] = useState<AdjustDraft>({
    branchId: isBranchLocked ? lockedBranchId : "",
    ingredientId: "",
    actual: "",
    reason: "",
  });
  const [error, setError] = useState<UiActionError | null>(null);
  const effectiveBranch = isBranchLocked ? lockedBranchId : draft.branchId;
  const currentRow = stock.find(
    (row) => String(row.branch_id) === effectiveBranch && String(row.ingredient_id) === draft.ingredientId,
  );
  const currentQty = currentRow?.on_hand ?? 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validation = validateAdjustFields(effectiveBranch, draft);
    if (validation) { setError(validation); return; }
    const outcome = await onSubmit({
      branch_id: Number(effectiveBranch),
      ingredient_id: Number(draft.ingredientId),
      actual_quantity: Number(draft.actual),
      reason: draft.reason.trim(),
    });
    if (!outcome.ok) { setError(outcome.error); return; }
    setDraft((prev) => ({ ...prev, ingredientId: "", actual: "", reason: "" }));
    onSuccess();
  }

  return (
    <form noValidate className="ncg-card flex flex-col" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }} onSubmit={handleSubmit}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>Kiểm kê điều chỉnh tồn kho</h2>
      {error && <Alert variant="error" code={error.code} message={error.message} />}
      <AdjustFields draft={draft} stock={stock} ingredients={ingredients} isAdmin={isAdmin} isBranchLocked={isBranchLocked} onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))} />
      {currentRow && (
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
          Tồn hiện tại: <strong>{formatQty(currentQty)} {currentRow.unit}</strong>
          {draft.actual !== "" && Number.isFinite(Number(draft.actual)) ? ` · Chênh lệch: ${formatQty(Number(draft.actual) - currentQty)} ${currentRow.unit}` : ""}
        </p>
      )}
      <Button type="submit" variant="secondary" loading={submitting} loadingText="Đang lưu...">Lưu điều chỉnh</Button>
    </form>
  );
}
