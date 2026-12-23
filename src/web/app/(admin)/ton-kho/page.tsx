"use client";

import Link from "next/link";

import { InventoryBatchTable } from "@/components/features/inventory/InventoryBatchTable";
import { InventoryFilterBar } from "@/components/features/inventory/InventoryFilterBar";
import { InventorySummaryCards } from "@/components/features/inventory/InventorySummaryCards";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useInventory } from "@/hooks/use-inventory";

/**
 * SCR-04: Tồn kho Tủ lạnh (FEFO) (`/ton-kho`, UC-06).
 * - Đủ 4 UI states qua `StateView` trong bảng lô FEFO.
 * - `SALE_CSKH`: không thấy cột Giá vốn và nút `+ Ghi nhận mẻ nấu` (ẩn hoàn toàn,
 *   backend cũng xóa 2 key giá vốn ở tầng serialize).
 * - Phân trang đọc trực tiếp từ `meta` của API.
 */
export default function InventoryPage() {
  const {
    me,
    roleCodes,
    products,
    branches,
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    reloadReferenceData,
  } = useInventory({ page: 1, limit: 20 });

  const canCreate = roleCodes.has("ADMIN") || roleCodes.has("BRANCH_OPS");
  const showCost =
    roleCodes.has("ADMIN") ||
    roleCodes.has("ACCOUNTANT") ||
    roleCodes.has("BRANCH_OPS");
  const isSaleOnly = roleCodes.has("SALE_CSKH") && !showCost;
  const canPickBranch = roleCodes.has("ADMIN") || (!roleCodes.has("ACCOUNTANT") && branches.length > 1);
  const isReadOnlyAccountant = !canCreate && roleCodes.has("ACCOUNTANT");

  const branchLabel =
    branches.length > 0 ? branches.map((branch) => branch.name).join(", ") : "";

  function handleFilterChange(patch: Partial<typeof params>) {
    setParams((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{ color: "var(--color-text)", fontSize: "var(--text-heading-page)" }}
          >
            Tồn kho Tủ lạnh (FEFO)
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Các lô sắp xếp theo hạn dùng gần nhất trước
            {branchLabel ? ` · Chi nhánh: ${branchLabel}` : ""}.
          </p>
        </div>
        {canCreate && (
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/hao-hut">
              <Button variant="secondary">Ghi nhận hao hụt</Button>
            </Link>
            <Link href="/me-nau">
              <Button variant="primary">+ Ghi nhận mẻ nấu</Button>
            </Link>
          </div>
        )}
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
          message="Tài khoản Kế toán đang xem tồn kho ở chế độ chỉ đọc và đối soát đầy đủ giá vốn."
        />
      )}

      {me && isSaleOnly && (
        <Alert
          variant="info"
          message="Tài khoản Sale & CSKH chỉ xem số hộp tồn khả dụng để báo khách; cột giá vốn được ẩn hoàn toàn."
        />
      )}

      <InventoryFilterBar
        filters={params}
        branches={branches}
        products={products}
        canPickBranch={canPickBranch}
        disabled={loading}
        onFilterChange={handleFilterChange}
        onReload={() => void refetch()}
      />

      <InventorySummaryCards summary={summary} isSaleOnly={isSaleOnly} />

      <InventoryBatchTable
        items={items}
        meta={meta}
        loading={loading}
        error={error}
        showCost={showCost}
        onRetry={() => void refetch()}
        onPageChange={(page) => setParams((prev) => ({ ...prev, page }))}
      />
    </div>
  );
}