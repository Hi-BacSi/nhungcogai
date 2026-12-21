"use client";

import type { InventoryBatchItem } from "@/api/inventory";
import { Badge } from "@/components/ui/Badge";
import { MoneyText } from "@/components/ui/MoneyText";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import type { UiErrorState } from "@/hooks/use-inventory";
import {
  expiryStatusMeta,
  formatDaysRemaining,
  formatIsoDateVn,
  formatYmdVn,
} from "./inventory-utils";

export interface InventoryBatchTableProps {
  items: InventoryBatchItem[];
  meta: PaginationMeta;
  loading: boolean;
  error: UiErrorState | null;
  /** Chỉ `ADMIN`/`ACCOUNTANT`/`BRANCH_OPS` mới thấy cột Giá vốn; `SALE_CSKH` ẩn hoàn toàn. */
  showCost: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}

/**
 * Bảng chi tiết lô tồn kho FEFO (`SCR-04`) — đủ 4 UI states qua `StateView`,
 * phân trang đọc trực tiếp từ `meta` của API.
 */
export function InventoryBatchTable({
  items,
  meta,
  loading,
  error,
  showCost,
  onRetry,
  onPageChange,
}: InventoryBatchTableProps) {
  const isInitialLoading = loading && items.length === 0;
  const isRefetching = loading && items.length > 0;

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
      aria-labelledby="inventory-table-title"
      aria-busy={isRefetching}
    >
      <h2
        id="inventory-table-title"
        className="font-semibold"
        style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
      >
        Bảng chi tiết lô (Sắp xếp hạn dùng gần nhất trước)
      </h2>

      <StateView
        isLoading={isInitialLoading}
        error={error}
        isEmpty={!loading && !error && items.length === 0}
        onRetry={onRetry}
        emptyTitle="Tủ lạnh chưa có lô nào"
        emptyDescription="Hãy ghi nhận mẻ nấu mới hoặc bỏ tích lọc trạng thái."
      >
        <div
          className={`flex flex-col transition-opacity ${isRefetching ? "opacity-60" : "opacity-100"}`}
          style={{ gap: "var(--space-lg)" }}
        >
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
                  <th className="py-3 pr-4">Hết hạn</th>
                  <th className="py-3 pr-4">Còn lại</th>
                  <th className="py-3 pr-4">Nhập</th>
                  <th className="py-3 pr-4">Còn</th>
                  <th className="py-3 pr-4">Trạng thái</th>
                  {showCost && <th className="py-3">Giá vốn/hộp</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((batch) => {
                  const status = expiryStatusMeta(batch.expiry_status);
                  return (
                    <tr
                      key={String(batch.id)}
                      data-testid={`inventory-row-${batch.batch_code}`}
                      style={{ borderBottom: "1px solid var(--color-border)" }}
                    >
                      <td className="py-3 pr-4 font-medium ncg-num">{batch.batch_code}</td>
                      <td className="py-3 pr-4">
                        {batch.branch_name ?? batch.branch_code ?? "—"}
                      </td>
                      <td className="py-3 pr-4">{batch.product_name ?? "—"}</td>
                      <td className="py-3 pr-4 ncg-num">
                        {formatYmdVn(batch.cooked_date)}
                      </td>
                      <td className="py-3 pr-4 ncg-num">
                        {formatIsoDateVn(batch.expires_at)}
                      </td>
                      <td className="py-3 pr-4 ncg-num">
                        {batch.expiry_status === "DA_QUA_HAN"
                          ? "Đã quá hạn"
                          : formatDaysRemaining(batch.days_remaining)}
                      </td>
                      <td className="py-3 pr-4 ncg-num">{batch.initial_quantity}</td>
                      <td className="py-3 pr-4 ncg-num font-semibold">
                        {batch.remaining_quantity}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge label={status.label} tone={status.tone} />
                      </td>
                      {showCost && (
                        <td className="py-3">
                          <MoneyText amountVnd={batch.unit_actual_cost_vnd} />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination meta={meta} disabled={loading} onPageChange={onPageChange} />
        </div>
      </StateView>
    </section>
  );
}

export default InventoryBatchTable;