"use client";

import { useState, type FormEvent } from "react";

import type { BatchItem } from "@/api/batches";
import type { AuthBranchSummary } from "@/api/auth";
import type { ProductOption } from "@/api/products";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MoneyText } from "@/components/ui/MoneyText";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import type { BatchFilterParams, UiErrorState } from "@/hooks/use-batches";
import { formatIsoDateVn, formatYmdVn, fundingSourceLabel } from "./batch-utils";

const selectStyle: React.CSSProperties = {
  borderRadius: "var(--radius-control)",
  border: "1px solid var(--color-border)",
  backgroundColor: "var(--color-bg)",
  color: "var(--color-text)",
  paddingInline: "var(--space-lg)",
  paddingBlock: "var(--space-md)",
  fontSize: "16px",
};

export interface BatchHistoryTableProps {
  items: BatchItem[];
  meta: PaginationMeta;
  loading: boolean;
  error: UiErrorState | null;
  filters: BatchFilterParams;
  products: ProductOption[];
  branches: AuthBranchSummary[];
  onFilterChange: (patch: Partial<BatchFilterParams>) => void;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}

/** Lịch sử mẻ nấu gần đây, đủ 4 trạng thái giao diện và phân trang đọc từ `meta`. */
export function BatchHistoryTable({
  items,
  meta,
  loading,
  error,
  filters,
  products,
  branches,
  onFilterChange,
  onRetry,
  onPageChange,
}: BatchHistoryTableProps) {
  const [draftQ, setDraftQ] = useState(filters.q);
  const showBranchFilter = branches.length > 1;

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onFilterChange({ q: draftQ.trim(), page: 1 });
  }

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      aria-labelledby="batch-history-title"
    >
      <h2
        id="batch-history-title"
        className="font-semibold"
        style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
      >
        Lịch sử mẻ nấu gần đây
      </h2>

      <form
        onSubmit={handleSearch}
        className="grid items-end gap-3 md:grid-cols-2 xl:grid-cols-5"
      >
        <Input
          id="batch-filter-q"
          label="Tìm theo mã lô"
          placeholder="Ví dụ: SG-20261212"
          value={draftQ}
          onChange={(event) => setDraftQ(event.target.value)}
        />

        {showBranchFilter && (
          <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <label
              htmlFor="batch-filter-branch"
              className="font-medium"
              style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
            >
              Chi nhánh
            </label>
            <select
              id="batch-filter-branch"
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
        )}

        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <label
            htmlFor="batch-filter-product"
            className="font-medium"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            Sản phẩm
          </label>
          <select
            id="batch-filter-product"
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
          id="batch-filter-from"
          label="Từ ngày nấu"
          type="date"
          value={filters.from}
          onChange={(event) => onFilterChange({ from: event.target.value, page: 1 })}
        />
        <Input
          id="batch-filter-to"
          label="Đến ngày nấu"
          type="date"
          value={filters.to}
          onChange={(event) => onFilterChange({ to: event.target.value, page: 1 })}
        />

        <div className="flex items-end">
          <Button type="submit" variant="primary">
            Tìm kiếm
          </Button>
        </div>
      </form>

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={!loading && !error && items.length === 0}
        onRetry={onRetry}
        emptyTitle="Chưa có mẻ nấu nào trong khoảng thời gian này"
        emptyDescription="Ghi mẻ nấu mới ở khung phía trên hoặc nới rộng khoảng ngày để xem lịch sử cũ."
      >
        <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr
                  style={{
                    backgroundColor: "#fafaf9",
                    borderBottom: "1px solid var(--color-border)",
                    color: "var(--color-text-muted)",
                    fontSize: "var(--text-caption)",
                  }}
                >
                  <th className="py-3 pr-4">Mã lô</th>
                  <th className="py-3 pr-4">Chi nhánh</th>
                  <th className="py-3 pr-4">Sản phẩm</th>
                  <th className="py-3 pr-4">Ngày nấu</th>
                  <th className="py-3 pr-4">Hạn dùng</th>
                  <th className="py-3 pr-4">Nhập / Còn</th>
                  <th className="py-3 pr-4">Chi phí NL</th>
                  <th className="py-3 pr-4">Giá vốn/hộp</th>
                  <th className="py-3 pr-4">Nguồn chi</th>
                  <th className="py-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {items.map((batch) => (
                  <tr
                    key={String(batch.id)}
                    style={{ borderBottom: "1px solid var(--color-border)" }}
                  >
                    <td className="py-3 pr-4 font-medium ncg-num">{batch.batch_code}</td>
                    <td className="py-3 pr-4">{batch.branch_name ?? batch.branch_code ?? "—"}</td>
                    <td className="py-3 pr-4">{batch.product_name ?? "—"}</td>
                    <td className="py-3 pr-4 ncg-num">{formatYmdVn(batch.cooked_date)}</td>
                    <td className="py-3 pr-4 ncg-num">{formatIsoDateVn(batch.expires_at)}</td>
                    <td className="py-3 pr-4 ncg-num">
                      {batch.initial_quantity} / {batch.remaining_quantity}
                    </td>
                    <td className="py-3 pr-4">
                      <MoneyText amountVnd={batch.ingredient_cost_vnd} />
                    </td>
                    <td className="py-3 pr-4">
                      <MoneyText amountVnd={batch.unit_actual_cost_vnd} />
                    </td>
                    <td className="py-3 pr-4">
                      <Badge
                        label={fundingSourceLabel(batch.funding_source)}
                        tone={
                          batch.funding_source === "EXTERNAL_OUT_OF_POCKET"
                            ? "warning"
                            : "info"
                        }
                      />
                    </td>
                    <td className="py-3">{batch.purchase_note ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination meta={meta} disabled={loading} onPageChange={onPageChange} />
        </div>
      </StateView>
    </section>
  );
}

export default BatchHistoryTable;