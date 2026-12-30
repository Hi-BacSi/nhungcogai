"use client";

import type { IngredientReceiptItem } from "@/api/ingredients";
import { IngredientReceiptRow } from "@/components/features/ingredients/IngredientReceiptRow";

export {
  FUNDING_SOURCE_LABEL, PAYMENT_CHANNEL_LABEL, formatDate, formatQty, formatVnd,
} from "@/components/features/ingredients/ingredient-table-utils";
export { IngredientStockTable } from "@/components/features/ingredients/IngredientStockTable";

export interface IngredientReceiptsTableProps {
  receipts: IngredientReceiptItem[];
  canWrite?: boolean;
  onEdit?: (receipt: IngredientReceiptItem) => void;
  onDelete?: (receipt: IngredientReceiptItem) => void;
}

/** Bảng lịch sử phiếu nhập kho (lô FIFO). */
export function IngredientReceiptsTable({
  receipts, canWrite = false, onEdit, onDelete,
}: IngredientReceiptsTableProps) {
  return (
    <div className="ncg-card overflow-x-auto" style={{ padding: "var(--space-xl)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)", marginBottom: "var(--space-md)" }}>
        Lịch sử lô nhập kho (FIFO)
      </h2>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
            <th className="p-2">Mã phiếu</th>
            <th className="p-2">Ngày nhập</th>
            <th className="p-2">Chi nhánh</th>
            <th className="p-2">Nguyên liệu</th>
            <th className="p-2 text-right">SL nhập</th>
            <th className="p-2 text-right">Còn lại</th>
            <th className="p-2 text-right">Đơn giá</th>
            <th className="p-2">Nguồn tiền</th>
            <th className="p-2">Ghi chú</th>
            {canWrite && <th className="p-2 text-right">Thao tác</th>}
          </tr>
        </thead>
        <tbody>
          {receipts.map((r) => (
            <IngredientReceiptRow key={r.id} receipt={r} canWrite={canWrite} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
