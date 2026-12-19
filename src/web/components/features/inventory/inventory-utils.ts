/**
 * features/inventory/inventory-utils.ts — Tiện ích trình bày thuần cho `SCR-04` (UC-06).
 */

import type { BadgeTone } from "@/components/ui/Badge";
import type { ExpiryStatus } from "@/api/inventory";

export const EXPIRY_STATUS_META: Record<
  ExpiryStatus,
  { label: string; tone: BadgeTone }
> = {
  CON_HAN: { label: "Còn hạn", tone: "success" },
  SAP_HET_HAN: { label: "Sắp hết hạn", tone: "warning" },
  DA_QUA_HAN: { label: "Đã quá hạn", tone: "danger" },
};

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const QUANTITY_FORMATTER = new Intl.NumberFormat("vi-VN");

/** Định dạng số hộp kèm đơn vị: `103 hộp`. */
export function formatQuantity(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? Math.round(num) : 0;
  return `${QUANTITY_FORMATTER.format(safe)} hộp`;
}

/** `YYYY-MM-DD` → `DD/MM/YYYY`. */
export function formatYmdVn(ymd: string | null | undefined): string {
  if (!ymd) return "—";
  const [year, month, day] = ymd.slice(0, 10).split("-");
  if (!year || !month || !day) return "—";
  return `${day}/${month}/${year}`;
}

/** Mốc ISO → `DD/MM/YYYY` theo ngày lịch giờ Việt Nam (UTC+7). */
export function formatIsoDateVn(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  const ymd = new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 10);
  return formatYmdVn(ymd);
}

/** Ngày hôm nay dạng `YYYY-MM-DD` theo giờ Việt Nam (UTC+7). */
export function formatTodayVnYmd(now = new Date()): string {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Cộng/trừ số ngày lịch trên chuỗi `YYYY-MM-DD`. */
export function addDaysToYmd(ymd: string, days: number): string {
  const baseMs = Date.parse(`${ymd}T00:00:00Z`);
  if (!Number.isFinite(baseMs)) return ymd;
  return new Date(baseMs + days * 86400000).toISOString().slice(0, 10);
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