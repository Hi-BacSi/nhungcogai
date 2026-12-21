"use client";

import { useState } from "react";

import { ApiError } from "@/api/client";
import type { InventoryBatchItem } from "@/api/inventory";
import { createLoss, type LossReasonCode } from "@/api/losses";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { LOSS_REASON_OPTIONS, formatVnd } from "./loss-utils";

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
  const [error, setError] = useState<{ code?: string | null; message: string } | null>(null);

  const effectiveBranch = isBranchLocked ? lockedBranchId : branchId;
  const visibleBatches = batches.filter(
    (b) => b.remaining_quantity > 0 && (!effectiveBranch || String(b.branch_id) === effectiveBranch),
  );
  const selectedBatch = visibleBatches.find((b) => String(b.id) === batchId) ?? null;
  const qtyNumber = Number(quantity);
  const estimated =
    selectedBatch?.unit_actual_cost_vnd && Number.isInteger(qtyNumber) && qtyNumber > 0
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!batchId) {
      setError({
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
      });
      return;
    }
    if (!reasonCode) {
      setError({
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
      });
      return;
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      setError({ code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." });
      return;
    }
    setSubmitting(true);
    try {
      await createLoss({
        production_batch_id: Number(batchId),
        quantity: qty,
        reason_code: reasonCode,
        note: note.trim() || null,
      });
      resetForm();
      onCreated();
    } catch (err) {
      if (err instanceof ApiError) setError({ code: err.code, message: err.message });
      else
        setError({
          code: "APP-000",
          message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        });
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

      {error && <Alert variant="error" code={error.code ?? null} message={error.message} />}

      {!isBranchLocked && (
        <label className="flex flex-col gap-1 text-sm">
          <span>Chi nhánh</span>
          <select
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              setBatchId("");
            }}
            className="rounded border p-2"
          >
            <option value="">Tất cả chi nhánh</option>
            {branches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm">
        <span>Chọn lô *</span>
        <select
          value={batchId}
          onChange={(e) => setBatchId(e.target.value)}
          className="rounded border p-2"
        >
          <option value="">-- Chọn lô còn tồn --</option>
          {visibleBatches.map((b) => (
            <option key={b.id} value={String(b.id)}>
              {b.batch_code} · {b.product_name ?? ""} · còn {b.remaining_quantity} hộp
              {b.expiry_status === "DA_QUA_HAN" ? " (Quá hạn)" : ""}
            </option>
          ))}
        </select>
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
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span>Số lượng hộp *</span>
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="rounded border p-2"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span>Lý do xuất *</span>
        <select
          value={reasonCode}
          onChange={(e) => setReasonCode(e.target.value as LossReasonCode | "")}
          className="rounded border p-2"
        >
          <option value="">-- Chọn lý do --</option>
          {LOSS_REASON_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span>Ghi chú</span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          className="rounded border p-2"
        />
      </label>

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
