"use client";

import type { FormEvent } from "react";

import type { ProductStatus } from "@/api/products";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const STATUS_CHIPS: Array<{ value: ProductStatus | ""; label: string }> = [
  { value: "", label: "Tất cả" },
  { value: "ACTIVE", label: "Đang bán" },
  { value: "DISCONTINUED", label: "Ngưng bán" },
];

export interface ProductFilterBarProps {
  draftQ: string;
  onDraftQChange: (value: string) => void;
  onApplySearch: () => void;
  status: ProductStatus | "";
  onSelectStatus: (status: ProductStatus | "") => void;
}

export function ProductFilterBar({
  draftQ,
  onDraftQChange,
  onApplySearch,
  status,
  onSelectStatus,
}: ProductFilterBarProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApplySearch();
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <div
        className="flex flex-wrap items-center"
        style={{ gap: "var(--space-sm)" }}
        role="group"
        aria-label="Lọc nhanh sản phẩm theo trạng thái"
      >
        {STATUS_CHIPS.map((chip) => {
          const active = status === chip.value;
          return (
            <button
              key={chip.value || "ALL"}
              type="button"
              onClick={() => onSelectStatus(chip.value)}
              className="rounded-full px-3 py-1 text-xs font-medium"
              style={{
                border: active
                  ? "1px solid var(--color-primary)"
                  : "1px solid var(--color-border)",
                backgroundColor: active ? "var(--color-primary)" : "var(--color-bg)",
                color: active ? "var(--color-bg)" : "var(--color-text)",
              }}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[240px] flex-1">
          <Input
            id="product-filter-q"
            label="Tìm theo tên sản phẩm"
            placeholder="Ví dụ: Sữa chua"
            value={draftQ}
            onChange={(e) => onDraftQChange(e.target.value)}
          />
        </div>
        <Button type="submit" variant="primary">
          Lọc
        </Button>
      </form>
    </div>
  );
}

export default ProductFilterBar;
