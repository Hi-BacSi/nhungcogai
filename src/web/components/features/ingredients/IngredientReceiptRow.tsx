"use client";

import type { IngredientReceiptItem } from "@/api/ingredients";
import {
  formatDate, formatQty, formatVnd, FUNDING_SOURCE_LABEL,
} from "@/components/features/ingredients/ingredient-table-utils";
import { IngredientReceiptRowActions } from "@/components/features/ingredients/IngredientReceiptRowActions";

export interface IngredientReceiptRowProps {
  receipt: IngredientReceiptItem;
  canWrite: boolean;
  onEdit?: (receipt: IngredientReceiptItem) => void;
  onDelete?: (receipt: IngredientReceiptItem) => void;
}

export function IngredientReceiptRow({
  receipt: r, canWrite, onEdit, onDelete,
}: IngredientReceiptRowProps) {
  return (
    <tr className="border-b last:border-b-0" style={{ borderColor: "var(--color-border)" }}>
      <td className="p-2 font-medium">{r.receipt_code}</td>
      <td className="p-2 whitespace-nowrap">{formatDate(r.received_date)}</td>
      <td className="p-2">{r.branch_name}</td>
      <td className="p-2">{r.ingredient_name}</td>
      <td className="p-2 text-right ncg-num">{formatQty(r.quantity_received)}</td>
      <td className="p-2 text-right ncg-num">{formatQty(r.remaining_quantity)}</td>
      <td className="p-2 text-right ncg-num">{formatVnd(r.unit_cost_vnd)}</td>
      <td className="p-2">{FUNDING_SOURCE_LABEL[r.funding_source] ?? r.funding_source}</td>
      <td className="p-2">{r.note ?? "—"}</td>
      {canWrite && (
        <td className="p-2 text-right">
          <IngredientReceiptRowActions receipt={r} onEdit={onEdit} onDelete={onDelete} />
        </td>
      )}
    </tr>
  );
}

export default IngredientReceiptRow;
