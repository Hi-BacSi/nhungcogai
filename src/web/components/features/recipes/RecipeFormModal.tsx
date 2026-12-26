"use client";

import { useState, type FormEvent } from "react";

import type { AuthBranchSummary } from "@/api/auth";
import type { IngredientItem } from "@/api/ingredients";
import type { ProductOption } from "@/api/products";
import type { CreateRecipeInput, RecipeItem, UpdateRecipeInput } from "@/api/recipes";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { UiActionError } from "@/lib/api-error";

interface DraftRow {
  ingredient_id: string;
  quantity_per_batch: string;
}

export interface RecipeFormModalProps {
  branches: AuthBranchSummary[];
  products: ProductOption[];
  ingredients: IngredientItem[];
  editing: RecipeItem | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: { id?: number; data: CreateRecipeInput | UpdateRecipeInput }) => Promise<
    { ok: true; data: unknown } | { ok: false; error: UiActionError }
  >;
  onSuccess: () => void;
}

function initRows(editing: RecipeItem | null): DraftRow[] {
  if (!editing?.items?.length) return [{ ingredient_id: "", quantity_per_batch: "" }];
  return editing.items.map((item) => ({
    ingredient_id: String(item.ingredient_id),
    quantity_per_batch: String(item.quantity_per_batch),
  }));
}

