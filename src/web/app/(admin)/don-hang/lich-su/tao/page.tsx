"use client";

import Link from "next/link";

import { Alert } from "@/components/ui/Alert";
import { StateView } from "@/components/ui/StateView";
import { HistoricalOrderForm } from "@/components/features/orders/HistoricalOrderForm";
import { useHistoricalOrderForm } from "@/hooks/use-historical-order-form";

/**
 * SCR-17: Nhập tay đơn hàng lịch sử (`/don-hang/lich-su/tao`, UC-37).
 * Chỉ Chủ shop (Admin); đủ 4 UI states (Tải / Trống / Lỗi / Có dữ liệu).
 */
export default function CreateHistoricalOrderPage() {
  const {
    isAdmin,
    activeBranches,
    products,
    loading,
    error,
    reload,
    suggestions,
    searchingCustomer,
    lookupCustomers,
    clearSuggestions,
    submitting,
    submitError,
    clearSubmitError,
    submitHistoricalOrder,
  } = useHistoricalOrderForm();

  const hasCatalog = activeBranches.length > 0 && products.length > 0;

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold" style={{ fontSize: "var(--text-heading-page)" }}>
            Nhập tay đơn hàng lịch sử
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-body)" }}>
            Nhập đơn cũ từ Notion theo đúng ngày quá khứ để cộng doanh thu, giá vốn và thẻ tích điểm.
          </p>
        </div>
        <Link
          href="/don-hang"
          className="ncg-touch-target inline-flex items-center underline"
          style={{ color: "var(--color-primary)" }}
        >
          ← Quay lại danh sách đơn
        </Link>
      </div>

      {!loading && !error && !isAdmin && (
        <Alert
          variant="error"
          code="AUTH-002"
          message="Không đủ quyền theo chức vụ và phạm vi chi nhánh."
        />
      )}

      {(loading || error || (isAdmin && !hasCatalog) || (isAdmin && hasCatalog)) && (
        <StateView
          isLoading={loading}
          error={error}
          isEmpty={!loading && !error && isAdmin && !hasCatalog}
          onRetry={reload}
          emptyTitle="Chưa có chi nhánh hoặc sản phẩm đang hoạt động"
          emptyDescription="Cần mở chi nhánh hoạt động và có ít nhất một sản phẩm bán ra trước khi nhập đơn lịch sử."
        >
          {isAdmin && hasCatalog && (
            <HistoricalOrderForm
              activeBranches={activeBranches}
              products={products}
              suggestions={suggestions}
              searchingCustomer={searchingCustomer}
              onLookupCustomer={lookupCustomers}
              onClearSuggestions={clearSuggestions}
              submitting={submitting}
              submitError={submitError}
              onClearSubmitError={clearSubmitError}
              onSubmitOrder={submitHistoricalOrder}
            />
          )}
        </StateView>
      )}
    </div>
  );
}
