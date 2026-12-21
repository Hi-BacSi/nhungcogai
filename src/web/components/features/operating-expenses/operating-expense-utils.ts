import type { BadgeTone } from "@/components/ui/Badge";
import type {
  OperatingExpenseCategory,
  OperatingExpenseFundingSource,
  OperatingExpenseStatus,
  PaymentChannel,
} from "@/api/operating-expenses";
import { formatDateVn, getMonthBoundsVn, todayYmdVn } from "@/lib/date-vn";

export { formatDateVn, getMonthBoundsVn, todayYmdVn };

export const EXPENSE_CATEGORY_OPTIONS: Array<{
  value: OperatingExpenseCategory;
  label: string;
}> = [
  { value: "DELIVERY_FUEL", label: "Tiền xăng tự đi ship" },
  { value: "FRIDGE_ELECTRICITY", label: "Tiền điện tủ lạnh" },
  { value: "PACKAGING_SUPPLIES", label: "Vật tư phụ / hộp / muỗng" },
  { value: "OTHER_OPERATING", label: "Chi phí vận hành khác" },
];

export const EXPENSE_CATEGORY_LABEL: Record<OperatingExpenseCategory, string> = {
  DELIVERY_FUEL: "Tiền xăng tự đi ship",
  FRIDGE_ELECTRICITY: "Tiền điện tủ lạnh",
  PACKAGING_SUPPLIES: "Vật tư phụ / hộp / muỗng",
  OTHER_OPERATING: "Chi phí vận hành khác",
};

export const FUNDING_SOURCE_OPTIONS: Array<{
  value: OperatingExpenseFundingSource;
  label: string;
}> = [
  { value: "BRANCH_FUND", label: "Quỹ chi nhánh" },
  { value: "EXTERNAL_OUT_OF_POCKET", label: "Chi riêng ngoài quỹ" },
];

export const FUNDING_SOURCE_LABEL: Record<OperatingExpenseFundingSource, string> = {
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

export const EXPENSE_STATUS_OPTIONS: Array<{ value: OperatingExpenseStatus; label: string }> = [
  { value: "PENDING_APPROVAL", label: "Chờ duyệt" },
  { value: "APPROVED", label: "Đã duyệt" },
  { value: "REJECTED", label: "Từ chối" },
];

export const EXPENSE_STATUS_META: Record<
  OperatingExpenseStatus,
  { label: string; tone: BadgeTone }
> = {
  PENDING_APPROVAL: { label: "Chờ duyệt", tone: "warning" },
  APPROVED: { label: "Đã duyệt", tone: "success" },
  REJECTED: { label: "Từ chối", tone: "danger" },
};

const VND_FORMATTER = new Intl.NumberFormat("vi-VN");

export function formatVnd(amount: number | null | undefined): string {
  const safe = Number(amount ?? 0);
  return `${VND_FORMATTER.format(Number.isFinite(safe) ? safe : 0)} đ`;
}
