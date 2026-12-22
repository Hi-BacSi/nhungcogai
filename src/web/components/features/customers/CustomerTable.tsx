"use client";

import Link from "next/link";

import type { CustomerDirectoryItem } from "@/api/customers";
import { Badge } from "@/components/ui/Badge";
import { CustomerMobileCard, CustomerMetrics, CustomerRow } from "@/components/features/customers/CustomerRow";
import {
  getCareStatusLabel,
  getSourceChannelLabel,
} from "@/components/features/customers/customer-utils";

export interface CustomerTableProps {
  items: CustomerDirectoryItem[];
  onEdit: (customer: CustomerDirectoryItem) => void;
  canEditCustomer?: (customer: CustomerDirectoryItem) => boolean;
}

export function CustomerTable({ items, onEdit, canEditCustomer }: CustomerTableProps) {
  return (
    <>
      <div className="hidden md:block ncg-card overflow-x-auto">
        <table className="w-full border-collapse text-left" style={{ minWidth: "980px" }}>
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--color-border)",
                color: "var(--color-text-muted)",
                fontSize: "var(--text-caption)",
              }}
            >
              <th className="px-4 py-3 font-medium">Khách hàng &amp; SĐT</th>
              <th className="px-4 py-3 font-medium">Phân loại</th>
              <th className="px-4 py-3 font-medium">Đơn đã mua</th>
              <th className="px-4 py-3 font-medium">Chăm sóc</th>
              <th className="px-4 py-3 font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={String(item.id)}
                style={{ borderBottom: "1px solid var(--color-border)", fontSize: "var(--text-body)" }}
              >
                <td className="px-4 py-3">
                  <Link
                    href={`/khach-hang/${item.id}`}
                    className="font-medium underline"
                    style={{ color: "var(--color-text)" }}
                  >
                    {item.full_name}
                  </Link>
                  <p
                    className="ncg-num"
                    style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
                  >
                    {item.phone ?? "Đã ẩn danh"} · {item.primary_branch_name ?? "—"}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    <Badge label={getSourceChannelLabel(item.source_channel)} tone="info" />
                    {item.tags.map((tag) => (
                      <Badge key={tag} label={tag} tone="neutral" />
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <CustomerMetrics item={item} />
                </td>
                <td className="px-4 py-3">
                  <Badge
                    label={getCareStatusLabel(item.care_status)}
                    tone={item.care_status === "PAUSED" ? "warning" : "success"}
                  />
                  <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                    {item.care_owner_name ?? "—"} · Thẻ {item.loyalty_stamp_count}/5
                  </p>
                </td>
                <td className="px-4 py-3">
                  <CustomerRow
                    item={item}
                    onEdit={onEdit}
                    canEdit={canEditCustomer ? canEditCustomer(item) : true}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col md:hidden" style={{ gap: "var(--space-md)" }}>
        {items.map((item) => (
          <CustomerMobileCard
            key={String(item.id)}
            item={item}
            onEdit={onEdit}
            canEdit={canEditCustomer ? canEditCustomer(item) : true}
          />
        ))}
      </div>
    </>
  );
}

export default CustomerTable;
