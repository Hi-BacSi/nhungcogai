"use client";

import Link from "next/link";

import type { CareReminderRecentOrder } from "@/api/care-reminders";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { formatIsoDateVn } from "@/lib/date-vn";

export interface CareRecentOrdersListProps {
  orders: CareReminderRecentOrder[];
}

/**
 * Danh sách 5 đơn hoàn tất gần nhất của khách (trong modal SCR-15).
 */
export function CareRecentOrdersList({ orders }: CareRecentOrdersListProps) {
  if (orders.length === 0) {
    return (
      <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
        Khách chưa có đơn hoàn tất nào khác.
      </p>
    );
  }

  return (
    <ul className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      {orders.map((o) => (
        <li
          key={String(o.id)}
          className="flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2"
          style={{ border: "1px solid var(--color-border)", fontSize: "var(--text-caption)" }}
        >
          <div>
            <Link
              href={`/don-hang/${o.id}`}
              className="underline font-medium"
              style={{ color: "var(--color-primary)" }}
            >
              {o.order_code}
            </Link>{" "}
            · {o.paid_box_quantity} hộp trả tiền ({o.total_quantity} hộp xuất)
          </div>
          <div className="flex items-center gap-2">
            <span className="ncg-num" style={{ color: "var(--color-text-muted)" }}>
              {formatIsoDateVn(o.paid_at)}
            </span>
            <OrderStatusBadge status={o.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default CareRecentOrdersList;
