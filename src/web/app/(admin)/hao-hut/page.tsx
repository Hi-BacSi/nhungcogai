"use client";

import Link from "next/link";
import { useState } from "react";

import type { LossItem } from "@/api/losses";
import { LossAdjustModal } from "@/components/features/losses/LossAdjustModal";
import { LossFormCard } from "@/components/features/losses/LossFormCard";
import { LossHistoryTable } from "@/components/features/losses/LossHistoryTable";
import { LOSS_REASON_OPTIONS, formatVnd } from "@/components/features/losses/loss-utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useLosses } from "@/hooks/use-losses";

/**
 * SCR-11: Hao hụt & Xuất không thu tiền (`/hao-hut`, UC-07).
 */
export default function LossesPage() {
  const {
    me,
    branches,
    batches,
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    canWrite,
    canView,
    refetch,
    reloadReference,
  } = useLosses({ page: 1, limit: 20 });
  const [adjusting, setAdjusting] = useState<LossItem | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const isBranchLocked = !me?.roles.some((r) => r.scope_type === "GLOBAL");
  const lockedBranchId = String(me?.allowed_branches[0]?.id ?? "");

  function handleRefresh(notice?: string) {
    setSuccessNotice(notice ?? null);
    void refetch();
    void reloadReference();
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Hao hụt &amp; Xuất không thu tiền
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Tổng kỳ: {summary.total_quantity} hộp · Thiệt hại {formatVnd(summary.total_loss_value_vnd)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/ton-kho">
            <Button variant="secondary">← Tủ lạnh FEFO</Button>
          </Link>
        </div>
      </div>

      {initError && (
        <Alert
          variant="error"
          code={initError.code ?? null}
          message={initError.message}
          onRetry={() => void reloadReference()}
        />
      )}

      {me && !canView && (
        <Alert
          variant="error"
          code="AUTH-002"
          message="Không đủ quyền theo chức vụ và phạm vi chi nhánh."
        />
      )}

      {me && canView && (
        <>
          {successNotice && (
            <Alert
              variant="success"
              message={successNotice}
            />
          )}

          {canWrite && (
            <LossFormCard
              branches={branches}
              batches={batches}
              isBranchLocked={isBranchLocked}
              lockedBranchId={lockedBranchId}
              onCreated={() =>
                handleRefresh("Đã ghi nhận hao hụt và cập nhật tồn kho lô thành công.")
              }
            />
          )}

          {!canWrite && (
            <Alert
              variant="info"
              message="Tài khoản Kế toán đang xem lịch sử hao hụt ở chế độ chỉ đọc để đối soát."
            />
          )}

          {adjusting && (
            <LossAdjustModal
              original={adjusting}
              onClose={() => setAdjusting(null)}
              onAdjusted={() => {
                setAdjusting(null);
                handleRefresh("Đã tạo bút toán điều chỉnh hao hụt thành công.");
              }}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Lọc theo lý do"
              value={params.reason_code}
              onChange={(e) =>
                setParams((prev) => ({
                  ...prev,
                  reason_code: e.target.value as typeof prev.reason_code,
                  page: 1,
                }))
              }
              className="rounded border p-2 text-sm"
            >
              <option value="">Tất cả lý do</option>
              {LOSS_REASON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <Button size="sm" variant="secondary" onClick={() => void handleRefresh()}>
              Tải lại
            </Button>
          </div>

          <LossHistoryTable
            items={items}
            meta={meta}
            loading={loading}
            error={error}
            canWrite={canWrite}
            onRetry={() => void refetch()}
            onPageChange={(page) => setParams((prev) => ({ ...prev, page }))}
            onAdjust={(item) => {
              setSuccessNotice(null);
              setAdjusting(item);
            }}
          />
        </>
      )}
    </div>
  );
}
