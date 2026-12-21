/** Tiện ích định dạng hiển thị dùng chung cho các khối chi tiết đơn (`SCR-07`). */

import type { CollectPaymentResult } from "@/api/deliveries";

export function formatDateTimeVn(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateVn(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/** Câu thông báo thành công nạp thẻ tích điểm sau khi thu tiền đơn (`UC-16`). */
export function formatPaymentSuccessNotice(res: CollectPaymentResult): string {
  const base = "Đã xác nhận thu tiền & Hoàn tất đơn hàng.";
  if (res.loyalty.redeemed) {
    return `${base} Đã tặng 2 hũ · thẻ về 0/5.`;
  }
  if (res.loyalty.stamp_count > 0) {
    return `${base} Thẻ tích điểm hiện tại: ${res.loyalty.stamp_count}/5.`;
  }
  return base;
}
