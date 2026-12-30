"use client";

import type { OperatingExpenseItem } from "@/api/operating-expenses";
import { formatVnd } from "@/components/features/operating-expenses/operating-expense-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import type { UiActionError } from "@/lib/api-error";

export interface OperatingExpenseDeleteModalProps {
  expense: OperatingExpenseItem;
  loading: boolean;
  error: UiActionError | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function OperatingExpenseDeleteModal({ expense, loading, error, onCancel, onConfirm }: OperatingExpenseDeleteModalProps) {
  const isApproved = expense.status === "APPROVED";
  const isFund = expense.funding_source === "BRANCH_FUND";
  return (
    <div role="dialog" aria-modal="true" aria-label="Xóa mềm phiếu chi vận hành" className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}>
      <div className="ncg-card flex w-full max-w-md flex-col gap-[8px]" style={{ padding: "var(--space-xl)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-bg)" }}>
        <h2 className="font-semibold">Xóa mềm phiếu chi #{expense.id}</h2>
        <p style={{ color: "var(--color-text)", fontSize: "16px" }}>
          Xác nhận xóa mềm phiếu chi {formatVnd(expense.amount_vnd)}?
        </p>
        {isApproved && (
          <Alert variant="info" message={isFund ? "Phiếu đã duyệt dùng Quỹ chi nhánh: hệ thống sẽ hoàn quỹ IN về đúng kênh tiền và trừ khỏi báo cáo lãi lỗ (UC-32)." : "Phiếu đã duyệt chi ngoài quỹ: hệ thống sẽ trừ khỏi báo cáo lãi lỗ (UC-32), không tác động quỹ."} />
        )}
        {error && <Alert variant="error" code={error.code} message={error.message} />}
        <div className="flex justify-end gap-[8px]">
          <Button type="button" variant="secondary" className="ncg-touch-target" disabled={loading} onClick={onCancel}>Hủy</Button>
          <Button type="button" variant="danger" className="ncg-touch-target" loading={loading} loadingText="Đang xóa..." onClick={onConfirm}>Xóa phiếu</Button>
        </div>
      </div>
    </div>
  );
}
