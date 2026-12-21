/**
 * api/losses.ts — Gọi API Hao hụt & xuất không thu tiền (`UC-07`, `docs/api.md` Mục 2.9).
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type LossReasonCode =
  | "EXPIRED_DISPOSAL"
  | "CUSTOMER_SAMPLE"
  | "INTERNAL_CONSUMPTION"
  | "DAMAGED_STORAGE_TRANSIT";

export interface LossItem {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  production_batch_id: number | string;
  batch_code: string;
  product_id: number | string;
  product_name?: string | null;
  recorded_by_user_id: number | string;
  recorded_by_name?: string | null;
  adjustment_of_loss_id: number | string | null;
  quantity: number;
  reason_code: LossReasonCode;
  unit_actual_cost_vnd: number;
  total_loss_value_vnd: number;
  note?: string | null;
  recorded_at: string;
  remaining_quantity_after?: number;
  estimated_loss_value_vnd?: number;
}

export interface LossSummary {
  total_quantity: number;
  total_loss_value_vnd: number;
}

export interface LossListParams {
  branch_id?: number | string | null;
  reason_code?: LossReasonCode | "" | null;
  q?: string | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  limit?: number;
}

export interface LossListResponse {
  data: LossItem[];
  meta: PaginationMeta;
  summary: LossSummary;
}

export interface CreateLossPayload {
  production_batch_id: number;
  quantity: number;
  reason_code: LossReasonCode;
  note?: string | null;
}

export interface AdjustLossPayload {
  quantity: number;
  reason_code: LossReasonCode;
  note: string;
}

export function fetchLosses(params: LossListParams = {}): Promise<LossListResponse> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.reason_code) search.set("reason_code", params.reason_code);
  if (params.q) search.set("q", params.q);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<LossListResponse>(`/inventory/losses${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createLoss(payload: CreateLossPayload): Promise<LossItem> {
  return apiRequest<LossItem>("/inventory/losses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function adjustLoss(
  lossId: number | string,
  payload: AdjustLossPayload,
): Promise<LossItem> {
  return apiRequest<LossItem>(`/inventory/losses/${lossId}/adjustments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
