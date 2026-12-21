"use client";

import type { CodRemittance, CreateCodRemittancePayload } from "@/api/cashbook";
import { CodRemittanceForm } from "@/components/features/cashbook/CodRemittanceForm";
import { CodRemittanceTable } from "@/components/features/cashbook/CodRemittanceTable";
import type { PaginationMeta } from "@/components/ui/Pagination";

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
  onSubmit: (payload: CreateCodRemittancePayload) => Promise<void>;
}

/**
 * Phiếu nộp tiền thu hộ (Shipper/Admin) + bảng lịch sử phiếu nộp.
 * Thao tác gửi điều hướng qua `onSubmit` từ `useCashbook` (component không gọi API trực tiếp).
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
  onSubmit,
}: CodRemittanceSectionProps) {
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
        <CodRemittanceForm
          pendingByChannel={pendingByChannel}
          branches={branches}
          isBranchLocked={isBranchLocked}
          lockedBranchId={lockedBranchId}
          selectedBranchId={selectedBranchId}
          onSubmit={onSubmit}
        />
      )}

      <CodRemittanceTable
        items={items}
        meta={meta}
        loading={loading}
        error={error}
        isShipperOnly={isShipperOnly}
        onRetry={onRetry}
        onPageChange={onPageChange}
      />
    </section>
  );
}

export default CodRemittanceSection;