function validateRecipeDraft(
  editing: RecipeItem | null,
  branchId: string,
  productId: string,
  name: string,
  standardOutput: string,
  rows: DraftRow[],
): UiActionError | null {
  if ((!editing && (!branchId || !productId)) || !name.trim()) {
    return { code: "VAL-001", message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu." };
  }
  const std = Number(standardOutput);
  if (!Number.isInteger(std) || std <= 0) {
    return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." };
  }
  const seen = new Set<string>();
  for (const row of rows) {
    const qty = Number(row.quantity_per_batch);
    if (!row.ingredient_id || !Number.isFinite(qty) || qty <= 0) {
      return { code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." };
    }
    if (seen.has(row.ingredient_id)) {
      return {
        code: "BIZ-026",
        message: "Chưa có định mức hợp lệ cho chi nhánh và sản phẩm này, vui lòng khai báo định mức trước hoặc chọn nhập tay.",
      };
    }
    seen.add(row.ingredient_id);
  }
  return null;
}

function mapRows(rows: DraftRow[]) {
  return rows.map((row) => ({
    ingredient_id: Number(row.ingredient_id),
    quantity_per_batch: Number(row.quantity_per_batch),
  }));
}

function RecipeRowsEditor({
  rows,
  ingredients,
  onChange,
}: {
  rows: DraftRow[];
  ingredients: IngredientItem[];
  onChange: (next: DraftRow[]) => void;
}) {
  const updateRow = (index: number, patch: Partial<DraftRow>) => {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <div className="flex items-center justify-between">
        <p className="font-medium" style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}>
          Dòng nguyên liệu (tiêu hao / 1 mẻ chuẩn)
        </p>
        <Button size="sm" variant="secondary" onClick={() => onChange([...rows, { ingredient_id: "", quantity_per_batch: "" }])}>
          + Thêm dòng
        </Button>
      </div>
      {rows.map((row, index) => (
        <div key={index} className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
          <Select id={`recipe-ing-${index}`} label="Nguyên liệu" value={row.ingredient_id} onChange={(e) => updateRow(index, { ingredient_id: e.target.value })}>
            <option value="">Chọn nguyên liệu...</option>
            {ingredients.map((ing) => (
              <option key={ing.id} value={String(ing.id)}>{ing.name} ({ing.unit})</option>
            ))}
          </Select>
          <Input id={`recipe-qty-${index}`} label="Lượng / mẻ" type="number" min={0.001} step="any" inputMode="decimal" value={row.quantity_per_batch} onChange={(e) => updateRow(index, { quantity_per_batch: e.target.value })} />
          <Button size="sm" variant="danger" disabled={rows.length <= 1} onClick={() => onChange(rows.filter((_, i) => i !== index))}>Xóa</Button>
        </div>
      ))}
    </div>
  );
}

function RecipeMetaFields({
  editing, branchId, productId, name, standardOutput, branches, products,
  onBranchChange, onProductChange, onNameChange, onStdChange,
}: {
  editing: RecipeItem | null; branchId: string; productId: string; name: string; standardOutput: string;
  branches: AuthBranchSummary[]; products: ProductOption[];
  onBranchChange: (v: string) => void; onProductChange: (v: string) => void;
  onNameChange: (v: string) => void; onStdChange: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Select id="recipe-branch" label="Chi nhánh" requiredMark value={branchId} disabled={Boolean(editing)} onChange={(e) => onBranchChange(e.target.value)}>
        <option value="">Chọn chi nhánh...</option>
        {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
      </Select>
      <Select id="recipe-product" label="Sản phẩm" requiredMark value={productId} disabled={Boolean(editing)} onChange={(e) => onProductChange(e.target.value)}>
        <option value="">Chọn sản phẩm...</option>
        {products.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
      </Select>
      <Input id="recipe-name" label="Tên định mức" requiredMark value={name} onChange={(e) => onNameChange(e.target.value)} placeholder="VD: Mẻ chuẩn 63 hũ" />
      <Input id="recipe-std-output" label="Số hộp chuẩn" requiredMark type="number" min={1} step={1} inputMode="numeric" value={standardOutput} onChange={(e) => onStdChange(e.target.value)} />
    </div>
  );
}

/** Modal thêm/sửa định mức công thức theo chi nhánh (SCR-20, chỉ ADMIN). */
export function RecipeFormModal({
  branches, products, ingredients, editing, submitting, onClose, onSubmit, onSuccess,
}: RecipeFormModalProps) {
  const [branchId, setBranchId] = useState(editing ? String(editing.branch_id) : "");
  const [productId, setProductId] = useState(editing ? String(editing.product_id) : "");
  const [name, setName] = useState(editing?.name ?? "");
  const [standardOutput, setStandardOutput] = useState(String(editing?.standard_output_quantity ?? 63));
  const [rows, setRows] = useState<DraftRow[]>(() => initRows(editing));
  const [error, setError] = useState<UiActionError | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validation = validateRecipeDraft(editing, branchId, productId, name, standardOutput, rows);
    if (validation) { setError(validation); return; }
    const baseData = { name: name.trim(), standard_output_quantity: Number(standardOutput), items: mapRows(rows) };
    const payload = editing
      ? { id: editing.id, data: baseData }
      : { data: { ...baseData, branch_id: Number(branchId), product_id: Number(productId) } };
    const outcome = await onSubmit(payload);
    if (!outcome.ok) { setError(outcome.error); return; }
    onSuccess();
  }

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgb(0 0 0 / 0.45)" }}>
      <form className="ncg-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-y-auto" style={{ padding: "var(--space-xl)", gap: "var(--space-lg)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-bg)", boxShadow: "var(--shadow-modal)" }} onSubmit={handleSubmit}>
        <h2 className="font-semibold" style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}>
          {editing ? "Sửa định mức công thức" : "Tạo định mức công thức"}
        </h2>
        {error && <Alert variant="error" code={error.code} message={error.message} />}
        <RecipeMetaFields editing={editing} branchId={branchId} productId={productId} name={name} standardOutput={standardOutput} branches={branches} products={products} onBranchChange={setBranchId} onProductChange={setProductId} onNameChange={setName} onStdChange={setStandardOutput} />
        <RecipeRowsEditor rows={rows} ingredients={ingredients} onChange={setRows} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">Lưu định mức</Button>
        </div>
      </form>
    </div>
  );
}

export default RecipeFormModal;
