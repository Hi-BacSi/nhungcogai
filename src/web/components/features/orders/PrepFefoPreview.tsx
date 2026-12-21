"use client";

import type { OrderDetail } from "@/api/orders";
import { Alert } from "@/components/ui/Alert";
import { formatDateTimeVn } from "@/components/features/orders/order-utils";

export interface PrepFefoPreviewProps {
  fefoPreview: NonNullable<OrderDetail["fefo_preview"]>;
}

/** Bảng đề xuất xuất lô FEFO gồm cả hộp tặng combo & tích điểm (`UC-14`). */
export function PrepFefoPreview({ fefoPreview }: PrepFefoPreviewProps) {
  return (
    <div className="overflow-x-auto">
      <p className="mb-2 font-medium">
        Đề xuất xuất lô FEFO (gồm cả hộp tặng combo &amp; tích điểm)
      </p>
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
            <th className="py-2 pr-3">Mã lô</th>
            <th className="py-2 pr-3">HSD</th>
            <th className="py-2 pr-3 text-right">Còn trong tủ</th>
            <th className="py-2 text-right">Số hũ xuất</th>
          </tr>
        </thead>
        <tbody>
          {fefoPreview.items.flatMap((item) =>
            item.batches.map((batch) => (
              <tr
                key={`${item.product_id}-${batch.batch_id}`}
                style={{ borderBottom: "1px solid var(--color-border)" }}
              >
                <td className="py-2 pr-3 font-medium">{batch.batch_code}</td>
                <td className="py-2 pr-3">{formatDateTimeVn(batch.expires_at)}</td>
                <td className="ncg-num py-2 pr-3 text-right">
                  {batch.remaining_quantity}
                </td>
                <td className="ncg-num py-2 text-right font-semibold">
                  {batch.take_quantity}
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
      {!fefoPreview.sufficient && (
        <div className="mt-3">
          <Alert
            variant="error"
            code="BIZ-004"
            message="Tồn khả dụng không đủ để xuất đơn này. Vui lòng kiểm tra lại tồn tủ hoặc nấu bù."
          />
        </div>
      )}
    </div>
  );
}

export default PrepFefoPreview;
