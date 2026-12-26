"use client";

import { mapApiError, type MappedApiError } from "@/lib/api-error";

export type MappedBatchError = MappedApiError;

export {
  addDaysToYmd,
  formatIsoDateVn,
  formatTodayVnYmd,
  formatYmdVn,
} from "@/lib/date-vn";

/** Định mức tham chiếu mặc định khi API không trả `unit_ref_cost_vnd` (E5). */
export const DEFAULT_REF_COST_VND = 4500;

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

/** Nhãn tiếng Việt của nguồn chi (`E4`, v1.7). */
export function fundingSourceLabel(source: string | null | undefined): string {
  if (source === "INGREDIENT_STOCK") return "Kho nguyên liệu";
  return source === "EXTERNAL_OUT_OF_POCKET" ? "Ứng ngoài quỹ" : "Quỹ chi nhánh";
}

/** Re-export tương thích ngược — nguồn chính nằm tại `@/lib/api-error`. */
export const mapBatchApiError = mapApiError;
