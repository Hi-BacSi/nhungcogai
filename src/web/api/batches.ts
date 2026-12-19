/**
 * api/batches.ts — Gọi API mẻ nấu & lô tồn kho (`UC-04`, `docs/api.md` Mục 2.3).
 *
 * Chỉ gọi qua `apiRequest`; không giữ state React. Không tự tính mã lỗi —
 * mọi câu tiếng Việt lấy nguyên văn từ `docs/bang-ma-loi.md` qua `ApiError`.
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type FundingSource = "BRANCH_FUND" | "EXTERNAL_OUT_OF_POCKET";

export interface BatchItem {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  product_id: number | string;
  product_name?: string | null;
  shelf_life_days?: number | null;
  created_by_user_id?: number | string | null;
  created_by_name?: string | null;
  batch_code: string;
  /** `YYYY-MM-DD` (đã `TO_CHAR` phía PostgreSQL). */
  cooked_date: string;
  expires_at: string;
  initial_quantity: number;
  remaining_quantity: number;
  ingredient_cost_vnd: number;
  unit_actual_cost_vnd: number;
  funding_source: FundingSource;
  purchase_note?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BatchListParams {
  branch_id?: number | string | null;
  product_id?: number | string | null;
  q?: string | null;
  from?: string | null;
  to?: string | null;
  sort?: string | null;
  page?: number;
  limit?: number;
}

export interface BatchListResponse {
  data: BatchItem[];
  meta: PaginationMeta;
}

export interface CreateBatchPayload {
  /** `BRANCH_OPS` được bỏ trống (backend lấy từ phiên); `ADMIN` bắt buộc. */
  branch_id?: number;
  product_id: number;
  /** `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh`. */
  cooked_date: string;
  initial_quantity: number;
  ingredient_cost_vnd: number;
  funding_source?: FundingSource;
  purchase_note?: string | null;
}

export function fetchBatches(
  params: BatchListParams = {},
): Promise<BatchListResponse> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.product_id != null && params.product_id !== "") {
    search.set("product_id", String(params.product_id));
  }
  if (params.q) search.set("q", params.q);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.sort) search.set("sort", params.sort);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));

  const qs = search.toString();
  return apiRequest<BatchListResponse>(`/batches${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createBatch(payload: CreateBatchPayload): Promise<BatchItem> {
  return apiRequest<BatchItem>("/batches", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}