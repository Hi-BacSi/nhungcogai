/**
 * api/inventory.ts — Gọi API Tồn kho Tủ lạnh FEFO (`UC-06`, `docs/api.md` Mục 2.4).
 *
 * Chỉ gọi qua `apiRequest`; không giữ state React. Không tự tính mã lỗi —
 * mọi câu tiếng Việt lấy nguyên văn từ `docs/bang-ma-loi.md` qua `ApiError`.
 */

import { apiRequest } from "@/api/client";
import type { FundingSource } from "@/api/batches";
import type { PaginationMeta } from "@/components/ui/Pagination";

/** Nhãn trạng thái hạn dùng do backend tính theo ngày lịch `Asia/Ho_Chi_Minh`. */
export type ExpiryStatus = "CON_HAN" | "SAP_HET_HAN" | "DA_QUA_HAN";

export interface InventoryBatchItem {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  product_id: number | string;
  product_name?: string | null;
  shelf_life_days?: number | null;
  expiring_soon_days?: number | null;
  batch_code: string;
  /** `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh`. */
  cooked_date: string;
  expires_at: string;
  /** Số ngày lịch còn lại; âm khi đã quá hạn, `0` khi hết hạn hôm nay. */
  days_remaining: number;
  expiry_status: ExpiryStatus;
  initial_quantity: number;
  remaining_quantity: number;
  /** Vắng mặt hoàn toàn với `SALE_CSKH` (backend xóa key ở tầng serialize). */
  ingredient_cost_vnd?: number;
  /** Vắng mặt hoàn toàn với `SALE_CSKH` (backend xóa key ở tầng serialize). */
  unit_actual_cost_vnd?: number;
  funding_source?: FundingSource;
  purchase_note?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface InventorySummary {
  available_quantity: number;
  expiring_soon_quantity: number;
  expired_quantity: number;
}

export interface InventoryListParams {
  branch_id?: number | string | null;
  product_id?: number | string | null;
  status?: ExpiryStatus | "" | null;
  include_empty?: boolean;
  q?: string | null;
  from?: string | null;
  to?: string | null;
  sort?: string | null;
  page?: number;
  limit?: number;
}

export interface InventoryListResponse {
  data: InventoryBatchItem[];
  meta: PaginationMeta;
  summary: InventorySummary;
}

/**
 * Lấy danh sách lô tồn kho FEFO kèm 3 chỉ số tổng hợp.
 *
 * `summary` do backend tính theo `branch_id + product_id + q + from/to`
 * (không lọc theo `status`) nên 3 thẻ KPI luôn ổn định khi đổi chip trạng thái.
 */
export function fetchInventoryBatches(
  params: InventoryListParams = {},
): Promise<InventoryListResponse> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.product_id != null && params.product_id !== "") {
    search.set("product_id", String(params.product_id));
  }
  if (params.status) search.set("status", params.status);
  if (params.include_empty) search.set("include_empty", "true");
  if (params.q) search.set("q", params.q);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.sort) search.set("sort", params.sort);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));

  const qs = search.toString();
  return apiRequest<InventoryListResponse>(`/inventory/batches${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}