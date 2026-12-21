"use client";

import { useState } from "react";

import { createCodRemittance, type CodRemittance, type PaymentChannel } from "@/api/cashbook";
import { ApiError } from "@/api/client";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Pagination, type PaginationMeta } from "@/components/ui/Pagination";
import { StateView } from "@/components/ui/StateView";
import {
  PAYMENT_CHANNEL_LABEL,
  PAYMENT_CHANNEL_OPTIONS,
  formatDateTime,
  formatSignedVnd,
  formatVnd,
} from "./cashbook-utils";

export interface CodRemittanceSectionProps {
  items: CodRemittance[];
  meta: PaginationMeta;
  loading: boolean;
  error: { code?: string | null; message: string } | null;
  pendingByChannel: { CASH: number; BANK_TRANSFER: number; total_vnd: number };
  canSubmit: boolean;
  branches?: Array<{ id: number | string; name: string }>;
  isBranchLocked: boolean;
  lockedBranchId: string;
  selectedBranchId: string;
  isShipperOnly: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onSubmitted: () => void;
}

/**
 * Phiếu nộp tiền thu hộ (Shipper/Admin) + bảng lịch sử phiếu nộp.
 * Khi số tiền nộp lệch tổng đơn đã thu → hiển thị chênh lệch và bắt buộc nhập ghi chú giải trình (`E4`).
 */
