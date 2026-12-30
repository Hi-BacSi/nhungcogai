"use client";

import type { OperatingExpenseItem } from "@/api/operating-expenses";
import { OperatingExpenseRowActions } from "@/components/features/operating-expenses/OperatingExpenseRowActions";
import {
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_STATUS_META,
  FUNDING_SOURCE_LABEL,
  PAYMENT_CHANNEL_LABEL,
  formatDateVn,
} from "@/components/features/operating-expenses/operating-expense-utils";
import { Badge } from "@/components/ui/Badge";
import { MoneyText } from "@/components/ui/MoneyText";

export interface OperatingExpenseRowProps {
  item: OperatingExpenseItem;
  showBranchColumn: boolean;
  canReview: boolean;
  isAdmin: boolean;
  onApprove: (item: OperatingExpenseItem) => void;
  onReject: (item: OperatingExpenseItem) => void;
  onEdit: (item: OperatingExpenseItem) => void;
  onDelete: (item: OperatingExpenseItem) => void;
}

export function OperatingExpenseRow({
  item, showBranchColumn, canReview, isAdmin, onApprove, onReject, onEdit, onDelete,
}: OperatingExpenseRowProps) {
  const statusMeta = EXPENSE_STATUS_META[item.status] ?? { label: item.status, tone: "neutral" as const };
  return (
    <tr className="border-b last:border-b-0">
      <td className="p-2 font-medium">#{item.id}</td>
      {showBranchColumn && <td className="p-2">{item.branch_name ?? item.branch_code ?? "—"}</td>}
      <td className="p-2">{formatDateVn(item.expense_date)}</td>
      <td className="p-2">{EXPENSE_CATEGORY_LABEL[item.category] ?? item.category}</td>
      <td className="p-2"><MoneyText amountVnd={item.amount_vnd} /></td>
      <td className="p-2">
        <div>{FUNDING_SOURCE_LABEL[item.funding_source] ?? item.funding_source}</div>
        <div style={{ color: "var(--color-text-muted)", fontSize: "12px" }}>
          {PAYMENT_CHANNEL_LABEL[item.payment_channel] ?? item.payment_channel}
        </div>
      </td>
      <td className="p-2"><Badge label={statusMeta.label} tone={statusMeta.tone} /></td>
      <td className="p-2">
        {item.note && <div>{item.note}</div>}
        {item.rejection_reason && (
          <div style={{ color: "var(--color-error)", fontSize: "12px" }}>Lý do từ chối: {item.rejection_reason}</div>
        )}
        {!item.note && !item.rejection_reason && "—"}
      </td>
      {(canReview || isAdmin) && (
        <td className="p-2">
          <OperatingExpenseRowActions item={item} canReview={canReview} isAdmin={isAdmin}
            onApprove={onApprove} onReject={onReject} onEdit={onEdit} onDelete={onDelete} />
        </td>
      )}
    </tr>
  );
}
