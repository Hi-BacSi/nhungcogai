"use client";

import Link from "next/link";

import { OrderForm } from "@/components/features/orders/OrderForm";

/**
 * SCR-06: Tạo đơn hàng mới (`/don-hang/tao`, UC-09).
 * Hỗ trợ chế độ Bán tại quầy nhanh (POS) nếu tài khoản có quyền.
 */
export default function CreateOrderPage() {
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
            Tạo đơn hàng mới
          </h1>
          <p style={{ color: "var(--color-text-muted)" }}>
            Nhập số điện thoại để tự động gợi ý khách quen và áp dụng thẻ tích điểm 4/5.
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

      <OrderForm mode="create" />
    </div>
  );
}
