"use client";

import Link from "next/link";
import { useState } from "react";

import type { CustomerDetailResponse } from "@/api/customers";
import { Badge, OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/Badge";
import { CustomerCareHistoryList } from "@/components/features/care-reminders/CustomerCareHistoryList";
import {
  formatCustomerDate,
  formatVndText,
  getLoyaltyEventLabel,
} from "@/components/features/customers/customer-utils";

type TabKey = "orders" | "loyalty" | "care";

export interface CustomerProfileTabsProps {
  detail: CustomerDetailResponse;
}

function OrdersTab({ detail }: CustomerProfileTabsProps) {
  if (detail.recent_orders.length === 0) {
    return (
      <p style={{ color: "var(--color-text-muted)" }}>
        Khách chưa có đơn hàng nào. Bấm "+ Tạo đơn mới" phía trên để lên đơn đầu tiên.
      </p>
    );
  }
  return (
    <ul className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      {detail.recent_orders.map((ord) => (
        <li
          key={String(ord.id)}
          className="flex flex-wrap items-center justify-between gap-2 rounded-md p-3"
          style={{ border: "1px solid var(--color-border)", fontSize: "var(--text-caption)" }}
        >
          <div>
            <Link
              href={`/don-hang/${ord.id}`}
              className="font-semibold underline"
              style={{ color: "var(--color-primary)" }}
            >
              {ord.order_code}
            </Link>
            <p style={{ color: "var(--color-text-muted)" }}>
              {formatCustomerDate(ord.created_at)} · {ord.branch_name ?? "—"} · {ord.total_quantity} hũ ·{" "}
              <strong className="ncg-num">{formatVndText(ord.total_payable_vnd)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            <OrderStatusBadge status={ord.status} />
            <PaymentStatusBadge status={ord.payment_status} />
            {ord.is_historical && <Badge label="Đơn lịch sử" tone="neutral" />}
          </div>
        </li>
      ))}
    </ul>
  );
}

function LoyaltyTab({ detail }: CustomerProfileTabsProps) {
  if (detail.loyalty_ledgers.length === 0) {
    return (
      <p style={{ color: "var(--color-text-muted)" }}>
        Chưa có bút toán thẻ tích điểm nào cho khách này.
      </p>
    );
  }
  return (
    <ul className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      {detail.loyalty_ledgers.map((led) => (
        <li
          key={String(led.id)}
          className="flex flex-wrap items-center justify-between gap-2 rounded-md p-3"
          style={{ border: "1px solid var(--color-border)", fontSize: "var(--text-caption)" }}
        >
          <div>
            <p className="font-medium">
              {getLoyaltyEventLabel(led.event_type)} ({led.delta_stamps > 0 ? `+${led.delta_stamps}` : led.delta_stamps} lần)
            </p>
            <p style={{ color: "var(--color-text-muted)" }}>
              {formatCustomerDate(led.created_at)} · Người ghi: {led.actor_name ?? "—"}
              {led.order_code ? ` · Đơn ${led.order_code}` : ""}
            </p>
            {led.note && <p>Ghi chú: {led.note}</p>}
          </div>
          <Badge
            label={led.delta_stamps > 0 ? `+${led.delta_stamps}` : String(led.delta_stamps)}
            tone={led.delta_stamps > 0 ? "success" : "warning"}
          />
        </li>
      ))}
    </ul>
  );
}

export function CustomerProfileTabs({ detail }: CustomerProfileTabsProps) {
  const [tab, setTab] = useState<TabKey>("orders");

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "orders", label: `Đơn hàng (${detail.recent_orders.length})` },
    { key: "loyalty", label: `Thẻ tích điểm (${detail.loyalty_ledgers.length})` },
    { key: "care", label: `Lịch sử chăm sóc (${detail.recent_care_logs.length})` },
  ];

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
    >
      <div role="tablist" aria-label="Các tab hồ sơ khách" className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className="rounded-md font-medium"
              style={{
                paddingInline: "var(--space-lg)",
                paddingBlock: "var(--space-md)",
                minHeight: "44px",
                border: `1px solid ${active ? "var(--color-primary)" : "var(--color-border)"}`,
                backgroundColor: active ? "var(--color-primary)" : "var(--color-bg)",
                color: active ? "var(--color-bg)" : "var(--color-text)",
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "orders" && <OrdersTab detail={detail} />}
      {tab === "loyalty" && <LoyaltyTab detail={detail} />}
      {tab === "care" && (
        <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
          <CustomerCareHistoryList logs={detail.recent_care_logs} />
          <Link
            href={`/cham-soc-khach-hang/khach-hang/${detail.customer.id}`}
            className="underline font-medium"
            style={{ color: "var(--color-primary)", minHeight: "44px" }}
          >
            Mở trang ghi chú chăm sóc đầy đủ →
          </Link>
        </div>
      )}
    </section>
  );
}

export default CustomerProfileTabs;
