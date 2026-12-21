/**
 * api/marketing-expenses.ts — Gọi API Chi phí marketing theo chi nhánh (`UC-30`, `docs/api.md` Mục 2.12).
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type MarketingExpenseCategory =
  | "ADS"
  | "LABELS"
  | "PACKAGING"
  | "PHOTOGRAPHY"
  | "OTHER_MARKETING";

export type MarketingFundingSource = "BRANCH_FUND" | "EXTERNAL_OUT_OF_POCKET";
export type PaymentChannel = "CASH" | "BANK_TRANSFER";

export interface MarketingExpenseAllocationItem {
  id: number | string;
  marketing_expense_id?: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  allocated_amount_vnd: number;
  created_at?: string;
}

export interface MarketingExpenseItem {
  id: number | string;
  created_by_user_id: number | string;
  created_by_name?: string | null;
  category: MarketingExpenseCategory;
  expense_date: string;
  total_amount_vnd: number;
  funding_source: MarketingFundingSource;
  payment_channel: PaymentChannel;
  note?: string | null;
  allocations: MarketingExpenseAllocationItem[];
  cashbook_entry_ids?: Array<number | string>;
  created_at?: string;
  updated_at?: string;
}

export interface MarketingExpenseSummary {
  total_amount_vnd: number;
  by_branch: Array<{
    branch_id: number | string;
    branch_code: string;
    allocated_vnd: number;
  }>;
}

export interface MarketingExpenseListParams {
  branch_id?: number | string | null;
  category?: MarketingExpenseCategory | "" | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  limit?: number;
}

export interface MarketingExpenseListResponse {
  data: MarketingExpenseItem[];
  meta: PaginationMeta;
  summary: MarketingExpenseSummary;
}

export interface CreateMarketingExpensePayload {
  category: MarketingExpenseCategory;
  expense_date: string;
  total_amount_vnd: number;
  funding_source: MarketingFundingSource;
  payment_channel?: PaymentChannel;
  note?: string | null;
  allocations: Array<{
    branch_id: number;
    allocated_amount_vnd: number;
  }>;
}

export interface BranchOption {
  id: number | string;
  code: string;
  name: string;
  status?: string | null;
}

export function fetchMarketingExpenses(
  params: MarketingExpenseListParams = {},
): Promise<MarketingExpenseListResponse> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.category) search.set("category", params.category);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<MarketingExpenseListResponse>(`/marketing-expenses${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createMarketingExpense(
  payload: CreateMarketingExpensePayload,
): Promise<MarketingExpenseItem> {
  return apiRequest<MarketingExpenseItem>("/marketing-expenses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchBranchesForMarketing(): Promise<{ data: BranchOption[] }> {
  return apiRequest<{ data: BranchOption[] }>("/branches?limit=100", {
    method: "GET",
  });
}
