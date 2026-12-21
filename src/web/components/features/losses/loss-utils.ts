import type { LossReasonCode } from "@/api/losses";

export const LOSS_REASON_OPTIONS: Array<{ value: LossReasonCode; label: string }> = [
  { value: "EXPIRED_DISPOSAL", label: "Hết hạn quá 9 ngày phải bỏ" },
  { value: "CUSTOMER_SAMPLE", label: "Tặng khách dùng thử" },
  { value: "INTERNAL_CONSUMPTION", label: "Người nhà / Chủ shop lấy ăn" },
  { value: "DAMAGED_STORAGE_TRANSIT", label: "Hỏng / vỡ trong quá trình bảo quản & vận chuyển" },
];

export const LOSS_REASON_LABEL: Record<LossReasonCode, string> = {
  EXPIRED_DISPOSAL: "Hết hạn quá 9 ngày phải bỏ",
  CUSTOMER_SAMPLE: "Tặng khách dùng thử",
  INTERNAL_CONSUMPTION: "Người nhà / Chủ shop lấy ăn",
  DAMAGED_STORAGE_TRANSIT: "Hỏng / vỡ khi bảo quản & vận chuyển",
};

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
