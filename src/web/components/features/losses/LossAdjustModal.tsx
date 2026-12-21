"use client";

import { useState } from "react";

import { ApiError } from "@/api/client";
import { adjustLoss, type LossItem, type LossReasonCode } from "@/api/losses";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { LOSS_REASON_OPTIONS } from "./loss-utils";

export interface LossAdjustModalProps {
  original: LossItem;
  onClose: () => void;
  onAdjusted: () => void;
}

export function LossAdjustModal({ original, onClose, onAdjusted }: LossAdjustModalProps) {
  const [quantity, setQuantity] = useState("");
  const [reasonCode, setReasonCode] = useState<LossReasonCode>(original.reason_code);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code?: string | null; message: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!note.trim()) {
      setError({ code: "BIZ-010", message: "Vui lòng nhập lý do để lưu vào nhật ký đối chiếu." });
      return;
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty === 0) {
      setError({ code: "VAL-003", message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0." });
      return;
    }
    setSubmitting(true);
    try {
      await adjustLoss(original.id, {
        quantity: qty,
        reason_code: reasonCode,
        note: note.trim(),
      });
      onAdjusted();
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tạo bút toán điều chỉnh hao hụt"
      className="ncg-card flex flex-col"
      style={{
        padding: "var(--space-xl)",
        gap: "var(--space-lg)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-bg)",
      }}
    >
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Điều chỉnh bản ghi #{original.id}</h2>
        <Button type="button" size="sm" variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
      <p className="text-sm text-gray-600">
        Lô {original.batch_code} · Gốc: {original.quantity} hộp · Không sửa đè bản ghi gốc.
      </p>

      {error && <Alert variant="error" code={error.code ?? null} message={error.message} />}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span>Số lượng điều chỉnh có dấu (âm = hoàn tồn, dương = trừ thêm) *</span>
          <input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="VD: -1"
            className="rounded border p-2"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span>Lý do *</span>
          <select
            value={reasonCode}
            onChange={(e) => setReasonCode(e.target.value as LossReasonCode)}
            className="rounded border p-2"
          >
            {LOSS_REASON_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span>Ghi chú giải trình *</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            className="rounded border p-2"
          />
        </label>

        <div className="flex gap-3">
          <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
            Lưu điều chỉnh
          </Button>
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Hủy
          </Button>
        </div>
      </form>
    </div>
  );
}
