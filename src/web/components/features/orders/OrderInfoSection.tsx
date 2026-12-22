"use client";

import type { OrderDetail } from "@/api/orders";
import { MoneyText } from "@/components/ui/MoneyText";

import { formatDateTimeVn } from "@/components/features/orders/order-utils";

export interface OrderInfoSectionProps {
  data: OrderDetail;
}

/**
 * Khối A của `SCR-07`: thông tin đơn & khách hàng, tổng tiền và bảng dòng hàng
 * tách rõ `Hũ trả tiền / Tặng combo / Tặng tích điểm / Tổng xuất`.
 */
export function OrderInfoSection({ data }: OrderInfoSectionProps) {
  return (
    <section
      className="ncg-card flex flex-col"
      style={{ padding: "var(--space-xl)", gap: "var(--space-lg)" }}
    >
      <h2 className="font-semibold" style={{ fontSize: "var(--text-heading-sm)" }}>
        Khối A: Thông tin đơn &amp; Khách hàng
      </h2>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <p>
            <span style={{ color: "var(--color-text-muted)" }}>Khách hàng: </span>
            <span className="font-medium">{data.customer_name_snapshot}</span>
          </p>
          <p className="ncg-num">
            <span style={{ color: "var(--color-text-muted)" }}>Số điện thoại: </span>
            <span>{data.customer_phone_snapshot ?? "Khách vãng lai"}</span>
          </p>
          <p>
            <span style={{ color: "var(--color-text-muted)" }}>Địa chỉ giao: </span>
            <span>{data.delivery_address_snapshot ?? "Khách tự ghé lấy tại quầy"}</span>
          </p>
          <p>
            <span style={{ color: "var(--color-text-muted)" }}>Phương thức giao: </span>
            <span>
              {data.delivery_method === "SELF_PICKUP"
                ? "Khách tự đến lấy"
                : "Giao tận nơi (Shipper nội bộ)"}
            </span>{" "}
            · Hẹn {formatDateTimeVn(data.delivery_scheduled_at)}
          </p>
          {data.shipper_name && (
            <p>
              <span style={{ color: "var(--color-text-muted)" }}>Shipper phân công: </span>
              <span className="font-medium">{data.shipper_name}</span>
            </p>
          )}
          {data.is_historical && (
            <p>
              <span style={{ color: "var(--color-text-muted)" }}>Giá vốn lịch sử: </span>
              <MoneyText amountVnd={data.historical_cogs_vnd ?? 0} />
            </p>
          )}
          {data.note && (
            <p>
              <span style={{ color: "var(--color-text-muted)" }}>Ghi chú: </span>
              <span>{data.note}</span>
            </p>
          )}
          {data.cancel_reason && (
            <p style={{ color: "var(--color-error)" }}>
              <span>Lý do hủy: </span>
              <span>{data.cancel_reason}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
          <div className="flex justify-between">
            <span style={{ color: "var(--color-text-muted)" }}>Tiền hàng</span>
            <MoneyText amountVnd={data.subtotal_vnd} />
          </div>
          <div className="flex justify-between">
            <span style={{ color: "var(--color-text-muted)" }}>Phí ship thu khách</span>
            <MoneyText amountVnd={data.shipping_fee_customer_vnd} />
          </div>
          <div
            className="flex justify-between pt-2 font-semibold"
            style={{
              borderTop: "1px solid var(--color-border)",
              fontSize: "var(--text-heading-sm)",
              color: "var(--color-primary)",
            }}
          >
            <span>Tổng cần thu</span>
            <MoneyText amountVnd={data.total_payable_vnd} />
          </div>
          {data.payment && (
            <p
              className="pt-2"
              style={{
                borderTop: "1px solid var(--color-border)",
                color: "var(--color-text-muted)",
                fontSize: "var(--text-caption)",
              }}
            >
              Đã thu:{" "}
              {data.payment.payment_method === "CASH" ? "Tiền mặt" : "Chuyển khoản"} ·{" "}
              <MoneyText amountVnd={data.payment.amount_paid_vnd} /> ·{" "}
              {formatDateTimeVn(data.payment.paid_at)}
            </p>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pt-2" style={{ borderTop: "1px solid var(--color-border)" }}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr
              style={{
                backgroundColor: "#fafaf9",
                borderBottom: "1px solid var(--color-border)",
                color: "var(--color-text-muted)",
                fontSize: "var(--text-caption)",
              }}
            >
              <th className="py-2 pr-4">Sản phẩm</th>
              <th className="py-2 pr-4 text-right">Hũ trả tiền</th>
              <th className="py-2 pr-4 text-right">Tặng combo</th>
              <th className="py-2 pr-4 text-right">Tặng tích điểm</th>
              <th className="py-2 pr-4 text-right">Tổng xuất</th>
              <th className="py-2 text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr key={String(item.id)} style={{ borderBottom: "1px solid var(--color-border)" }}>
                <td className="py-3 pr-4 font-medium">{item.product_name_snapshot}</td>
                <td className="ncg-num py-3 pr-4 text-right">{item.paid_quantity}</td>
                <td className="ncg-num py-3 pr-4 text-right">{item.bonus_quantity}</td>
                <td className="ncg-num py-3 pr-4 text-right">{item.loyalty_bonus_quantity}</td>
                <td className="ncg-num py-3 pr-4 text-right font-semibold">
                  {item.total_quantity}
                </td>
                <td className="py-3 text-right font-semibold">
                  <MoneyText amountVnd={item.line_total_vnd} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default OrderInfoSection;
