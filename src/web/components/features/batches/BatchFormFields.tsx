"use client";

import type { ReactNode } from "react";

import type { AuthBranchSummary } from "@/api/auth";
import type { FundingSource } from "@/api/batches";
import type { ProductOption } from "@/api/products";
import { Input } from "@/components/ui/Input";

const FUNDING_OPTIONS: Array<{ value: FundingSource; label: string }> = [
  { value: "BRANCH_FUND", label: "Quỹ chi nhánh" },
  { value: "EXTERNAL_OUT_OF_POCKET", label: "Ứng tiền ngoài quỹ" },
];

export function FieldShell({
  id,
  label,
  requiredMark = false,
  error = null,
  children,
}: {
  id: string;
  label: string;
  requiredMark?: boolean;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      <label
        htmlFor={id}
        className="font-medium"
        style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
      >
        {label}
        {requiredMark && (
          <span style={{ color: "var(--color-error)" }} aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

export const selectStyle: React.CSSProperties = {
  borderRadius: "var(--radius-control)",
  border: "1px solid var(--color-border)",
  backgroundColor: "var(--color-bg)",
  color: "var(--color-text)",
  paddingInline: "var(--space-lg)",
  paddingBlock: "var(--space-md)",
  fontSize: "16px",
  width: "100%",
};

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
  costRaw: string;
  fundingSource: FundingSource;
  purchaseNote: string;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  maxCookedDate: string;
  onBranchChange: (value: string) => void;
  onProductChange: (value: string) => void;
  onCookedDateChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onCostChange: (value: string) => void;
  onFundingSourceChange: (value: FundingSource) => void;
  onPurchaseNoteChange: (value: string) => void;
}

/** Cụm ô nhập của form ghi nhận mẻ nấu (`SCR-03`). */
export function BatchFormFields({
  isAdmin,
  ownBranch,
  branches,
  products,
  branchId,
  productId,
  cookedDate,
  quantityRaw,
  costRaw,
  fundingSource,
  purchaseNote,
  fieldErrors,
  submitting,
  maxCookedDate,
  onBranchChange,
  onProductChange,
  onCookedDateChange,
  onQuantityChange,
  onCostChange,
  onFundingSourceChange,
  onPurchaseNoteChange,
}: BatchFormFieldsProps) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <FieldShell id="batch-branch-id" label="Chi nhánh" requiredMark error={fieldErrors.branch_id}>
          {isAdmin ? (
            <select
              id="batch-branch-id"
              className="ncg-touch-target"
              style={selectStyle}
              value={branchId}
              disabled={submitting}
              onChange={(event) => onBranchChange(event.target.value)}
            >
              <option value="">— Chọn chi nhánh —</option>
              {branches.map((branch) => (
                <option
                  key={String(branch.id)}
                  value={String(branch.id)}
                  disabled={branch.status !== "ACTIVE"}
                >
                  {`${branch.name}${branchStatusLabel(branch.status)}`}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="batch-branch-id"
              className="ncg-touch-target"
              style={selectStyle}
              value={
                ownBranch
                  ? `${ownBranch.name} (khóa theo chi nhánh)`
                  : "Chưa gán chi nhánh"
              }
              readOnly
              disabled
            />
          )}
        </FieldShell>

        <FieldShell id="batch-product-id" label="Sản phẩm" requiredMark error={fieldErrors.product_id}>
          <select
            id="batch-product-id"
            className="ncg-touch-target"
            style={selectStyle}
            value={productId}
            disabled={submitting}
            onChange={(event) => onProductChange(event.target.value)}
          >
            <option value="">— Chọn sản phẩm —</option>
            {products.map((product) => (
              <option key={String(product.id)} value={String(product.id)}>
                {`${product.name} (hạn ${product.shelf_life_days} ngày)`}
              </option>
            ))}
          </select>
        </FieldShell>

        <Input
          id="batch-cooked-date"
          label="Ngày nấu"
          type="date"
          requiredMark
          max={maxCookedDate}
          value={cookedDate}
          disabled={submitting}
          error={fieldErrors.cooked_date ?? null}
          onChange={(event) => onCookedDateChange(event.target.value)}
        />

        <Input
          id="batch-initial-quantity"
          label="Số hộp thành phẩm"
          type="number"
          min={1}
          inputMode="numeric"
          requiredMark
          placeholder="Ví dụ: 64"
          value={quantityRaw}
          disabled={submitting}
          error={fieldErrors.initial_quantity ?? null}
          onChange={(event) => onQuantityChange(event.target.value)}
        />

        <Input
          id="batch-ingredient-cost"
          label="Chi phí nguyên liệu (VND)"
          type="number"
          min={1}
          inputMode="numeric"
          requiredMark
          placeholder="Ví dụ: 250000"
          value={costRaw}
          disabled={submitting}
          error={fieldErrors.ingredient_cost_vnd ?? null}
          onChange={(event) => onCostChange(event.target.value)}
        />

        <FieldShell id="batch-funding-source" label="Nguồn chi">
          <select
            id="batch-funding-source"
            className="ncg-touch-target"
            style={selectStyle}
            value={fundingSource}
            disabled={submitting}
            onChange={(event) => onFundingSourceChange(event.target.value as FundingSource)}
          >
            {FUNDING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FieldShell>
      </div>

      <Input
        id="batch-purchase-note"
        label="Nơi mua / Ghi chú"
        type="text"
        maxLength={500}
        placeholder="Ví dụ: Bách Hóa Xanh Nguyễn Đình Chiểu"
        value={purchaseNote}
        disabled={submitting}
        error={fieldErrors.purchase_note ?? null}
        onChange={(event) => onPurchaseNoteChange(event.target.value)}
      />

      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
        Lưu ý: ở Bản đầu v1.0, hệ thống chỉ lưu nguồn chi để đối chiếu; kiểm tra số dư
        quỹ chi nhánh tự động sẽ mở ở Bản sau.
      </p>
    </>
  );
}

export default BatchFormFields;
