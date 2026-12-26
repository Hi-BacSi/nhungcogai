"use client";

import type { BatchItem, BatchIngredientSnapshot } from "@/api/batches";
import { formatIsoDateVn, formatYmdVn, fundingSourceLabel } from "@/components/features/batches/batch-utils";
import { Badge } from "@/components/ui/Badge";
import { MoneyText } from "@/components/ui/MoneyText";

function formatQty(value: number): string {
  return Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
}

/** Danh sách snapshot nguyên liệu/lô đã xuất FIFO của 1 mẻ nấu. */
export function BatchIngredientsDetail({
  ingredients,
}: {
  ingredients: BatchIngredientSnapshot[];
}) {
  if (!ingredients.length) {
    return (
      <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
        Mẻ nhập tay — không xuất kho nguyên liệu
      </span>
    );
  }
  return (
    <ul className="flex flex-col" style={{ gap: "4px", fontSize: "var(--text-caption)" }}>
      {ingredients.map((item, idx) => (
        <li key={`${item.ingredient_receipt_id ?? idx}-${idx}`} className="ncg-num">
          {item.ingredient_name ?? `#${item.ingredient_id}`}: {formatQty(item.quantity_used)}{" "}
          {item.unit ?? ""} · lô {item.receipt_code ?? "—"} ({item.received_date ? formatYmdVn(item.received_date) : "—"}) ·{" "}
          <MoneyText amountVnd={item.total_cost_vnd} />
        </li>
      ))}
    </ul>
  );
}

/** Thẻ chi tiết snapshot nguyên liệu & nguồn chi phí theo dòng mẻ nấu. */
export function BatchSnapshotDetail({ batch }: { batch: BatchItem }) {
  const isRecipe = batch.ingredient_cost_source === "RECIPE";
  return (
    <div className="flex flex-col" style={{ gap: "6px", minWidth: "220px" }}>
      <div className="flex items-center gap-2">
        <Badge label={isRecipe ? "Theo định mức kho" : "Nhập tay"} tone={isRecipe ? "info" : "neutral"} />
        <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
          {fundingSourceLabel(batch.funding_source)} · Hạn {formatIsoDateVn(batch.expires_at)}
        </span>
      </div>
      <BatchIngredientsDetail ingredients={batch.ingredients ?? []} />
    </div>
  );
}

export default BatchSnapshotDetail;
