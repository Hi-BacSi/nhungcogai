/**
 * api/operating-expenses.ts — Gọi API Chi phí vận hành chi nhánh (`UC-29`, `docs/api.md` Mục 2.11).
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type OperatingExpenseCategory =
  | "DELIVERY_FUEL"
  | "FRIDGE_ELECTRICITY"
  | "PACKAGING_SUPPLIES"
  | "OTHER_OPERATING";

export type OperatingExpenseFundingSource = "BRANCH_FUND" | "EXTERNAL_OUT_OF_POCKET";
export type PaymentChannel = "CASH" | "BANK_TRANSFER";
export type OperatingExpenseStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED";

export interface OperatingExpenseItem {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  created_by_user_id: number | string;
  created_by_name?: string | null;
  reviewed_by_user_id?: number | string | null;
  reviewed_by_name?: string | null;
  category: OperatingExpenseCategory;
  expense_date: string;
  amount_vnd: number;
  funding_source: OperatingExpenseFundingSource;
  payment_channel: PaymentChannel;
  status: OperatingExpenseStatus;
  note?: string | null;
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  cashbook_entry_id?: number | string | null;
  created_at: string;
  updated_at?: string;
}

export interface OperatingExpenseSummary {
  pending_amount_vnd: number;
  approved_amount_vnd: number;
  missing_electricity_or_fuel_in_month: boolean;
}

export interface OperatingExpenseListParams {
  branch_id?: number | string | null;
  status?: OperatingExpenseStatus | "" | null;
  category?: OperatingExpenseCategory | "" | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  limit?: number;
}

export interface OperatingExpenseListResponse {
  data: OperatingExpenseItem[];
  meta: PaginationMeta;
  summary: OperatingExpenseSummary;
}

export interface CreateOperatingExpensePayload {
  branch_id?: number;
  category: OperatingExpenseCategory;
  expense_date: string;
  amount_vnd: number;
  funding_source: OperatingExpenseFundingSource;
  payment_channel?: PaymentChannel;
  note?: string | null;
}

export interface UpdateOperatingExpensePayload {
  category?: OperatingExpenseCategory;
  expense_date?: string;
  amount_vnd?: number;
  funding_source?: OperatingExpenseFundingSource;
  payment_channel?: PaymentChannel;
  note?: string | null;
}

export interface UpdateOperatingExpenseResponse extends OperatingExpenseItem {
  reversal_cashbook_entry_ids?: number[];
}

export interface DeleteOperatingExpenseResponse {
  id: number | string;
  deleted: boolean;
  reversal_cashbook_entry_id?: number | string | null;
}

export function fetchOperatingExpenses(
  params: OperatingExpenseListParams = {},
): Promise<OperatingExpenseListResponse> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.status) search.set("status", params.status);
  if (params.category) search.set("category", params.category);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<OperatingExpenseListResponse>(`/operating-expenses${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createOperatingExpense(
  payload: CreateOperatingExpensePayload,
): Promise<OperatingExpenseItem> {
  return apiRequest<OperatingExpenseItem>("/operating-expenses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function approveOperatingExpense(
  expenseId: number | string,
): Promise<OperatingExpenseItem> {
  return apiRequest<OperatingExpenseItem>(`/operating-expenses/${expenseId}/approve`, {
    method: "POST",
  });
}

export function rejectOperatingExpense(
  expenseId: number | string,
  reason: string,
): Promise<OperatingExpenseItem> {
  return apiRequest<OperatingExpenseItem>(`/operating-expenses/${expenseId}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function updateOperatingExpense(
  expenseId: number | string,
  payload: UpdateOperatingExpensePayload,
): Promise<UpdateOperatingExpenseResponse> {
  return apiRequest<UpdateOperatingExpenseResponse>(`/operating-expenses/${expenseId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteOperatingExpense(
  expenseId: number | string,
): Promise<DeleteOperatingExpenseResponse> {
  return apiRequest<DeleteOperatingExpenseResponse>(`/operating-expenses/${expenseId}`, {
    method: "DELETE",
  });
}
