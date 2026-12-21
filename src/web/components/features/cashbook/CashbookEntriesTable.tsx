"use client";

import type {
  CashbookDirection,
  CashbookEntry,
  CashbookSourceType,
  PaymentChannel,
} from "@/api/cashbook";
import {
  DIRECTION_LABEL,
  PAYMENT_CHANNEL_LABEL,
  PAYMENT_CHANNEL_OPTIONS,
  SOURCE_TYPE_LABEL,
  SOURCE_TYPE_OPTIONS,
  directionTone,
  formatDateTime,
  formatSignedVnd,
} from "@/components/features/cashbook/cashbook-utils";
import { Badge } from "@/components/ui/Badge";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { StateView } from "@/components/ui/StateView";

export interface CashbookEntriesTableProps {
  items: CashbookEntry[];
  meta: PaginationMeta;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  directionFilter: CashbookDirection | "";
  channelFilter: PaymentChannel | "";
  sourceFilter: CashbookSourceType | "";
  showBranchColumn: boolean;
  onDirectionChange: (val: CashbookDirection | "") => void;
  onChannelChange: (val: PaymentChannel | "") => void;
  onSourceChange: (val: CashbookSourceType | "") => void;
  onRetry: () => void;
  onPageChange: (nextPage: number) => void;
}

/**
 * Bảng dòng tiền trong kỳ + bộ lọc Thu/Chi, Kênh, Nguồn + phân trang đọc từ `meta`.
 * Kỳ rỗng hiển thị đúng thông điệp chuẩn `E2` / `TC-128`, không báo lỗi.
 */
export function CashbookEntriesTable({
  items,
  meta,
  loading,
  error,
  directionFilter,
  channelFilter,
  sourceFilter,
  showBranchColumn,
  onDirectionChange,
  onChannelChange,
  onSourceChange,
  onRetry,
  onPageChange,
}: CashbookEntriesTableProps) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[160px]">
          <Select
            id="cashbook-direction-filter"
            label="Loại giao dịch"
            value={directionFilter}
            onChange={(e) =>
              onDirectionChange(e.target.value as CashbookDirection | "")
            }
          >
            <option value="">Tất cả thu &amp; chi</option>
            <option value="IN">Thu</option>
            <option value="OUT">Chi</option>
          </Select>
        </div>

        <div className="min-w-[160px]">
          <Select
            id="cashbook-channel-filter"
            label="Kênh tiền"
            value={channelFilter}
            onChange={(e) => onChannelChange(e.target.value as PaymentChannel | "")}
          >
            <option value="">Tất cả kênh</option>
            {PAYMENT_CHANNEL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="min-w-[180px]">
          <Select
            id="cashbook-source-filter"
            label="Nguồn phát sinh"
            value={sourceFilter}
            onChange={(e) =>
              onSourceChange(e.target.value as CashbookSourceType | "")
            }
          >
            <option value="">Tất cả nguồn</option>
            {SOURCE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={items.length === 0}
        onRetry={onRetry}
        emptyTitle="Không có giao dịch trong khoảng thời gian đã chọn"
        emptyDescription="Hãy chọn khoảng ngày khác hoặc đặt lại bộ lọc để xem dòng tiền."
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
                <th className="p-2">Ngày</th>
                {showBranchColumn && <th className="p-2">Chi nhánh</th>}
                <th className="p-2">Loại</th>
                <th className="p-2">Kênh</th>
                <th className="p-2">Nguồn</th>
                <th className="p-2 text-right">Số tiền</th>
                <th className="p-2">Ghi chú</th>
                <th className="p-2">Người ghi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((entry) => (
                <tr
                  key={entry.id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  <td className="p-2 whitespace-nowrap">{formatDateTime(entry.occurred_at)}</td>
                  {showBranchColumn && (
                    <td className="p-2">{entry.branch_name ?? entry.branch_code ?? "—"}</td>
                  )}
                  <td className="p-2">
                    <Badge
                      label={DIRECTION_LABEL[entry.direction] ?? entry.direction}
                      tone={directionTone(entry.direction)}
                    />
                  </td>
                  <td className="p-2">
                    {PAYMENT_CHANNEL_LABEL[entry.payment_channel] ?? entry.payment_channel}
                  </td>
                  <td className="p-2">
                    {SOURCE_TYPE_LABEL[entry.source_type] ?? entry.source_type}
                    {entry.source_id != null ? ` #${entry.source_id}` : ""}
                  </td>
                  <td
                    className="p-2 text-right font-semibold ncg-num whitespace-nowrap"
                    style={{
                      color:
                        entry.direction === "IN"
                          ? "var(--color-success)"
                          : "var(--color-error)",
                    }}
                  >
                    {formatSignedVnd(entry.amount_vnd, entry.direction)}
                  </td>
                  <td className="p-2">{entry.note || "—"}</td>
                  <td className="p-2">{entry.created_by_name || "—"}</td>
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

export default CashbookEntriesTable;
