"use client";

import { useState, type FormEvent } from "react";

import type { AdjustStockInput, IngredientItem, IngredientStockRow } from "@/api/ingredients";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { formatQty } from "@/components/features/ingredients/IngredientTables";
import type { UiActionError } from "@/lib/api-error";

export interface IngredientAdjustFormProps {
  stock: IngredientStockRow[];
  ingredients: IngredientItem[];
  isBranchLocked: boolean;
  lockedBranchId: string;
  submitting: boolean;
  onSubmit: (payload: AdjustStockInput) => Promise<{ ok: true; data: unknown } | { ok: false; error: UiActionError }>;
  onSuccess: () => void;
}

function validateAdjustFields({
  effectiveBranch, ingredientId, actual, reason,
}: { effectiveBranch: string; ingredientId: string; actual: string; reason: string }): UiActionError | null {
  if (!effectiveBranch || !ingredientId || actual === "") {
    return { code: "VAL-001", message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu." };
  }
  const actualNum = Number(actual);
  if (!Number.isFinite(actualNum) || actualNum < 0) {
    return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." };
  }
  if (!reason.trim()) {
    return { code: "BIZ-010", message: "Vui lòng nhập lý do để lưu vào nhật ký đối chiếu." };
  }
  return null;
}

/** Form kiểm kê điều chỉnh tồn nguyên liệu (SCR-19). */
export function IngredientAdjustForm({
  stock, ingredients, isBranchLocked, lockedBranchId, submitting, onSubmit, onSuccess,
}: IngredientAdjustFormProps) {
  const [branchId, setBranchId] = useState(isBranchLocked ? lockedBranchId : "");
  const [ingredientId, setIngredientId] = useState("");
  const [actual, setActual] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<UiActionError | null>(null);

  const effectiveBranch = isBranchLocked ? lockedBranchId : branchId;
  const currentRow = stock.find(
    (row) => String(row.branch_id) === effectiveBranch && String(row.ingredient_id) === ingredientId,
  );
  const currentQty = currentRow?.on_hand ?? 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validation = validateAdjustFields({ effectiveBranch, ingredientId, actual, reason });
    if (validation) {
      setError(validation);
      return;
    }
    const outcome = await onSubmit({
      branch_id: Number(effectiveBranch),
      ingredient_id: Number(ingredientId),
      actual_quantity: Number(actual),
      reason: reason.trim(),
    });
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    setIngredientId(""); setActual(""); setReason("");
    onSuccess();
  }

  return (
    <form className="ncg-card flex flex-col" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }} onSubmit={handleSubmit}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>Kiểm kê điều chỉnh tồn kho</h2>
      {error && <Alert variant="error" code={error.code} message={error.message} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!isBranchLocked && (
          <Select id="adj-branch" label="Chi nhánh" requiredMark value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            <option value="">Chọn chi nhánh...</option>
            {Array.from(new Map(stock.map((s) => [s.branch_id, s.branch_name])).entries()).map(([id, name]) => (
              <option key={id} value={String(id)}>{name}</option>
            ))}
          </Select>
        )}
        <Select id="adj-ingredient" label="Nguyên liệu" requiredMark value={ingredientId} onChange={(e) => setIngredientId(e.target.value)}>
          <option value="">Chọn nguyên liệu...</option>
          {ingredients.filter((i) => i.is_active).map((i) => (
            <option key={i.id} value={String(i.id)}>{i.name}</option>
          ))}
        </Select>
        <Input id="adj-actual" label="Số lượng thực tế" requiredMark type="number" min={0} step="any" inputMode="decimal" value={actual} onChange={(e) => setActual(e.target.value)} />
        <Input id="adj-reason" label="Lý do điều chỉnh" requiredMark value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: hao hụt đong đếm định kỳ" />
      </div>
      {currentRow && (
        <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
          Tồn hiện tại: <strong>{formatQty(currentQty)} {currentRow.unit}</strong>
          {actual !== "" && Number.isFinite(Number(actual)) ? ` · Chênh lệch: ${formatQty(Number(actual) - currentQty)} ${currentRow.unit}` : ""}
        </p>
      )}
      <Button type="submit" variant="secondary" loading={submitting} loadingText="Đang lưu...">Lưu điều chỉnh</Button>
    </form>
  );
}
