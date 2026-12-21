"use client";

import type { OrderDetail } from "@/api/orders";
import { getOrderStatusLabel } from "@/components/ui/Badge";
import { formatDateTimeVn } from "@/components/features/orders/order-utils";

export interface PrepStatusHistoryProps {
  histories: OrderDetail["status_histories"];
}

/** Danh sách lịch sử chuyển trạng thái đơn hàng (`SCR-07` Khối B). */
export function PrepStatusHistory({ histories }: PrepStatusHistoryProps) {
  return (
    <div>
      <h3 className="mb-2 font-semibold" style={{ fontSize: "var(--text-body)" }}>
        Lịch sử trạng thái
      </h3>
      <ul className="flex flex-col" style={{ gap: "var(--space-md)" }}>
        {histories.map((history) => (
          <li
            key={String(history.id)}
            style={{
              borderBottom: "1px solid var(--color-border)",
              paddingBottom: "var(--space-sm)",
            }}
          >
            <p className="font-medium">
              {history.from_status
                ? `${getOrderStatusLabel(history.from_status)} → `
                : ""}
              {getOrderStatusLabel(history.to_status)}
            </p>
            <p
              style={{
                color: "var(--color-text-muted)",
                fontSize: "var(--text-caption)",
              }}
            >
              {history.changed_by_name ?? "Hệ thống"} ·{" "}
              {formatDateTimeVn(history.changed_at)}
              {history.reason ? ` · ${history.reason}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PrepStatusHistory;
