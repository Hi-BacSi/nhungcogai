/**
 * lib/date-vn.ts — Tiện ích ngày giờ dùng chung theo múi giờ Việt Nam (UTC+7).
 */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

const VN_YMD_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Ngày hôm nay dạng `YYYY-MM-DD` theo giờ Việt Nam (UTC+7). */
export function formatTodayVnYmd(now = new Date()): string {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** `Date` → `YYYY-MM-DD` theo giờ Việt Nam. */
export function formatDateToYmdVn(date: Date): string {
  return VN_YMD_FORMATTER.format(date);
}

/** Cộng/trừ số ngày lịch trên chuỗi `YYYY-MM-DD`. */
export function addDaysToYmd(ymd: string, days: number): string {
  const baseMs = Date.parse(`${ymd}T00:00:00Z`);
  if (!Number.isFinite(baseMs)) return ymd;
  return new Date(baseMs + days * 86400000).toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` → `DD/MM/YYYY` (giữ `datePart` nếu không đủ 3 phần, `"—"` nếu rỗng). */
export function formatDateVn(ymd: string | null | undefined): string {
  if (!ymd) return "—";
  const datePart = ymd.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return datePart;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/** `YYYY-MM-DD` → `DD/MM/YYYY` (chuẩn hóa chặt, trả `"—"` khi không hợp lệ). */
export function formatYmdVn(ymd: string | null | undefined): string {
  if (!ymd) return "—";
  const [year, month, day] = ymd.slice(0, 10).split("-");
  if (!year || !month || !day) return "—";
  return `${day}/${month}/${year}`;
}

/** Mốc ISO (ví dụ `2026-12-21T23:59:59+07:00`) → `DD/MM/YYYY` theo giờ Việt Nam. */
export function formatIsoDateVn(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return formatYmdVn(formatTodayVnYmd(new Date(ms)));
}

/** Bí danh tương thích ngược cho các màn hình v1.1 (`todayYmdVn`). */
export function todayYmdVn(now = new Date()): string {
  return formatTodayVnYmd(now);
}

/** Khoảng đầu tháng → hôm nay theo giờ Việt Nam. */
export function getMonthBoundsVn(now = new Date()): { monthStart: string; today: string } {
  const today = todayYmdVn(now);
  return { monthStart: `${today.slice(0, 7)}-01`, today };
}

/** Kiểm tra khoảng ngày lọc hợp lệ: `from <= to` và không vượt quá 366 ngày. */
export function isValidDateRangeYmd(
  from: string | null | undefined,
  to: string | null | undefined,
  maxDays = 366,
): boolean {
  if (!from || !to) return true;
  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) return false;
  return Math.round((toMs - fromMs) / 86400000) <= maxDays;
}
