"use client";

import type { OperatingExpenseItem } from "@/api/operating-expenses";
import { Button } from "@/components/ui/Button";

export interface OperatingExpenseRowActionsProps {
  item: OperatingExpenseItem;
  canReview: boolean;
  isAdmin: boolean;
  onApprove: (item: OperatingExpenseItem) => void;
  onReject: (item: OperatingExpenseItem) => void;
  onEdit: (item: OperatingExpenseItem) => void;
  onDelete: (item: OperatingExpenseItem) => void;
}

export function OperatingExpenseRowActions({
  item,
  canReview,
  isAdmin,
  onApprove,
  onReject,
  onEdit,
  onDelete,
}: OperatingExpenseRowActionsProps) {
  const isPending = item.status === "PENDING_APPROVAL";
  const showReview = canReview && isPending;
  if (!showReview && !isAdmin) {
    return <span style={{ color: "var(--color-text-muted)" }}>—</span>;
  }
  return (
    <div className="flex flex-wrap gap-[8px]">
      {showReview && (
        <>
          <Button size="sm" variant="secondary" className="ncg-touch-target" onClick={() => onApprove(item)}>
            Duyệt
          </Button>
          <Button size="sm" variant="danger" className="ncg-touch-target" onClick={() => onReject(item)}>
            Từ chối
          </Button>
        </>
      )}
      {isAdmin && (
        <>
          <Button size="sm" variant="secondary" className="ncg-touch-target" onClick={() => onEdit(item)}>
            Sửa
          </Button>
          <Button size="sm" variant="danger" className="ncg-touch-target" onClick={() => onDelete(item)}>
            Xóa
          </Button>
        </>
      )}
    </div>
  );
}
