"use client";

import type { OperatingExpenseItem } from "@/api/operating-expenses";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MoneyText } from "@/components/ui/MoneyText";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import {
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_STATUS_META,
  FUNDING_SOURCE_LABEL,
  PAYMENT_CHANNEL_LABEL,
  formatDateVn,
} from "@/components/features/operating-expenses/operating-expense-utils";

export interface OperatingExpenseTableProps {
  items: OperatingExpenseItem[];
  meta: PaginationMeta;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  canReview: boolean;
  canCreate?: boolean;
  showBranchColumn: boolean;
  onRetry: () => void;
  onPageChange: (nextPage: number) => void;
  onApprove: (item: OperatingExpenseItem) => void;
  onReject: (item: OperatingExpenseItem) => void;
  onCreateClick?: () => void;
}

export function OperatingExpenseTable({
  items,
  meta,
  loading,
  error,
  canReview,
  canCreate = false,
  showBranchColumn,
  onRetry,
  onPageChange,
  onApprove,
  onReject,
  onCreateClick,
}: OperatingExpenseTableProps) {
  return (
    <StateView
      isLoading={loading}
      error={error}
      isEmpty={items.length === 0}
      onRetry={onRetry}
      emptyTitle="Chưa có phiếu chi vận hành nào trong kỳ"
      emptyDescription="Chọn khoảng thời gian khác hoặc lập phiếu chi vận hành mới."
      emptyActionLabel={canCreate ? "+ Tạo phiếu chi" : undefined}
      onEmptyAction={canCreate ? onCreateClick : undefined}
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
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-2">Mã</th>
              {showBranchColumn && <th className="p-2">Chi nhánh</th>}
              <th className="p-2">Ngày chi</th>
              <th className="p-2">Danh mục</th>
              <th className="p-2">Số tiền</th>
              <th className="p-2">Nguồn / Kênh</th>
              <th className="p-2">Trạng thái</th>
              <th className="p-2">Ghi chú / Lý do</th>
              {canReview && <th className="p-2">Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const statusMeta = EXPENSE_STATUS_META[item.status] ?? {
                label: item.status,
                tone: "neutral" as const,
              };
              const isPending = item.status === "PENDING_APPROVAL";
              return (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="p-2 font-medium">#{item.id}</td>
                  {showBranchColumn && (
                    <td className="p-2">{item.branch_name ?? item.branch_code ?? "—"}</td>
                  )}
                  <td className="p-2">{formatDateVn(item.expense_date)}</td>
                  <td className="p-2">{EXPENSE_CATEGORY_LABEL[item.category] ?? item.category}</td>
                  <td className="p-2">
                    <MoneyText amountVnd={item.amount_vnd} />
                  </td>
                  <td className="p-2">
                    <div>{FUNDING_SOURCE_LABEL[item.funding_source] ?? item.funding_source}</div>
                    <div style={{ color: "var(--color-text-muted)", fontSize: "12px" }}>
                      {PAYMENT_CHANNEL_LABEL[item.payment_channel] ?? item.payment_channel}
                    </div>
                  </td>
                  <td className="p-2">
                    <Badge label={statusMeta.label} tone={statusMeta.tone} />
                  </td>
                  <td className="p-2">
                    {item.note && <div>{item.note}</div>}
                    {item.rejection_reason && (
                      <div style={{ color: "var(--color-error)", fontSize: "12px" }}>
                        Lý do từ chối: {item.rejection_reason}
                      </div>
                    )}
                    {!item.note && !item.rejection_reason && "—"}
                  </td>
                  {canReview && (
                    <td className="p-2">
                      {isPending ? (
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="secondary" onClick={() => onApprove(item)}>
                            Duyệt
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => onReject(item)}>
                            Từ chối
                          </Button>
                        </div>
                      ) : (
                        <span style={{ color: "var(--color-text-muted)" }}>—</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination meta={meta} onPageChange={onPageChange} disabled={loading} />
      </div>
    </StateView>
  );
}

export default OperatingExpenseTable;
