"use client";

import type {
  MarketingExpenseItem,
  MarketingExpenseSummary,
} from "@/api/marketing-expenses";
import { MoneyText } from "@/components/ui/MoneyText";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import {
  MARKETING_CATEGORY_LABEL,
  MARKETING_FUNDING_LABEL,
  PAYMENT_CHANNEL_LABEL,
  formatDateVn,
} from "@/components/features/marketing-expenses/marketing-expense-utils";

export interface MarketingExpenseTableProps {
  items: MarketingExpenseItem[];
  meta: PaginationMeta;
  summary: MarketingExpenseSummary;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  canCreate: boolean;
  onRetry: () => void;
  onPageChange: (nextPage: number) => void;
  onCreateClick: () => void;
}

function getAllocatedAmount(item: MarketingExpenseItem, code: string): number {
  const match = item.allocations?.find((a) => a.branch_code === code);
  return match ? Number(match.allocated_amount_vnd ?? 0) : 0;
}

export function MarketingExpenseTable({
  items,
  meta,
  summary,
  loading,
  error,
  canCreate,
  onRetry,
  onPageChange,
  onCreateClick,
}: MarketingExpenseTableProps) {
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-lg)" }}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div
          className="ncg-card flex flex-col"
          style={{ padding: "var(--space-lg)", gap: "var(--space-xs)" }}
        >
          <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
            Tổng chi phí marketing trong kỳ
          </span>
          <span className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
            <MoneyText amountVnd={summary.total_amount_vnd} />
          </span>
        </div>
        {summary.by_branch.map((row) => (
          <div
            key={row.branch_code}
            className="ncg-card flex flex-col"
            style={{ padding: "var(--space-lg)", gap: "var(--space-xs)" }}
          >
            <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
              Phân bổ chi nhánh {row.branch_code}
            </span>
            <span className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
              <MoneyText amountVnd={row.allocated_vnd} />
            </span>
          </div>
        ))}
      </div>

      <StateView
        isLoading={loading}
        error={error}
        isEmpty={items.length === 0}
        onRetry={onRetry}
        emptyTitle="Chưa có chi phí marketing nào trong kỳ"
        emptyDescription="Chọn khoảng thời gian khác hoặc ghi nhận khoản chi marketing mới."
        emptyActionLabel={canCreate ? "+ Ghi nhận chi phí" : undefined}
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
                <th className="p-2">Ngày chi</th>
                <th className="p-2">Hạng mục</th>
                <th className="p-2 text-right">Tổng tiền</th>
                <th className="p-2 text-right">Phân bổ SG</th>
                <th className="p-2 text-right">Phân bổ BL</th>
                <th className="p-2">Nguồn / Kênh</th>
                <th className="p-2">Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="p-2">{formatDateVn(item.expense_date)}</td>
                  <td className="p-2">
                    {MARKETING_CATEGORY_LABEL[item.category] ?? item.category}
                  </td>
                  <td className="p-2 text-right font-medium">
                    <MoneyText amountVnd={item.total_amount_vnd} />
                  </td>
                  <td className="p-2 text-right">
                    <MoneyText amountVnd={getAllocatedAmount(item, "SG")} />
                  </td>
                  <td className="p-2 text-right">
                    <MoneyText amountVnd={getAllocatedAmount(item, "BL")} />
                  </td>
                  <td className="p-2">
                    <div>
                      {MARKETING_FUNDING_LABEL[item.funding_source] ?? item.funding_source}
                    </div>
                    <div style={{ color: "var(--color-text-muted)", fontSize: "12px" }}>
                      {PAYMENT_CHANNEL_LABEL[item.payment_channel] ?? item.payment_channel}
                    </div>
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

export default MarketingExpenseTable;
