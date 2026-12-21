/**
 * features/inventory/inventory-utils.ts — Tiện ích trình bày thuần cho `SCR-04` (UC-06).
 */

import type { ExpiryStatus } from "@/api/inventory";
import type { BadgeTone } from "@/components/ui/Badge";
import { formatIsoDateVn, formatYmdVn } from "@/lib/date-vn";

export { formatIsoDateVn, formatYmdVn };

export const EXPIRY_STATUS_META: Record<
  ExpiryStatus,
  { label: string; tone: BadgeTone }
> = {
  CON_HAN: { label: "Còn hạn", tone: "success" },
  SAP_HET_HAN: { label: "Sắp hết hạn", tone: "warning" },
  DA_QUA_HAN: { label: "Đã quá hạn", tone: "danger" },
};

const QUANTITY_FORMATTER = new Intl.NumberFormat("vi-VN");

/** Định dạng số hộp kèm đơn vị: `103 hộp`. */
export function formatQuantity(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? Math.round(num) : 0;
  return `${QUANTITY_FORMATTER.format(safe)} hộp`;
}

/** Câu tiếng Việt cho số ngày còn lại: `Hết hạn hôm nay`, `Còn 1 ngày`, `Quá 3 ngày`. */
export function formatDaysRemaining(daysRemaining: number | null | undefined): string {
  const days = Number(daysRemaining ?? 0);
  if (!Number.isFinite(days)) return "—";
  if (days === 0) return "Hết hạn hôm nay";
  if (days > 0) return `Còn ${days} ngày`;
  return `Quá ${Math.abs(days)} ngày`;
}

/** Tra nhãn + màu huy hiệu trạng thái hạn dùng. */
export function expiryStatusMeta(status: string): { label: string; tone: BadgeTone } {
  return EXPIRY_STATUS_META[status as ExpiryStatus] ?? { label: status, tone: "neutral" };
}