export function CodRemittanceSection({
  items,
  meta,
  loading,
  error,
  pendingByChannel,
  canSubmit,
  branches = [],
  isBranchLocked,
  lockedBranchId,
  selectedBranchId,
  isShipperOnly,
  onRetry,
  onPageChange,
  onSubmitted,
}: CodRemittanceSectionProps) {
  const [channel, setChannel] = useState<PaymentChannel>("CASH");
  const [localBranchId, setLocalBranchId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<{ code?: string | null; message: string; field?: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const expectedForChannel = pendingByChannel[channel] ?? 0;
  const parsedAmount = amountInput.trim() === "" ? null : Number(amountInput);
  const variance =
    parsedAmount != null && Number.isFinite(parsedAmount)
      ? parsedAmount - expectedForChannel
      : null;
  const needsNote = variance != null && variance !== 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSuccessMsg(null);

    if (parsedAmount == null) {
      setSubmitError({
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        field: "remitted_amount_vnd",
      });
      return;
    }
    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      setSubmitError({
        code: "VAL-003",
        message: "Giá trị số lượng hoặc số tiền phải lớn hơn 0.",
        field: "remitted_amount_vnd",
      });
      return;
    }

    const trimmedNote = note.trim();
    if (needsNote && trimmedNote.length === 0) {
      setSubmitError({
        code: "BIZ-010",
        message: "Vui lòng nhập lý do để lưu vào nhật ký đối chiếu.",
        field: "note",
      });
      return;
    }
    if (trimmedNote.length > 500) {
      setSubmitError({
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        field: "note",
      });
      return;
    }

    const effectiveBranchId = isBranchLocked
      ? lockedBranchId
      : selectedBranchId || localBranchId;
    if (!effectiveBranchId) {
      setSubmitError({
        code: "VAL-001",
        message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        field: "branch_id",
      });
      return;
    }

    setSubmitting(true);
    try {
      await createCodRemittance({
        branch_id: Number(effectiveBranchId),
        payment_channel: channel,
        remitted_amount_vnd: parsedAmount,
        note: trimmedNote || null,
      });
      setAmountInput("");
      setNote("");
      setSuccessMsg("Đã ghi nhận phiếu nộp tiền thu hộ thành công.");
      onSubmitted();
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError({
          code: err.code,
          message: err.message,
          field: err.details?.[0]?.field,
        });
      } else {
        setSubmitError({
          code: "APP-000",
          message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      className="flex flex-col"
      style={{ gap: "var(--space-xl)" }}
      aria-labelledby="cod-remittance-heading"
    >
      <h2
        id="cod-remittance-heading"
        className="font-semibold"
        style={{ color: "var(--color-text)", fontSize: "var(--text-heading-sm)" }}
      >
        Phiếu nộp tiền thu hộ
      </h2>

      {canSubmit && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="ncg-card flex flex-col"
          style={{
            padding: "var(--space-xl)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-card)",
            backgroundColor: "var(--color-bg)",
            gap: "var(--space-lg)",
          }}
        >
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Tổng tiền thu hộ chờ nộp — Tiền mặt: <strong>{formatVnd(pendingByChannel.CASH)}</strong> · Chuyển
            khoản: <strong>{formatVnd(pendingByChannel.BANK_TRANSFER)}</strong>
          </p>

          {!isBranchLocked && !selectedBranchId && (
            <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
              <label
                htmlFor="cod-remittance-branch"
                className="font-medium"
                style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
              >
                Chi nhánh nhận nộp
                <span style={{ color: "var(--color-error)" }} aria-hidden="true">
                  {" "}
                  *
                </span>
              </label>
              <select
                id="cod-remittance-branch"
                value={localBranchId}
                onChange={(e) => {
                  setLocalBranchId(e.target.value);
                  setSubmitError(null);
                }}
                aria-invalid={submitError?.field === "branch_id"}
                className="ncg-touch-target w-full rounded border px-3 py-2"
                style={{
                  borderRadius: "var(--radius-control)",
                  border: `1px solid ${
                    submitError?.field === "branch_id"
                      ? "var(--color-error)"
                      : "var(--color-border)"
                  }`,
                  backgroundColor: "var(--color-bg)",
                  color: "var(--color-text)",
                  fontSize: "16px",
                }}
              >
                <option value="">Chọn chi nhánh nhận nộp</option>
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
              {submitError?.field === "branch_id" && (
                <p
                  role="alert"
                  style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}
                >
                  {submitError.code ? `[${submitError.code}] ` : ""}
                  {submitError.message}
                </p>
              )}
            </div>
          )}

          <fieldset className="flex flex-wrap items-center gap-4 border-0 p-0">
            <legend
              className="font-medium"
              style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
            >
              Hình thức nộp *
            </legend>
            {PAYMENT_CHANNEL_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className="ncg-touch-target inline-flex cursor-pointer items-center gap-2 px-2"
                style={{ fontSize: "var(--text-body)" }}
              >
                <input
                  type="radio"
                  name="cod-payment-channel"
                  value={opt.value}
                  checked={channel === opt.value}
                  onChange={() => {
                    setChannel(opt.value);
                    setSubmitError(null);
                  }}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </fieldset>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              id="cod-remitted-amount"
              label="Số tiền nộp (VND)"
              requiredMark
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Nhập số tiền nộp thực tế"
              value={amountInput}
              error={
                submitError?.field === "remitted_amount_vnd"
                  ? `${submitError.code ? `[${submitError.code}] ` : ""}${submitError.message}`
                  : null
              }
              onChange={(e) => {
                setAmountInput(e.target.value);
                setSubmitError(null);
              }}
            />

            <div
              className="flex flex-col justify-center rounded p-3"
              style={{
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-control)",
                backgroundColor: "#faf7f2",
                gap: "var(--space-sm)",
              }}
            >
              <span style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}>
                Tổng đơn đã thu chờ nộp ({PAYMENT_CHANNEL_LABEL[channel]}):{" "}
                <strong className="ncg-num">{formatVnd(expectedForChannel)}</strong>
              </span>
              <span style={{ fontSize: "var(--text-body)" }}>
                Chênh lệch (Thực nộp − Tổng đã thu):{" "}
                {variance === null ? (
                  <span style={{ color: "var(--color-text-muted)" }}>Chưa nhập số tiền</span>
                ) : (
                  <strong
                    className="ncg-num"
                    style={{
                      color: variance === 0 ? "var(--color-success)" : "var(--color-error)",
                    }}
                  >
                    {variance === 0 ? "Khớp 0 đ" : formatSignedVnd(variance)}
                  </strong>
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <label
              htmlFor="cod-remittance-note"
              className="font-medium"
              style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
            >
              Ghi chú giải trình{" "}
              {needsNote ? (
                <span style={{ color: "var(--color-error)" }}>* (bắt buộc khi lệch tiền)</span>
              ) : (
                <span style={{ color: "var(--color-text-muted)" }}>(tùy chọn khi khớp đủ)</span>
              )}
            </label>
            <textarea
              id="cod-remittance-note"
              rows={2}
              placeholder="Nhập lý do chênh lệch nếu số tiền nộp khác tổng đơn đã thu..."
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setSubmitError(null);
              }}
              aria-invalid={submitError?.field === "note"}
              className="ncg-touch-target w-full rounded outline-none"
              style={{
                borderRadius: "var(--radius-control)",
                border: `1px solid ${
                  submitError?.field === "note" ? "var(--color-error)" : "var(--color-border)"
                }`,
                backgroundColor: "var(--color-bg)",
                color: "var(--color-text)",
                padding: "var(--space-md) var(--space-lg)",
                fontSize: "16px",
              }}
            />
            <div className="flex justify-between text-xs text-neutral-500">
              <span>Ghi chú giải trình được lưu vào nhật ký đối chiếu thu hộ.</span>
              <span>{note.trim().length}/500 ký tự</span>
            </div>
            {submitError?.field === "note" && (
              <p
                role="alert"
                style={{ color: "var(--color-error)", fontSize: "var(--text-caption)" }}
              >
                {submitError.code ? `[${submitError.code}] ` : ""}
                {submitError.message}
              </p>
            )}
          </div>

          {submitError &&
            !["remitted_amount_vnd", "note", "branch_id"].includes(submitError.field ?? "") && (
              <Alert
                variant="error"
                code={submitError.code ?? null}
                message={submitError.message}
              />
            )}

          {successMsg && <Alert variant="success" message={successMsg} />}

          <div>
            <Button type="submit" variant="primary" loading={submitting} loadingText="Đang lưu...">
              Ghi nhận nộp tiền thu hộ
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col" style={{ gap: "var(--space-md)" }}>
        <h3
          className="font-semibold"
          style={{ color: "var(--color-text)", fontSize: "var(--text-body)" }}
        >
          {isShipperOnly ? "Lịch sử phiếu nộp tiền thu hộ của tôi" : "Lịch sử phiếu nộp tiền thu hộ"}
        </h3>

        <StateView
          isLoading={loading}
          error={error}
          isEmpty={items.length === 0}
          onRetry={onRetry}
          emptyTitle="Chưa có phiếu nộp tiền thu hộ nào trong khoảng thời gian đã chọn"
          emptyDescription="Khi bạn hoàn tất nộp tiền thu hộ, phiếu sẽ hiển thị tại đây."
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
            <table className="w-full text-left text-sm" style={{ fontSize: "var(--text-body)" }}>
              <thead>
                <tr
                  className="border-b"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}
                >
                  <th className="p-2">Thời gian nộp</th>
                  <th className="p-2">Nhân viên giao hàng</th>
                  <th className="p-2">Kênh</th>
                  <th className="p-2 text-right">Tổng đã thu</th>
                  <th className="p-2 text-right">Thực nộp</th>
                  <th className="p-2 text-right">Chênh lệch</th>
                  <th className="p-2">Ghi chú giải trình</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: "var(--color-border)" }}
                  >
                    <td className="p-2 whitespace-nowrap">{formatDateTime(item.remitted_at)}</td>
                    <td className="p-2">{item.shipper_name || `#${item.shipper_user_id}`}</td>
                    <td className="p-2">
                      <Badge
                        label={PAYMENT_CHANNEL_LABEL[item.payment_channel] ?? item.payment_channel}
                        tone={item.payment_channel === "CASH" ? "neutral" : "info"}
                      />
                    </td>
                    <td className="p-2 text-right ncg-num">{formatVnd(item.expected_amount_vnd)}</td>
                    <td className="p-2 text-right font-semibold ncg-num">
                      {formatVnd(item.remitted_amount_vnd)}
                    </td>
                    <td
                      className="p-2 text-right font-semibold ncg-num"
                      style={{
                        color:
                          item.variance_vnd === 0
                            ? "var(--color-success)"
                            : "var(--color-error)",
                      }}
                    >
                      {item.variance_vnd === 0
                        ? "Khớp 0 đ"
                        : formatSignedVnd(item.variance_vnd)}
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
    </section>
  );
}

export default CodRemittanceSection;
