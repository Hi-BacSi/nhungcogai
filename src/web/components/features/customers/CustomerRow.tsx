"use client";

import Link from "next/link";

import type { CustomerDirectoryItem } from "@/api/customers";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  formatCustomerDate,
  formatVndText,
  getCareStatusLabel,
  getSourceChannelLabel,
} from "@/components/features/customers/customer-utils";

export interface CustomerRowProps {
  item: CustomerDirectoryItem;
  onEdit: (customer: CustomerDirectoryItem) => void;
  canEdit?: boolean;
}

function CustomerMetrics({ item }: { item: CustomerDirectoryItem }) {
  return (
    <div
      className="ncg-num flex flex-wrap gap-x-3 gap-y-1"
      style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
    >
      <span>{item.total_completed_orders ?? 0} đơn</span>
      <span>· {item.total_boxes_purchased ?? 0} hũ</span>
      <span>· {formatVndText(item.total_spent_vnd ?? 0)}</span>
      <span>· Gần nhất: {formatCustomerDate(item.last_order_at)}</span>
    </div>
  );
}

/** Cụm thao tác cho 1 dòng khách hàng (dùng chung desktop & mobile). */
export function CustomerRow({ item, onEdit, canEdit = true }: CustomerRowProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={`/khach-hang/${item.id}`}
        className="inline-flex items-center justify-center rounded-md font-medium"
        style={{
          paddingInline: "12px",
          paddingBlock: "8px",
          minHeight: "44px",
          fontSize: "var(--text-caption)",
          backgroundColor: "var(--color-primary)",
          color: "var(--color-bg)",
        }}
      >
        Hồ sơ 360°
      </Link>
      {canEdit && !item.is_anonymized && (
        <Button variant="secondary" size="sm" onClick={() => onEdit(item)}>
          Sửa hồ sơ
        </Button>
      )}
    </div>
  );
}

/** Thẻ gọn trên mobile cho 1 khách hàng. */
export function CustomerMobileCard({ item, onEdit, canEdit = true }: CustomerRowProps) {
  return (
    <article
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-lg)", gap: "var(--space-sm)" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link
            href={`/khach-hang/${item.id}`}
            className="font-semibold underline"
            style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
          >
            {item.full_name}
          </Link>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            {item.phone ?? "Đã ẩn danh"} · {item.primary_branch_name ?? "—"} ·{" "}
            {getSourceChannelLabel(item.source_channel)}
          </p>
        </div>
        <Badge
          label={getCareStatusLabel(item.care_status)}
          tone={item.care_status === "PAUSED" ? "warning" : "success"}
        />
      </div>
      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {item.tags.map((tag) => (
            <Badge key={tag} label={tag} tone="neutral" />
          ))}
        </div>
      )}
      <CustomerMetrics item={item} />
      <div style={{ marginTop: "var(--space-xs)" }}>
        <CustomerRow item={item} onEdit={onEdit} canEdit={canEdit} />
      </div>
    </article>
  );
}

export { CustomerMetrics };
export default CustomerRow;
