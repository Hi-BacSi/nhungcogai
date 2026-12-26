import type { FundingSource, PaymentChannel } from "@/api/ingredients";

export const FUNDING_SOURCE_OPTIONS: Array<{ value: FundingSource; label: string }> = [
  { value: "BRANCH_FUND", label: "Quỹ chi nhánh" },
  { value: "EXTERNAL_OUT_OF_POCKET", label: "Chi riêng ngoài quỹ" },
];

export const PAYMENT_CHANNEL_OPTIONS: Array<{ value: PaymentChannel; label: string }> = [
  { value: "CASH", label: "Tiền mặt" },
  { value: "BANK_TRANSFER", label: "Chuyển khoản" },
];

export const FUNDING_SOURCE_LABEL: Record<FundingSource, string> = {
  BRANCH_FUND: "Quỹ chi nhánh",
  EXTERNAL_OUT_OF_POCKET: "Chi riêng ngoài quỹ",
};

export const PAYMENT_CHANNEL_LABEL: Record<PaymentChannel, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
};

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

export function formatQty(amount: number): string {
  return Number(amount).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
}

export function formatDate(ymd: string): string {
  const parts = ymd.slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : ymd;
}
