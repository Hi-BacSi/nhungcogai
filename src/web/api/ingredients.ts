/**
 * api/ingredients.ts — Hàm gọi HTTP cho Kho nguyên liệu (UC-38, SCR-19).
 * Chỉ gọi qua `apiRequest` trong `@/api/client`; không giữ state React.
 */

import { apiRequest } from "./client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type FundingSource = "BRANCH_FUND" | "EXTERNAL_OUT_OF_POCKET";
export type PaymentChannel = "CASH" | "BANK_TRANSFER";

export interface IngredientItem {
  id: number;
  code: string;
  name: string;
  unit: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface IngredientListResponse {
  data: IngredientItem[];
  meta: PaginationMeta;
}

export interface IngredientReceiptItem {
  id: number;
  branch_id: number;
  branch_code: string;
  branch_name: string;
  ingredient_id: number;
  ingredient_code: string;
  ingredient_name: string;
  unit: string;
  receipt_code: string;
  received_date: string;
  quantity_received: number;
  remaining_quantity: number;
  unit_cost_vnd: number;
  total_cost_vnd: number;
  funding_source: FundingSource;
  payment_channel: PaymentChannel;
  note: string | null;
  created_at?: string;
  is_within_edit_window?: boolean;
}

export interface IngredientReceiptListResponse {
  data: IngredientReceiptItem[];
  meta: PaginationMeta;
}

export interface IngredientLotItem {
  ingredient_receipt_id: number;
  receipt_code: string;
  received_date: string;
  remaining_quantity: number;
  unit_cost_vnd: number;
}

export interface IngredientStockRow {
  branch_id: number;
  branch_code: string;
  branch_name: string;
  ingredient_id: number;
  ingredient_code: string;
  ingredient_name: string;
  unit: string;
  on_hand: number;
  lots: IngredientLotItem[];
}

export interface IngredientStockResponse {
  data: IngredientStockRow[];
}

export interface CreateReceiptInput {
  branch_id?: number;
  ingredient_id: number;
  received_date: string;
  quantity_received: number;
  unit_cost_vnd: number;
  funding_source?: FundingSource;
  payment_channel?: PaymentChannel;
  note?: string | null;
}

export interface UpdateReceiptInput {
  ingredient_id?: number;
  received_date?: string;
  quantity_received?: number;
  unit_cost_vnd?: number;
  funding_source?: FundingSource;
  payment_channel?: PaymentChannel;
  note?: string | null;
}

export interface UpdateReceiptResponse {
  receipt: IngredientReceiptItem;
  audit_logged: boolean;
}

export interface DeleteReceiptResponse {
  deleted: boolean;
  id: number;
  receipt_code: string;
  reversed_cashbook_entry_id: number | null;
  audit_logged: boolean;
}

export interface AdjustStockInput {
  branch_id?: number;
  ingredient_id: number;
  actual_quantity: number;
  reason: string;
  ingredient_receipt_id?: number;
  unit_cost_vnd?: number | null;
}

export function fetchIngredients(params: {
  q?: string;
  is_active?: boolean;
  page?: number;
  limit?: number;
} = {}): Promise<IngredientListResponse> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.is_active !== undefined) search.set("is_active", String(params.is_active));
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<IngredientListResponse>(`/ingredients${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createIngredient(payload: { code: string; name: string; unit: string }): Promise<IngredientItem> {
  return apiRequest<IngredientItem>("/ingredients", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateIngredient(
  id: number,
  payload: { name?: string; unit?: string; is_active?: boolean },
): Promise<IngredientItem> {
  return apiRequest<IngredientItem>(`/ingredients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchIngredientReceipts(params: {
  branch_id?: number | null;
  ingredient_id?: number | null;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
} = {}): Promise<IngredientReceiptListResponse> {
  const search = new URLSearchParams();
  if (params.branch_id) search.set("branch_id", String(params.branch_id));
  if (params.ingredient_id) search.set("ingredient_id", String(params.ingredient_id));
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<IngredientReceiptListResponse>(`/ingredient-receipts${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createIngredientReceipt(payload: CreateReceiptInput): Promise<IngredientReceiptItem> {
  return apiRequest<IngredientReceiptItem>("/ingredient-receipts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateIngredientReceipt(
  id: number,
  payload: UpdateReceiptInput,
): Promise<UpdateReceiptResponse> {
  return apiRequest<UpdateReceiptResponse>(`/ingredient-receipts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteIngredientReceipt(id: number): Promise<DeleteReceiptResponse> {
  return apiRequest<DeleteReceiptResponse>(`/ingredient-receipts/${id}`, {
    method: "DELETE",
  });
}

export function fetchIngredientStock(params: {
  branch_id?: number | null;
  ingredient_id?: number | null;
} = {}): Promise<IngredientStockResponse> {
  const search = new URLSearchParams();
  if (params.branch_id) search.set("branch_id", String(params.branch_id));
  if (params.ingredient_id) search.set("ingredient_id", String(params.ingredient_id));
  const qs = search.toString();
  return apiRequest<IngredientStockResponse>(`/ingredient-stock${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function adjustIngredientStock(payload: AdjustStockInput): Promise<{
  ingredient_id: number;
  branch_id: number;
  previous_on_hand: number;
  actual_quantity: number;
  delta: number;
  audit_logged: boolean;
}> {
  return apiRequest("/ingredient-stock/adjustments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
