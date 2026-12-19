"use client";

import { ApiError } from "@/api/client";

export interface UiActionError {
  code: string | null;
  message: string;
}

export interface MappedBatchError {
  general: UiActionError;
  fieldErrors: Record<string, string>;
}

/** Định mức tham chiếu mặc định khi API không trả `unit_ref_cost_vnd` (E5). */
export const DEFAULT_REF_COST_VND = 4500;

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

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

/** `YYYY-MM-DD` → `DD/MM/YYYY`. */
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

/** Cảnh báo `E5`: giá vốn thực tế lệch quá 1,5 lần hoặc dưới 0,5 lần định mức. */
export function isAbnormalUnitCost(unitCostVnd: number, refCostVnd: number): boolean {
  if (!Number.isFinite(unitCostVnd) || unitCostVnd <= 0) return false;
  if (!Number.isFinite(refCostVnd) || refCostVnd <= 0) return false;
  return unitCostVnd > refCostVnd * 1.5 || unitCostVnd < refCostVnd * 0.5;
}

/** Giá vốn thực tế/hộp — cùng công thức `Math.round` với backend. */
export function computeUnitActualCost(
  ingredientCostVnd: number,
  initialQuantity: number,
): number {
  if (!Number.isFinite(ingredientCostVnd) || !Number.isFinite(initialQuantity)) return 0;
  if (initialQuantity <= 0) return 0;
  return Math.round(ingredientCostVnd / initialQuantity);
}

/** Nhãn tiếng Việt của nguồn chi (`E4`). */
export function fundingSourceLabel(source: string | null | undefined): string {
  return source === "EXTERNAL_OUT_OF_POCKET" ? "Ứng ngoài quỹ" : "Quỹ chi nhánh";
}

/**
 * Chuẩn hóa lỗi API thành thông báo chung + lỗi theo từng trường (`details[].field`).
 * Câu `message` giữ nguyên văn từ `docs/bang-ma-loi.md`.
 */
export function mapBatchApiError(err: unknown): MappedBatchError {
  if (err instanceof ApiError) {
    const fieldErrors: Record<string, string> = {};
    for (const detail of err.details) {
      if (detail.field && !fieldErrors[detail.field]) {
        fieldErrors[detail.field] = err.message;
      }
    }
    return {
      general: { code: err.code, message: err.message },
      fieldErrors,
    };
  }
  return {
    general: {
      code: "APP-000",
      message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
    },
    fieldErrors: {},
  };
}