"use client";

import type { OperatingExpenseItem } from "@/api/operating-expenses";
import { OperatingExpenseRow } from "@/components/features/operating-expenses/OperatingExpenseRow";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";

export interface OperatingExpenseTableProps {
  items: OperatingExpenseItem[];
  meta: PaginationMeta;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  canReview: boolean;
  canCreate?: boolean;
  isAdmin?: boolean;
  showBranchColumn: boolean;
  onRetry: () => void;
  onPageChange: (nextPage: number) => void;
  onApprove: (item: OperatingExpenseItem) => void;
  onReject: (item: OperatingExpenseItem) => void;
  onEdit: (item: OperatingExpenseItem) => void;
  onDelete: (item: OperatingExpenseItem) => void;
  onCreateClick?: () => void;
}

export function OperatingExpenseTable({
  items, meta, loading, error, canReview, canCreate = false, isAdmin = false,
  showBranchColumn, onRetry, onPageChange, onApprove, onReject, onEdit, onDelete, onCreateClick,
}: OperatingExpenseTableProps) {
  const showActionCol = canReview || isAdmin;
  return (
    <StateView isLoading={loading} error={error} isEmpty={items.length === 0} onRetry={onRetry}
      emptyTitle="Chưa có phiếu chi vận hành nào trong kỳ"
      emptyDescription="Chọn khoảng thời gian khác hoặc lập phiếu chi vận hành mới."
      emptyActionLabel={canCreate ? "+ Tạo phiếu chi" : undefined}
      onEmptyAction={canCreate ? onCreateClick : undefined}>
      <div className="ncg-card overflow-x-auto" style={{ padding: "var(--space-xl)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-bg)" }}>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b">
            <th className="p-2">Mã</th>
            {showBranchColumn && <th className="p-2">Chi nhánh</th>}
            <th className="p-2">Ngày chi</th><th className="p-2">Danh mục</th><th className="p-2">Số tiền</th>
            <th className="p-2">Nguồn / Kênh</th><th className="p-2">Trạng thái</th><th className="p-2">Ghi chú / Lý do</th>
            {showActionCol && <th className="p-2">Thao tác</th>}
          </tr></thead>
          <tbody>{items.map((item) => (
            <OperatingExpenseRow key={item.id} item={item} showBranchColumn={showBranchColumn}
              canReview={canReview} isAdmin={isAdmin} onApprove={onApprove} onReject={onReject}
              onEdit={onEdit} onDelete={onDelete} />
          ))}</tbody>
        </table>
        <Pagination meta={meta} onPageChange={onPageChange} disabled={loading} />
      </div>
    </StateView>
  );
}

export default OperatingExpenseTable;
