"use client";

import { Alert } from "@/components/ui/Alert";
import { BatchFormCard } from "@/components/features/batches/BatchFormCard";
import { BatchHistoryTable } from "@/components/features/batches/BatchHistoryTable";
import { useBatches } from "@/hooks/use-batches";

/**
 * SCR-03: Ghi nhận Mẻ nấu & Nhập lô (`/me-nau`, UC-04).
 * - Đủ 4 UI states qua `StateView` trong bảng lịch sử.
 * - Form tạo mẻ chỉ hiện với `ADMIN` / `BRANCH_OPS`; `ACCOUNTANT` chỉ đọc.
 */
export default function BatchesPage() {
  const {
    me,
    roleCodes,
    products,
    branches,
    items,
    meta,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    reloadReferenceData,
    createNewBatch,
  } = useBatches({ page: 1, limit: 20 });

  const canCreate = roleCodes.has("ADMIN") || roleCodes.has("BRANCH_OPS");
  const isReadOnlyAccountant = !canCreate && roleCodes.has("ACCOUNTANT");

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Ghi nhận Mẻ nấu &amp; Nhập lô
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Mỗi mẻ nấu tạo một lô mới với mã lô, hạn dùng và giá vốn thực tế trên hộp.
          </p>
        </div>
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="ncg-touch-target flex items-center gap-2 px-3 py-2 text-sm"
          style={{
            borderRadius: "var(--radius-control)",
            border: "1px solid var(--color-border)",
            color: "var(--color-text-muted)",
            backgroundColor: "var(--color-bg)",
            cursor: "not-allowed",
          }}
        >
          <span>Xem tủ lạnh FEFO →</span>
          <span
            className="rounded px-1.5 py-0.5 text-[11px]"
            style={{ border: "1px solid var(--color-border)" }}
          >
            Sắp mở
          </span>
        </button>
      </div>

      {initError && (
        <Alert
          variant="error"
          code={initError.code ?? null}
          message={initError.message}
          onRetry={reloadReferenceData}
        />
      )}

      {me && isReadOnlyAccountant && (
        <Alert
          variant="info"
          message="Tài khoản Kế toán đang xem lịch sử mẻ nấu ở chế độ chỉ đọc."
        />
      )}

      {me && canCreate && (
        <BatchFormCard
          me={me}
          products={products}
          branches={branches}
          onSubmit={createNewBatch}
        />
      )}

      <BatchHistoryTable
        items={items}
        meta={meta}
        loading={loading}
        error={error}
        filters={params}
        products={products}
        branches={branches}
        onFilterChange={(patch) => setParams((prev) => ({ ...prev, ...patch }))}
        onRetry={() => void refetch()}
        onPageChange={(page) => setParams((prev) => ({ ...prev, page }))}
      />
    </div>
  );
}