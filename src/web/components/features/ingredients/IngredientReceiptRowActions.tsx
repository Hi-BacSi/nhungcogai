"use client";

import type { IngredientReceiptItem } from "@/api/ingredients";
import { Button } from "@/components/ui/Button";
import { getReceiptEditState } from "@/components/features/ingredients/receipt-edit-utils";

export interface IngredientReceiptRowActionsProps {
  receipt: IngredientReceiptItem;
  onEdit?: (receipt: IngredientReceiptItem) => void;
  onDelete?: (receipt: IngredientReceiptItem) => void;
}

export function IngredientReceiptRowActions({
  receipt, onEdit, onDelete,
}: IngredientReceiptRowActionsProps) {
  const state = getReceiptEditState(receipt);
  return (
    <div className="flex flex-col items-end gap-[8px]">
      {(state.isExpired || state.isUsed) && (
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {state.isExpired ? "Quá 60 phút — chỉ sửa Ghi chú" : `Đã xuất dùng ${state.usedQty}`}
        </span>
      )}
      <div className="flex items-center justify-end gap-[8px]">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="ncg-touch-target"
          onClick={() => onEdit?.(receipt)}
        >
          Sửa
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          className="ncg-touch-target"
          disabled={!state.canDelete}
          title={
            state.isExpired
              ? "Quá 60 phút — không thể xóa phiếu nhập"
              : state.isUsed
                ? "Lô đã phát sinh xuất dùng — không thể xóa"
                : "Xóa phiếu nhập kho"
          }
          onClick={() => onDelete?.(receipt)}
        >
          Xóa
        </Button>
      </div>
    </div>
  );
}

export default IngredientReceiptRowActions;
