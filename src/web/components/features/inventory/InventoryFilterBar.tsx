"use client";

import { useEffect, useState, type FormEvent } from "react";

import type { AuthBranchSummary } from "@/api/auth";
import type { ExpiryStatus } from "@/api/inventory";
import type { ProductOption } from "@/api/products";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { InventoryFilterParams } from "@/hooks/use-inventory";

const selectStyle: React.CSSProperties = {
  borderRadius: "var(--radius-control)",
  border: "1px solid var(--color-border)",
  backgroundColor: "var(--color-bg)",
  color: "var(--color-text)",
  paddingInline: "var(--space-lg)",
  paddingBlock: "var(--space-md)",
  fontSize: "16px",
};

const STATUS_CHIPS: Array<{ value: ExpiryStatus | ""; label: string }> = [
  { value: "", label: "Tất cả" },
  { value: "CON_HAN", label: "Còn hạn" },
  { value: "SAP_HET_HAN", label: "Sắp hết hạn" },
  { value: "DA_QUA_HAN", label: "Đã quá hạn" },
];

export interface InventoryFilterBarProps {
  filters: InventoryFilterParams;
  branches: AuthBranchSummary[];
  products: ProductOption[];
  /** `ADMIN`/`ACCOUNTANT` (phạm vi toàn hệ thống) mới được chọn nhiều chi nhánh. */
  canPickBranch: boolean;
  disabled?: boolean;
  onFilterChange: (patch: Partial<InventoryFilterParams>) => void;
  onReload: () => void;
}

/**
 * Thanh bộ lọc `SCR-04`: chi nhánh, sản phẩm, chip trạng thái hạn, tìm mã lô,
 * checkbox hiện lô đã hết hàng và nút Tải lại. Mọi thay đổi đặt lại `page: 1`.
 */
export function InventoryFilterBar({
  filters,
  branches,
  products,
  canPickBranch,
  disabled = false,
  onFilterChange,
  onReload,
}: InventoryFilterBarProps) {
  const [draftQ, setDraftQ] = useState(filters.q);

  useEffect(() => {
    setDraftQ(filters.q);
  }, [filters.q]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onFilterChange({ q: draftQ.trim(), page: 1 });
  }

  const lockedBranch = branches.length === 1 ? branches[0] : null;

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      aria-label="Bộ lọc tồn kho"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <form
          onSubmit={handleSearch}
          className="grid flex-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-4"
        >
          {canPickBranch ? (
            <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <label
                htmlFor="inventory-filter-branch"
                className="font-medium"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                Chi nhánh
              </label>
              <select
                id="inventory-filter-branch"
                className="ncg-touch-target"
                style={selectStyle}
                value={filters.branch_id}
                onChange={(event) =>
                  onFilterChange({ branch_id: event.target.value, page: 1 })
                }
              >
                <option value="">Tất cả chi nhánh</option>
                {branches.map((branch) => (
                  <option key={String(branch.id)} value={String(branch.id)}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <span
                className="font-medium"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                Chi nhánh
              </span>
              <p
                className="ncg-touch-target flex items-center px-3"
                data-testid="inventory-locked-branch"
                style={{
                  borderRadius: "var(--radius-control)",
                  border: "1px solid var(--color-border)",
                  backgroundColor: "#faf7f2",
                  color: "var(--color-text)",
                  fontSize: "var(--text-body)",
                }}
              >
                {lockedBranch ? lockedBranch.name : "Chi nhánh được phân công"}
              </p>
            </div>
          )}

          <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <label
              htmlFor="inventory-filter-product"
              className="font-medium"
              style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
            >
              Sản phẩm
            </label>
            <select
              id="inventory-filter-product"
              className="ncg-touch-target"
              style={selectStyle}
              value={filters.product_id}
              onChange={(event) =>
                onFilterChange({ product_id: event.target.value, page: 1 })
              }
            >
              <option value="">Tất cả sản phẩm</option>
              {products.map((product) => (
                <option key={String(product.id)} value={String(product.id)}>
                  {product.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            id="inventory-filter-q"
            label="Tìm theo mã lô"
            placeholder="Ví dụ: SG-20261212"
            value={draftQ}
            onChange={(event) => setDraftQ(event.target.value)}
          />

          <div className="flex items-end">
            <Button type="submit" variant="primary" disabled={disabled}>
              Tìm kiếm
            </Button>
          </div>
        </form>

        <Button variant="secondary" onClick={onReload} disabled={disabled}>
          Tải lại
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc trạng thái hạn dùng">
          {STATUS_CHIPS.map((chip) => {
            const active = filters.status === chip.value;
            return (
              <button
                key={chip.value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange({ status: chip.value, page: 1 })}
                className="ncg-touch-target px-3 text-sm font-medium"
                style={{
                  borderRadius: "9999px",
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

        <label
          htmlFor="inventory-include-empty"
          className="ncg-touch-target flex cursor-pointer items-center gap-2 text-sm"
          style={{ color: "var(--color-text)" }}
        >
          <input
            id="inventory-include-empty"
            type="checkbox"
            checked={filters.include_empty}
            onChange={(event) =>
              onFilterChange({ include_empty: event.target.checked, page: 1 })
            }
            className="h-4 w-4"
          />
          <span>Hiện cả lô đã hết hàng</span>
        </label>
      </div>
    </section>
  );
}

export default InventoryFilterBar;