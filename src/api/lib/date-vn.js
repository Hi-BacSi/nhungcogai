/**
 * lib/date-vn.js — Tiện ích ngày giờ Việt Nam (UTC+7) dùng chung phía API.
 */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Kiểm tra chuỗi YYYY-MM-DD là ngày thật trên lịch (chặn 2026-02-30). */
export function isValidCalendarYmd(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms)) return false;
  return new Date(ms).toISOString().slice(0, 10) === value;
}

/** Định dạng ngày YYYY-MM-DD theo giờ Việt Nam (UTC+7). */
export function formatLocalDateYmd(date = new Date()) {
  const vnTime = new Date(date.getTime() + VN_OFFSET_MS);
  return vnTime.toISOString().slice(0, 10);
}

/** Cộng/trừ số ngày lịch trên chuỗi YYYY-MM-DD (không phụ thuộc múi giờ máy chủ). */
export function addDaysToYmd(ymd, days) {
  const baseMs = Date.parse(`${ymd}T00:00:00Z`);
  const next = new Date(baseMs + days * 86400000);
  return next.toISOString().slice(0, 10);
}
