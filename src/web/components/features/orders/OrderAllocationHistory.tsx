"use client";

import type { OrderDetail } from "@/api/orders";

import { formatDateTimeVn } from "@/components/features/orders/order-utils";

export interface OrderAllocationHistoryProps {
  allocations: OrderDetail["allocations"];
  status?: OrderDetail["status"];
}

/**
 * Khối C của `SCR-07`: lịch sử xuất/hoàn lô FEFO của đơn (`OUTBOUND` / `RETURN_RESTOCK`).
 */
export function OrderAllocationHistory({ allocations, status }: OrderAllocationHistoryProps) {
  const emptyMessage =
    status === "PREPARING"
      ? "Chưa xuất kho — bấm Xác nhận xuất FEFO"
      : "Chưa xuất kho — bấm Nhận soạn để giữ đơn";

  return (
    <section className="ncg-card overflow-x-auto" style={{ padding: "var(--space-xl)" }}>
      <h2 className="mb-3 font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
        Khối C: Lịch sử xuất lô FEFO
      </h2>
      {allocations.length === 0 ? (
        <p style={{ color: "var(--color-text-muted)" }}>{emptyMessage}</p>
      ) : (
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
              <th className="py-2 pr-3">Loại</th>
              <th className="py-2 pr-3 text-right">Số hũ</th>
              <th className="py-2">HSD</th>
            </tr>
          </thead>
          <tbody>
            {allocations.map((alloc) => (
              <tr key={String(alloc.id)} style={{ borderBottom: "1px solid var(--color-border)" }}>
                <td className="py-2 pr-3 font-medium">{alloc.batch_code}</td>
                <td className="py-2 pr-3">
                  {alloc.allocation_type === "RETURN_RESTOCK" ? "Hoàn về tủ" : "Xuất tủ"}
                </td>
                <td className="ncg-num py-2 pr-3 text-right font-semibold">{alloc.quantity}</td>
                <td
                  className="py-2"
                  style={{
                    color: "var(--color-text-muted)",
                    fontSize: "var(--text-caption)",
                  }}
                >
                  {formatDateTimeVn(alloc.expires_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default OrderAllocationHistory;
