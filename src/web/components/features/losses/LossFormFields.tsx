"use client";

import type { InventoryBatchItem } from "@/api/inventory";
import type { LossReasonCode } from "@/api/losses";
import {
  LOSS_REASON_OPTIONS,
  formatVnd,
} from "@/components/features/losses/loss-utils";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export interface LossFormFieldsProps {
  branches: Array<{ id: number | string; code: string; name: string }>;
  visibleBatches: InventoryBatchItem[];
  selectedBatch: InventoryBatchItem | null;
  isBranchLocked: boolean;
  branchId: string;
  batchId: string;
  quantity: string;
  reasonCode: LossReasonCode | "";
  note: string;
  onBranchChange: (value: string) => void;
  onBatchChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onReasonCodeChange: (value: LossReasonCode | "") => void;
  onNoteChange: (value: string) => void;
}

/** Cụm ô nhập ghi nhận hao hụt / xuất không thu tiền (`SCR-11` · `UC-07`). */
export function LossFormFields({
  branches,
  visibleBatches,
  selectedBatch,
  isBranchLocked,
  branchId,
  batchId,
  quantity,
  reasonCode,
  note,
  onBranchChange,
  onBatchChange,
  onQuantityChange,
  onReasonCodeChange,
  onNoteChange,
}: LossFormFieldsProps) {
  return (
    <>
      {!isBranchLocked && (
        <Select
          id="loss-branch-id"
          label="Chi nhánh"
          value={branchId}
          onChange={(event) => onBranchChange(event.target.value)}
        >
          <option value="">Tất cả chi nhánh</option>
          {branches.map((branch) => (
            <option key={branch.id} value={String(branch.id)}>
              {branch.name}
            </option>
          ))}
        </Select>
      )}

      <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
        <Select
          id="loss-batch-id"
          label="Chọn lô"
          requiredMark
          value={batchId}
          onChange={(event) => onBatchChange(event.target.value)}
        >
          <option value="">-- Chọn lô còn tồn --</option>
          {visibleBatches.map((batch) => (
            <option key={batch.id} value={String(batch.id)}>
              {batch.batch_code} · {batch.product_name ?? ""} · còn{" "}
              {batch.remaining_quantity} hộp
              {batch.expiry_status === "DA_QUA_HAN" ? " (Quá hạn)" : ""}
            </option>
          ))}
        </Select>
        {selectedBatch ? (
          <span className="text-xs text-gray-600">
            Tối đa: {selectedBatch.remaining_quantity} hộp · Giá vốn:{" "}
            {formatVnd(selectedBatch.unit_actual_cost_vnd ?? 0)}/hộp
          </span>
        ) : visibleBatches.length === 0 ? (
          <span className="text-xs text-amber-700">
            Hiện chưa có lô còn tồn phù hợp để xuất hao hụt.
          </span>
        ) : null}
      </div>

      <Input
        id="loss-quantity"
        label="Số lượng hộp"
        requiredMark
        type="number"
        min={1}
        value={quantity}
        onChange={(event) => onQuantityChange(event.target.value)}
      />

      <Select
        id="loss-reason-code"
        label="Lý do xuất"
        requiredMark
        value={reasonCode}
        onChange={(event) =>
          onReasonCodeChange(event.target.value as LossReasonCode | "")
        }
      >
        <option value="">-- Chọn lý do --</option>
        {LOSS_REASON_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>

      <Input
        id="loss-note"
        label="Ghi chú"
        type="text"
        value={note}
        maxLength={500}
        onChange={(event) => onNoteChange(event.target.value)}
      />
    </>
  );
}

export default LossFormFields;
