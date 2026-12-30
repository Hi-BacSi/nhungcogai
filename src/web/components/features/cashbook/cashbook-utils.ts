import type { CashbookDirection, CashbookSourceType, PaymentChannel } from "@/api/cashbook";
import type { BadgeTone } from "@/components/ui/Badge";

export const PAYMENT_CHANNEL_OPTIONS: Array<{ value: PaymentChannel; label: string }> = [
  { value: "CASH", label: "Tiền mặt" },
  { value: "BANK_TRANSFER", label: "Chuyển khoản" },
];

export const PAYMENT_CHANNEL_LABEL: Record<PaymentChannel, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
};

export const DIRECTION_LABEL: Record<CashbookDirection, string> = {
  IN: "Thu",
  OUT: "Chi",
};

export const OPENING_DIRECTION_OPTIONS: Array<{ value: CashbookDirection; label: string }> = [
  { value: "IN", label: "Nạp thêm / Đầu kỳ (IN)" },
  { value: "OUT", label: "Bù trừ / Giảm trừ (OUT)" },
];

export const SOURCE_TYPE_OPTIONS: Array<{ value: CashbookSourceType; label: string }> = [
  { value: "ORDER_PAYMENT", label: "Thu tiền đơn hàng" },
  { value: "ORDER_PAYMENT_REVERSAL", label: "Hoàn tiền hủy đơn" },
  { value: "BATCH_INGREDIENT", label: "Nguyên liệu mẻ nấu" },
  { value: "OPERATING_EXPENSE", label: "Chi phí vận hành" },
  { value: "MARKETING_EXPENSE", label: "Chi phí marketing" },
  { value: "COD_REMITTANCE", label: "Nộp tiền thu hộ" },
  { value: "OPENING_BALANCE", label: "Số dư đầu kỳ" },
  { value: "INGREDIENT_RECEIPT", label: "Nhập kho nguyên liệu" },
  { value: "INGREDIENT_RECEIPT_REVERSAL", label: "Bù trừ phiếu nhập nguyên liệu" },
  { value: "OPERATING_EXPENSE_REVERSAL", label: "Bù trừ phiếu chi vận hành" },
];

export const SOURCE_TYPE_LABEL: Record<CashbookSourceType, string> = {
  ORDER_PAYMENT: "Thu tiền đơn hàng",
  ORDER_PAYMENT_REVERSAL: "Hoàn tiền hủy đơn",
  BATCH_INGREDIENT: "Nguyên liệu mẻ nấu",
  OPERATING_EXPENSE: "Chi phí vận hành",
  MARKETING_EXPENSE: "Chi phí marketing",
  COD_REMITTANCE: "Nộp tiền thu hộ",
  OPENING_BALANCE: "Số dư đầu kỳ",
  INGREDIENT_RECEIPT: "Nhập kho nguyên liệu",
  INGREDIENT_RECEIPT_REVERSAL: "Bù trừ phiếu nhập nguyên liệu",
  OPERATING_EXPENSE_REVERSAL: "Bù trừ phiếu chi vận hành",
};

export function directionTone(direction: CashbookDirection): BadgeTone {
  return direction === "IN" ? "success" : "danger";
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

export function formatSignedVnd(amount: number, direction?: CashbookDirection): string {
  const formatted = formatVnd(amount);
  if (direction === "IN") return `+${formatted}`;
  if (direction === "OUT") return `-${formatted}`;
  if (amount < 0) return `-${formatVnd(Math.abs(amount))}`;
  return formatted;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
