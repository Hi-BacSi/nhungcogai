"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { OrderForm } from "@/components/features/orders/OrderForm";
import { StateView } from "@/components/ui/StateView";
import { useOrderDetail } from "@/hooks/use-order-detail";

/**
 * SCR-06 (Chế độ sửa đơn): `/don-hang/[id]/sua` (`PATCH /api/orders/:id`).
 */
export default function EditOrderPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id ?? null;
  const { data, isLoading, error, refetch } = useOrderDetail(orderId);

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-xl)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="font-semibold"
            style={{
              color: "var(--color-text)",
              fontSize: "var(--text-heading-page)",
            }}
          >
            {data ? `Sửa đơn ${data.order_code}` : "Sửa đơn hàng"}
          </h1>
          <p style={{ color: "var(--color-text-muted)" }}>
            Chỉ sửa được khi đơn chưa xuất giao hoặc chưa hoàn tất.
          </p>
        </div>

        <Link
          href={orderId ? `/don-hang/${orderId}` : "/don-hang"}
          className="ncg-touch-target inline-flex items-center underline"
          style={{ color: "var(--color-primary)" }}
        >
          ← Quay lại chi tiết đơn
        </Link>
      </div>

      <StateView
        isLoading={isLoading}
        error={error}
        isEmpty={!isLoading && !error && !data}
        onRetry={refetch}
        emptyTitle="Không tìm thấy đơn hàng"
        emptyDescription="Đơn hàng không tồn tại hoặc đã bị xóa."
      >
        {data && <OrderForm mode="edit" initialOrder={data} />}
      </StateView>
    </div>
  );
}
