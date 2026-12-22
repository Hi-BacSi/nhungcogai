"use client";

import Link from "next/link";

import type { CareReminderItem } from "@/api/care-reminders";
import { CareReminderRow } from "@/components/features/care-reminders/CareReminderRow";
import {
  formatReminderDate,
  getCareReminderBadge,
} from "@/components/features/care-reminders/care-reminder-utils";
import { Badge } from "@/components/ui/Badge";

export interface CareReminderTableProps {
  items: CareReminderItem[];
  onViewHistory: (reminder: CareReminderItem) => void;
}

function CustomerCell({ item }: { item: CareReminderItem }) {
  return (
    <>
      <Link
        href={`/cham-soc-khach-hang/khach-hang/${item.customer_id}`}
        className="underline font-medium"
        style={{ color: "var(--color-text)" }}
      >
        {item.customer_name}
      </Link>
      <a
        href={`tel:${item.customer_phone}`}
        className="underline inline-flex items-center"
        style={{ color: "var(--color-primary)", minHeight: "44px" }}
      >
        {item.customer_phone}
      </a>
    </>
  );
}

function OrderCell({ item }: { item: CareReminderItem }) {
  if (!item.order_code || item.source_order_id == null) {
    return (
      <span
        className="block"
        style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
      >
        Nhắc chăm sóc ban đầu
      </span>
    );
  }
  return (
    <>
      <Link
        href={`/don-hang/${item.source_order_id}`}
        className="underline font-medium"
        style={{ color: "var(--color-primary)" }}
      >
        {item.order_code}
      </Link>
      <span
        className="block"
        style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
      >
        {item.paid_box_quantity} hộp · hẹn sau {item.reminder_days} ngày
      </span>
    </>
  );
}

/**
 * Hiển thị danh sách nhắc gọi khách mua lại (bảng trên màn hình lớn + thẻ gọn trên mobile).
 */
export function CareReminderTable({ items, onViewHistory }: CareReminderTableProps) {
  return (
    <>
      <div className="hidden md:block ncg-card overflow-x-auto">
        <table className="w-full border-collapse text-left" style={{ minWidth: "860px" }}>
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--color-border)",
                color: "var(--color-text-muted)",
                fontSize: "var(--text-caption)",
              }}
            >
              <th className="px-4 py-3 font-medium">Khách hàng &amp; SĐT</th>
              <th className="px-4 py-3 font-medium">Đơn gần nhất</th>
              <th className="px-4 py-3 font-medium">Hẹn gọi</th>
              <th className="px-4 py-3 font-medium">Chi nhánh</th>
              <th className="px-4 py-3 font-medium">Phụ trách</th>
              <th className="px-4 py-3 font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const badge = getCareReminderBadge(item);
              return (
                <tr
                  key={String(item.id)}
                  style={{
                    borderBottom: "1px solid var(--color-border)",
                    fontSize: "var(--text-body)",
                  }}
                >
                  <td className="px-4 py-3">
                    <CustomerCell item={item} />
                  </td>
                  <td className="px-4 py-3">
                    <OrderCell item={item} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="ncg-num font-medium">{formatReminderDate(item.due_date)}</div>
                    <div className="mt-1">
                      <Badge label={badge.label} tone={badge.tone} />
                    </div>
                  </td>
                  <td className="px-4 py-3">{item.branch_name ?? "—"}</td>
                  <td className="px-4 py-3">{item.assigned_sale_name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <CareReminderRow item={item} onViewHistory={onViewHistory} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col md:hidden" style={{ gap: "var(--space-md)" }}>
        {items.map((item) => {
          const badge = getCareReminderBadge(item);
          return (
            <article
              key={String(item.id)}
              className="ncg-card flex flex-col"
              style={{ padding: "var(--space-lg)", gap: "var(--space-sm)" }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold" style={{ fontSize: "var(--text-body)" }}>
                    <CustomerCell item={item} />
                  </h3>
                </div>
                <Badge label={badge.label} tone={badge.tone} />
              </div>
              <p style={{ fontSize: "var(--text-caption)", color: "var(--color-text-muted)" }}>
                Hẹn gọi: <strong className="ncg-num">{formatReminderDate(item.due_date)}</strong> ·{" "}
                {item.branch_name ?? "—"} · Phụ trách: {item.assigned_sale_name ?? "—"}
              </p>
              <p style={{ fontSize: "var(--text-caption)", color: "var(--color-text-muted)" }}>
                Đơn gần nhất: <OrderCell item={item} />
              </p>
              <div style={{ marginTop: "var(--space-xs)" }}>
                <CareReminderRow item={item} onViewHistory={onViewHistory} />
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

export default CareReminderTable;