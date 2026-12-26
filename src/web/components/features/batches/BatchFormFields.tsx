"use client";

import type { AuthBranchSummary } from "@/api/auth";
import type { FundingSource, IngredientCostSource, RecipePreviewResponse } from "@/api/batches";
import type { ProductOption } from "@/api/products";
import { Input } from "@/components/ui/Input";
import { SELECT_BASE_STYLE, Select } from "@/components/ui/Select";
import { RecipePreviewTable } from "@/components/features/batches/RecipePreviewTable";

const FUNDING_OPTIONS: Array<{ value: FundingSource; label: string }> = [
  { value: "BRANCH_FUND", label: "Quỹ chi nhánh" },
  { value: "EXTERNAL_OUT_OF_POCKET", label: "Ứng tiền ngoài quỹ" },
];

function branchStatusLabel(status: string): string {
  if (status === "ACTIVE") return "";
  return status === "PAUSED" ? " — Tạm ngưng" : " — Chưa khai trương";
}

export interface BatchFormFieldsProps {
  isAdmin: boolean;
  ownBranch: AuthBranchSummary | null;
  branches: AuthBranchSummary[];
  products: ProductOption[];
  branchId: string;
  productId: string;
  cookedDate: string;
  quantityRaw: string;
  costSource: IngredientCostSource;
  costRaw: string;
  fundingSource: FundingSource;
  purchaseNote: string;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  maxCookedDate: string;
  preview: RecipePreviewResponse | null;
  previewLoading: boolean;
  previewError: { code?: string | null; message: string } | null;
  recipeQuantities: Record<number, string>;
  onBranchChange: (value: string) => void;
  onProductChange: (value: string) => void;
  onCookedDateChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onCostSourceChange: (value: IngredientCostSource) => void;
  onCostChange: (value: string) => void;
  onFundingSourceChange: (value: FundingSource) => void;
  onPurchaseNoteChange: (value: string) => void;
  onRecipeQuantityChange: (ingredientId: number, value: string) => void;
}

function BranchField({
  isAdmin, ownBranch, branches, branchId, fieldErrors, submitting, onBranchChange,
}: Pick<BatchFormFieldsProps, "isAdmin" | "ownBranch" | "branches" | "branchId" | "fieldErrors" | "submitting" | "onBranchChange">) {
  if (isAdmin) {
    return (
      <Select id="batch-branch-id" label="Chi nhánh" requiredMark error={fieldErrors.branch_id ?? null}
        value={branchId} disabled={submitting} onChange={(e) => onBranchChange(e.target.value)}>
        <option value="">— Chọn chi nhánh —</option>
        {branches.map((branch) => (
          <option key={String(branch.id)} value={String(branch.id)} disabled={branch.status !== "ACTIVE"}>
            {`${branch.name}${branchStatusLabel(branch.status)}`}
          </option>
        ))}
      </Select>
    );
  }
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      <label htmlFor="batch-branch-id" className="font-medium" style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}>
        Chi nhánh<span style={{ color: "var(--color-error)" }} aria-hidden="true"> *</span>
      </label>
      <input id="batch-branch-id" className="ncg-touch-target" style={SELECT_BASE_STYLE}
        value={ownBranch ? `${ownBranch.name} (khóa theo chi nhánh)` : "Chưa gán chi nhánh"} readOnly disabled />
      {fieldErrors.branch_id && (
        <p id="batch-branch-id-error" role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}>
          {fieldErrors.branch_id}
        </p>
      )}
    </div>
  );
}

function CostSourceFields({
  costSource, costRaw, fundingSource, fieldErrors, submitting,
  onCostChange, onFundingSourceChange,
}: Pick<BatchFormFieldsProps, "costSource" | "costRaw" | "fundingSource" | "fieldErrors" | "submitting" | "onCostChange" | "onFundingSourceChange">) {
  if (costSource === "RECIPE") {
    return (
      <div className="flex flex-col" style={{ gap: "var(--space-sm)", color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
        Nguồn chi: <strong>Kho nguyên liệu</strong> (không ghi lại sổ quỹ khi lưu mẻ).
      </div>
    );
  }
  return (
    <>
      <Input id="batch-ingredient-cost" label="Chi phí nguyên liệu (VND)" type="number" min={1} inputMode="numeric"
        requiredMark placeholder="Ví dụ: 250000" value={costRaw} disabled={submitting}
        error={fieldErrors.ingredient_cost_vnd ?? null} onChange={(e) => onCostChange(e.target.value)} />
      <Select id="batch-funding-source" label="Nguồn chi" value={fundingSource} disabled={submitting}
        onChange={(e) => onFundingSourceChange(e.target.value as FundingSource)}>
        {FUNDING_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
    </>
  );
}

function BatchMainFields(props: BatchFormFieldsProps) {
  const { costSource, fieldErrors, submitting } = props;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <BranchField {...props} />
      <Select id="batch-product-id" label="Sản phẩm" requiredMark error={fieldErrors.product_id ?? null}
        value={props.productId} disabled={submitting} onChange={(e) => props.onProductChange(e.target.value)}>
        <option value="">— Chọn sản phẩm —</option>
        {props.products.map((p) => (
          <option key={String(p.id)} value={String(p.id)}>{`${p.name} (hạn ${p.shelf_life_days} ngày)`}</option>
        ))}
      </Select>
      <Input id="batch-cooked-date" label="Ngày nấu" type="date" requiredMark max={props.maxCookedDate}
        value={props.cookedDate} disabled={submitting} error={fieldErrors.cooked_date ?? null}
        onChange={(e) => props.onCookedDateChange(e.target.value)} />
      <Input id="batch-initial-quantity" label="Số hộp thành phẩm" type="number" min={1} inputMode="numeric"
        requiredMark placeholder="Ví dụ: 64" value={props.quantityRaw} disabled={submitting}
        error={fieldErrors.initial_quantity ?? null} onChange={(e) => props.onQuantityChange(e.target.value)} />
      <Select id="batch-cost-source" label="Nguồn chi phí nguyên liệu" value={costSource} disabled={submitting}
        onChange={(e) => props.onCostSourceChange(e.target.value as IngredientCostSource)}>
        <option value="MANUAL">Nhập tay</option>
        <option value="RECIPE">Theo định mức kho</option>
      </Select>
      <CostSourceFields {...props} />
    </div>
  );
}

/** Cụm ô nhập của form ghi nhận mẻ nấu (`SCR-03`). */
export function BatchFormFields(props: BatchFormFieldsProps) {
  const { costSource, preview, previewLoading, previewError, recipeQuantities, fieldErrors, submitting } = props;
  return (
    <>
      <BatchMainFields {...props} />

      {costSource === "RECIPE" && (
        <RecipePreviewTable
          preview={preview}
          loading={previewLoading}
          error={previewError}
          quantities={recipeQuantities}
          disabled={submitting}
          onQuantityChange={props.onRecipeQuantityChange}
        />
      )}

      <Input id="batch-purchase-note" label="Nơi mua / Ghi chú" type="text" maxLength={500}
        placeholder="Ví dụ: Bách Hóa Xanh Nguyễn Đình Chiểu" value={props.purchaseNote} disabled={submitting}
        error={fieldErrors.purchase_note ?? null} onChange={(e) => props.onPurchaseNoteChange(e.target.value)} />
    </>
  );
}

export default BatchFormFields;
