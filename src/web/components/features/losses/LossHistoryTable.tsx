"use client";

import type { LossItem } from "@/api/losses";
import { Button } from "@/components/ui/Button";
import { StateView } from "@/components/ui/StateView";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { Pagination } from "@/components/ui/Pagination";
import { LOSS_REASON_LABEL, formatDateTime, formatVnd } from "@/components/features/losses/loss-utils";

export interface LossHistoryTableProps {
  items: LossItem[];
  meta: PaginationMeta;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  canWrite: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onAdjust: (item: LossItem) => void;
}

export function LossHistoryTable({
  items,
  meta,
  loading,
  error,
  canWrite,
  onRetry,
  onPageChange,
  onAdjust,
}: LossHistoryTableProps) {
  return (
    <StateView
      isLoading={loading}
      error={error}
      isEmpty={items.length === 0}
      onRetry={onRetry}
      emptyTitle="Chưa có bản ghi hao hụt nào trong kỳ"
      emptyDescription="Chọn lô còn tồn ở biểu mẫu phía trên để ghi nhận xuất không thu tiền."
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
              <th className="p-2">Lô</th>
              <th className="p-2">Số hộp</th>
              <th className="p-2">Lý do</th>
              <th className="p-2">Thiệt hại</th>
              <th className="p-2">Người ghi</th>
              <th className="p-2">Thời gian</th>
              {canWrite && <th className="p-2">Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const isAdjustment = item.adjustment_of_loss_id !== null;
              return (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="p-2 font-medium">
                    #{item.id}
                    {isAdjustment && (
                      <span className="ml-1 text-xs text-amber-700">
                        (Điều chỉnh #{item.adjustment_of_loss_id})
                      </span>
                    )}
                  </td>
                  <td className="p-2">{item.batch_code}</td>
                  <td className="p-2 ncg-num">{item.quantity}</td>
                  <td className="p-2">{LOSS_REASON_LABEL[item.reason_code] ?? item.reason_code}</td>
                  <td className="p-2 ncg-num">{formatVnd(item.total_loss_value_vnd)}</td>
                  <td className="p-2">{item.recorded_by_name ?? "—"}</td>
                  <td className="p-2">{formatDateTime(item.recorded_at)}</td>
                  {canWrite && (
                    <td className="p-2">
                      {item.adjustment_of_loss_id === null && (
                        <Button size="sm" variant="secondary" onClick={() => onAdjust(item)}>
                          Điều chỉnh
                        </Button>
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
