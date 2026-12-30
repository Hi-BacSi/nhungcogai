"use client";

import type { IngredientStockRow } from "@/api/ingredients";
import { formatQty } from "@/components/features/ingredients/ingredient-table-utils";

export interface IngredientStockTableProps {
  stock: IngredientStockRow[];
  branchLabel: (branchId: number) => string;
}

/** Bảng tồn nguyên liệu hiện tại theo chi nhánh. */
export function IngredientStockTable({ stock, branchLabel }: IngredientStockTableProps) {
  return (
    <div className="ncg-card overflow-x-auto" style={{ padding: "var(--space-xl)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)" }}>
      <h2 className="font-semibold" style={{ color: "var(--color-text)", marginBottom: "var(--space-md)" }}>
        Tồn nguyên liệu hiện tại
      </h2>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
            <th className="p-2">Chi nhánh</th>
            <th className="p-2">Nguyên liệu</th>
            <th className="p-2">ĐVT</th>
            <th className="p-2 text-right">Tồn hiện tại</th>
            <th className="p-2 text-right">Số lô còn hàng</th>
          </tr>
        </thead>
        <tbody>
          {stock.map((row) => (
            <tr key={`${row.branch_id}-${row.ingredient_id}`} className="border-b last:border-b-0" style={{ borderColor: "var(--color-border)" }}>
              <td className="p-2">{branchLabel(row.branch_id)}</td>
              <td className="p-2 font-medium">{row.ingredient_name}</td>
              <td className="p-2">{row.unit}</td>
              <td className="p-2 text-right ncg-num">{formatQty(row.on_hand)} {row.unit}</td>
              <td className="p-2 text-right ncg-num">{row.lots.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default IngredientStockTable;
