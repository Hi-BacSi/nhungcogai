"use client";

import Link from "next/link";

import type { CustomerDetailResponse } from "@/api/customers";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  formatCustomerDate,
  formatVndText,
  getCareStatusLabel,
  getDeliveryMethodLabel,
  getSourceChannelLabel,
} from "@/components/features/customers/customer-utils";

export interface CustomerProfileHeaderProps {
  detail: CustomerDetailResponse;
  canEdit: boolean;
  isAdmin: boolean;
  onEdit: () => void;
  onAnonymize: () => void;
}

export function CustomerProfileHeader({
  detail,
  canEdit,
  isAdmin,
  onEdit,
  onAnonymize,
}: CustomerProfileHeaderProps) {
  const { customer, stats } = detail;
  const anonymized = Boolean(customer.is_anonymized);

  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-semibold" style={{ fontSize: "var(--text-heading-page)" }}>
            {customer.full_name}
          </h1>
          <p className="ncg-num" style={{ color: "var(--color-text-muted)" }}>
            {customer.phone ?? "Đã ẩn danh"} · {customer.primary_branch_name ?? "—"} · Phụ trách:{" "}
            {customer.care_owner_name ?? "—"}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {anonymized && <Badge label="Đã ẩn danh" tone="danger" />}
            <Badge
              label={getCareStatusLabel(customer.care_status)}
              tone={customer.care_status === "PAUSED" ? "warning" : "success"}
            />
            <Badge label={getSourceChannelLabel(customer.source_channel)} tone="info" />
            <Badge
              label={`Thẻ tích điểm ${customer.loyalty_stamp_count}/5`}
              tone={customer.loyalty_stamp_count >= 4 ? "success" : "primary"}
            />
            {customer.tags.map((tag) => (
              <Badge key={tag} label={tag} tone="neutral" />
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && !anonymized && (
            <Button variant="secondary" onClick={onEdit}>
              Sửa hồ sơ
            </Button>
          )}
          {!anonymized && customer.phone && (
            <Link
              href={`/don-hang/tao?phone=${encodeURIComponent(customer.phone)}`}
              className="inline-flex items-center justify-center rounded-md font-medium"
              style={{
                paddingInline: "var(--space-xl)",
                paddingBlock: "var(--space-lg)",
                minHeight: "44px",
                backgroundColor: "var(--color-primary)",
                color: "var(--color-bg)",
              }}
            >
              + Tạo đơn mới
            </Link>
          )}
          {isAdmin && !anonymized && (
            <Button variant="danger" onClick={onAnonymize}>
              Ẩn danh khách
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md p-3" style={{ border: "1px solid var(--color-border)" }}>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Tổng đơn hoàn tất</p>
          <p className="ncg-num font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
            {stats.total_completed_orders} đơn
          </p>
        </div>
        <div className="rounded-md p-3" style={{ border: "1px solid var(--color-border)" }}>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Tổng hộp đã mua</p>
          <p className="ncg-num font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
            {stats.total_boxes_purchased} hũ
          </p>
        </div>
        <div className="rounded-md p-3" style={{ border: "1px solid var(--color-border)" }}>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Tổng chi tiêu</p>
          <p className="ncg-num font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
            {formatVndText(stats.total_spent_vnd)}
          </p>
        </div>
        <div className="rounded-md p-3" style={{ border: "1px solid var(--color-border)" }}>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Mua gần nhất</p>
          <p className="ncg-num font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
            {formatCustomerDate(stats.last_order_at)}
          </p>
        </div>
      </div>

      <dl
        className="grid gap-3 sm:grid-cols-2"
        style={{ fontSize: "var(--text-body)", borderTop: "1px solid var(--color-border)", paddingTop: "var(--space-md)" }}
      >
        <div>
          <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Địa chỉ mặc định</dt>
          <dd>{customer.default_address || "Chưa cập nhật"}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Món / kênh mua quen</dt>
          <dd>
            {stats.favorite_product ?? "Chưa có"} · {getDeliveryMethodLabel(stats.preferred_delivery_method)}
          </dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Quyền Freeship đơn đầu</dt>
          <dd>
            {stats.freeship_eligible ? (
              <Badge label="Còn quyền Freeship đơn đầu" tone="success" />
            ) : (
              <Badge label="Đã dùng / Khách cũ" tone="neutral" />
            )}
          </dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>Ghi chú hồ sơ</dt>
          <dd>{customer.note || "Chưa có ghi chú"}</dd>
        </div>
      </dl>
    </section>
  );
}

export default CustomerProfileHeader;
