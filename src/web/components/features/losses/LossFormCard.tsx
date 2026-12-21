"use client";

import { useState, type FormEvent } from "react";

import type { InventoryBatchItem } from "@/api/inventory";
import { createLoss, type LossReasonCode } from "@/api/losses";
import { LossFormFields } from "@/components/features/losses/LossFormFields";
import { formatVnd } from "@/components/features/losses/loss-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

export interface LossFormCardProps {
  branches: Array<{ id: number | string; code: string; name: string }>;
  batches: InventoryBatchItem[];
  isBranchLocked: boolean;
  lockedBranchId: string;
  onCreated: () => void;
}

export function LossFormCard({
  branches,
  batches,
  isBranchLocked,
  lockedBranchId,
  onCreated,
}: LossFormCardProps) {
  const [branchId, setBranchId] = useState(isBranchLocked ? lockedBranchId : "");
  const [batchId, setBatchId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reasonCode, setReasonCode] = useState<LossReasonCode | "">("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<UiActionError | null>(null);

  const effectiveBranch = isBranchLocked ? lockedBranchId : branchId;
  const visibleBatches = batches.filter(
    (b) =>
      b.remaining_quantity > 0 &&
      (!effectiveBranch || String(b.branch_id) === effectiveBranch),
  );
  const selectedBatch =
    visibleBatches.find((b) => String(b.id) === batchId) ?? null;
  const qtyNumber = Number(quantity);
  const estimated =
    selectedBatch?.unit_actual_cost_vnd &&
    Number.isInteger(qtyNumber) &&
    qtyNumber > 0
      ? qtyNumber * selectedBatch.unit_actual_cost_vnd
      : 0;

  function resetForm() {
    if (!isBranchLocked) setBranchId("");
    setBatchId("");
    setQuantity("");
    setReasonCode("");
    setNote("");
    setError(null);
  }

  function handleBranchChange(value: string) {
    setBranchId(value);
    setBatchId("");
  }

  function validateForm(): UiActionError | null {
    if (!batchId || !reasonCode) {
      return {
        code: "VAL-001",
        message:
          "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
      };
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      return {
        code: "VAL-003",
        message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
      };
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validation = validateForm();
    if (validation) {
      setError(validation);
      return;
    }
    setSubmitting(true);
    try {
      await createLoss({
        production_batch_id: Number(batchId),
        quantity: Number(quantity),
        reason_code: reasonCode as LossReasonCode,
        note: note.trim() || null,
      });
      resetForm();
      onCreated();
    } catch (err) {
      setError(toUiErrorState(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="ncg-card flex flex-col"
      style={{
        padding: "var(--space-xl)",
        gap: "var(--space-lg)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-bg)",
      }}
    >
      <h2 className="font-semibold" style={{ color: "var(--color-text)" }}>
        Ghi nhận hao hụt / xuất không thu tiền
      </h2>

      {error && <Alert variant="error" code={error.code} message={error.message} />}

      <LossFormFields
        branches={branches}
        visibleBatches={visibleBatches}
        selectedBatch={selectedBatch}
        isBranchLocked={isBranchLocked}
        branchId={branchId}
        batchId={batchId}
        quantity={quantity}
        reasonCode={reasonCode}
        note={note}
        onBranchChange={handleBranchChange}
        onBatchChange={setBatchId}
        onQuantityChange={setQuantity}
        onReasonCodeChange={setReasonCode}
        onNoteChange={setNote}
      />

      <p className="text-sm font-medium">
        Thiệt hại ước tính: <strong>{formatVnd(estimated)}</strong>
      </p>

      <div className="flex gap-3">
        <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
          Lưu hao hụt
        </Button>
        <Button type="button" variant="secondary" disabled={submitting} onClick={resetForm}>
          Làm mới
        </Button>
      </div>
    </form>
  );
}

export default LossFormCard;
