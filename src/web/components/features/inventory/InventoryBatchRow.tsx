"use client";

import type { InventoryBatchItem } from "@/api/inventory";
import { Badge } from "@/components/ui/Badge";
import { MoneyText } from "@/components/ui/MoneyText";
import { formatIsoDateVn, formatYmdVn } from "@/lib/date-vn";
import { expiryStatusMeta, formatDaysRemaining } from "@/components/features/inventory/inventory-utils";

export interface InventoryBatchRowProps {
  batch: InventoryBatchItem;
  showCost: boolean;
}

/** Một dòng lô tồn kho FEFO trong bảng `SCR-04`. */
export function InventoryBatchRow({ batch, showCost }: InventoryBatchRowProps) {
  const status = expiryStatusMeta(batch.expiry_status);
  const remainingLabel =
    batch.expiry_status === "DA_QUA_HAN"
      ? "Đã quá hạn"
      : formatDaysRemaining(batch.days_remaining);

  return (
    <tr
      data-testid={`inventory-row-${batch.batch_code}`}
      style={{ borderBottom: "1px solid var(--color-border)" }}
    >
      <td className="py-3 pr-4 font-medium ncg-num">{batch.batch_code}</td>
      <td className="py-3 pr-4">{batch.branch_name ?? batch.branch_code ?? "—"}</td>
      <td className="py-3 pr-4">{batch.product_name ?? "—"}</td>
      <td className="py-3 pr-4 ncg-num">{formatYmdVn(batch.cooked_date)}</td>
      <td className="py-3 pr-4 ncg-num">{formatIsoDateVn(batch.expires_at)}</td>
      <td className="py-3 pr-4 ncg-num">{remainingLabel}</td>
      <td className="py-3 pr-4 ncg-num">{batch.initial_quantity}</td>
      <td className="py-3 pr-4 ncg-num font-semibold">{batch.remaining_quantity}</td>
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
}

export default InventoryBatchRow;
