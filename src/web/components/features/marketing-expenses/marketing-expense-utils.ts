import type {
  MarketingExpenseCategory,
  MarketingFundingSource,
  PaymentChannel,
} from "@/api/marketing-expenses";
import { formatDateVn, getMonthBoundsVn, todayYmdVn } from "@/lib/date-vn";

export { formatDateVn, getMonthBoundsVn, todayYmdVn };

export const MARKETING_CATEGORY_OPTIONS: Array<{
  value: MarketingExpenseCategory;
  label: string;
}> = [
  { value: "ADS", label: "Chạy quảng cáo" },
  { value: "LABELS", label: "In tem nhãn" },
  { value: "PACKAGING", label: "Làm bao bì" },
  { value: "PHOTOGRAPHY", label: "Chụp ảnh sản phẩm" },
  { value: "OTHER_MARKETING", label: "Marketing khác" },
];

export const MARKETING_CATEGORY_LABEL: Record<MarketingExpenseCategory, string> = {
  ADS: "Chạy quảng cáo",
  LABELS: "In tem nhãn",
  PACKAGING: "Làm bao bì",
  PHOTOGRAPHY: "Chụp ảnh sản phẩm",
  OTHER_MARKETING: "Marketing khác",
};

export const MARKETING_FUNDING_OPTIONS: Array<{
  value: MarketingFundingSource;
  label: string;
}> = [
  { value: "BRANCH_FUND", label: "Quỹ chi nhánh" },
  { value: "EXTERNAL_OUT_OF_POCKET", label: "Chi riêng ngoài quỹ" },
];

export const MARKETING_FUNDING_LABEL: Record<MarketingFundingSource, string> = {
  BRANCH_FUND: "Quỹ chi nhánh",
  EXTERNAL_OUT_OF_POCKET: "Chi riêng ngoài quỹ",
};

export const PAYMENT_CHANNEL_OPTIONS: Array<{ value: PaymentChannel; label: string }> = [
  { value: "CASH", label: "Tiền mặt" },
  { value: "BANK_TRANSFER", label: "Chuyển khoản" },
];

export const PAYMENT_CHANNEL_LABEL: Record<PaymentChannel, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
};

const VND_FORMATTER = new Intl.NumberFormat("vi-VN");

export function formatVnd(amount: number | null | undefined): string {
  const safe = Number(amount ?? 0);
  return `${VND_FORMATTER.format(Number.isFinite(safe) ? safe : 0)} đ`;
}

/** Cộng tổng số tiền phân bổ hợp lệ (số nguyên dương) đang nhập trên form. */
export function sumAllocationInputs(inputs: Record<string, string>): number {
  let sum = 0;
  for (const raw of Object.values(inputs)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const value = Number(trimmed);
    if (Number.isInteger(value) && value > 0) sum += value;
  }
  return sum;
}
