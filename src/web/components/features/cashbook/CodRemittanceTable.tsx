"use client";

import type { CodRemittance } from "@/api/cashbook";
import {
  PAYMENT_CHANNEL_LABEL,
  formatDateTime,
  formatSignedVnd,
  formatVnd,
} from "@/components/features/cashbook/cashbook-utils";
import { Badge } from "@/components/ui/Badge";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";

export interface CodRemittanceTableProps {
  items: CodRemittance[];
  meta: PaginationMeta;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  isShipperOnly: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}

/** Bảng lịch sử phiếu nộp tiền thu hộ của Shipper/Admin. */
export function CodRemittanceTable({
  items,
  meta,
  loading,
  error,
  isShipperOnly,
  onRetry,
  onPageChange,
}: CodRemittanceTableProps) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
      <h3
        className="font-semibold"
        style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
      >
        {isShipperOnly ? "Lịch sử phiếu nộp tiền thu hộ của tôi" : "Lịch sử phiếu nộp tiền thu hộ"}
      </h3>

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={items.length === 0}
        onRetry={onRetry}
        emptyTitle="Chưa có phiếu nộp tiền thu hộ nào trong khoảng thời gian đã chọn"
        emptyDescription="Khi bạn hoàn tất nộp tiền thu hộ, phiếu sẽ hiển thị tại đây."
      >
        <div
          className="ncg-card overflow-x-auto"
          style={{
            padding: "var(--space-xl)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-card)",
            backgroundColor: "var(--color-bg)",
          }}
        >
          <table className="w-full text-left text-sm" style={{ fontSize: "var(--text-body)" }}>
            <thead>
              <tr
                className="border-b"
                style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}
              >
                <th className="p-2">Thời gian nộp</th>
                <th className="p-2">Nhân viên giao hàng</th>
                <th className="p-2">Kênh</th>
                <th className="p-2 text-right">Tổng đã thu</th>
                <th className="p-2 text-right">Thực nộp</th>
                <th className="p-2 text-right">Chênh lệch</th>
                <th className="p-2">Ghi chú giải trình</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  <td className="p-2 whitespace-nowrap">{formatDateTime(item.remitted_at)}</td>
                  <td className="p-2">{item.shipper_name || `#${item.shipper_user_id}`}</td>
                  <td className="p-2">
                    <Badge
                      label={PAYMENT_CHANNEL_LABEL[item.payment_channel] ?? item.payment_channel}
                      tone={item.payment_channel === "CASH" ? "neutral" : "info"}
                    />
                  </td>
                  <td className="p-2 text-right ncg-num">{formatVnd(item.expected_amount_vnd)}</td>
                  <td className="p-2 text-right font-semibold ncg-num">
                    {formatVnd(item.remitted_amount_vnd)}
                  </td>
                  <td
                    className="p-2 text-right font-semibold ncg-num"
                    style={{
                      color:
                        item.variance_vnd === 0 ? "var(--color-success)" : "var(--color-error)",
                    }}
                  >
                    {item.variance_vnd === 0 ? "Khớp 0 đ" : formatSignedVnd(item.variance_vnd)}
                  </td>
                  <td className="p-2">{item.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination meta={meta} onPageChange={onPageChange} disabled={loading} />
        </div>
      </StateView>
    </div>
  );
}

export default CodRemittanceTable;
