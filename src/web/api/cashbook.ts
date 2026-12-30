/**
 * api/cashbook.ts — Gọi API Sổ quỹ chi nhánh & Nộp tiền thu hộ (`UC-31`, `docs/api.md` Mục 2.10).
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type PaymentChannel = "CASH" | "BANK_TRANSFER";
export type CashbookDirection = "IN" | "OUT";
export type CashbookSourceType =
  | "ORDER_PAYMENT"
  | "ORDER_PAYMENT_REVERSAL"
  | "BATCH_INGREDIENT"
  | "OPERATING_EXPENSE"
  | "MARKETING_EXPENSE"
  | "COD_REMITTANCE"
  | "OPENING_BALANCE"
  | "INGREDIENT_RECEIPT"
  | "INGREDIENT_RECEIPT_REVERSAL"
  | "OPERATING_EXPENSE_REVERSAL";

export interface CashbookSummary {
  period: { from: string; to: string };
  branch_code: string | null;
  balances: {
    CASH: number;
    BANK_TRANSFER: number;
    total_vnd: number;
  };
  period_totals: {
    inflow_vnd: number;
    outflow_vnd: number;
  };
  latest_remittance_variance_vnd: number;
}

export interface CashbookEntry {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  created_by_user_id: number | string;
  created_by_name?: string | null;
  direction: CashbookDirection;
  payment_channel: PaymentChannel;
  source_type: CashbookSourceType;
  source_id?: number | string | null;
  amount_vnd: number;
  occurred_at: string;
  note?: string | null;
  created_at: string;
}

export interface CodRemittance {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  shipper_user_id: number | string;
  shipper_name?: string | null;
  recorded_by_user_id: number | string;
  recorded_by_name?: string | null;
  payment_channel: PaymentChannel;
  expected_amount_vnd: number;
  remitted_amount_vnd: number;
  variance_vnd: number;
  note?: string | null;
  remitted_at: string;
  created_at: string;
}

export interface CashbookSummaryParams {
  branch_id?: number | string | null;
  from?: string | null;
  to?: string | null;
}

export interface CashbookEntriesParams {
  branch_id?: number | string | null;
  direction?: CashbookDirection | "" | null;
  payment_channel?: PaymentChannel | "" | null;
  source_type?: CashbookSourceType | "" | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  limit?: number;
}

export interface CashbookEntriesResponse {
  data: CashbookEntry[];
  meta: PaginationMeta;
}

export interface CodRemittancesParams {
  branch_id?: number | string | null;
  shipper_user_id?: number | string | null;
  payment_channel?: PaymentChannel | "" | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  limit?: number;
}

export interface CodRemittancesResponse {
  data: CodRemittance[];
  meta: PaginationMeta;
  summary: {
    total_remitted_vnd: number;
    total_variance_vnd: number;
    pending_by_channel?: {
      CASH: number;
      BANK_TRANSFER: number;
      total_vnd: number;
    };
  };
}

export interface CreateCodRemittancePayload {
  branch_id?: number;
  shipper_user_id?: number;
  payment_channel: PaymentChannel;
  remitted_amount_vnd: number;
  note?: string | null;
}

export interface CreateOpeningBalancePayload {
  branch_id: number;
  payment_channel: PaymentChannel;
  direction: CashbookDirection;
  amount_vnd: number;
  occurred_at?: string | null;
  note: string;
}

export interface OpeningBalanceResponse extends CashbookEntry {
  balances_after: {
    CASH: number;
    BANK_TRANSFER: number;
    total_vnd: number;
  };
}

export function fetchCashbookSummary(
  params: CashbookSummaryParams = {},
): Promise<CashbookSummary> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  const qs = search.toString();
  return apiRequest<CashbookSummary>(`/cashbook/summary${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function fetchCashbookEntries(
  params: CashbookEntriesParams = {},
): Promise<CashbookEntriesResponse> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.direction) search.set("direction", params.direction);
  if (params.payment_channel) search.set("payment_channel", params.payment_channel);
  if (params.source_type) search.set("source_type", params.source_type);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<CashbookEntriesResponse>(`/cashbook/entries${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function fetchCodRemittances(
  params: CodRemittancesParams = {},
): Promise<CodRemittancesResponse> {
  const search = new URLSearchParams();
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.shipper_user_id != null && params.shipper_user_id !== "") {
    search.set("shipper_user_id", String(params.shipper_user_id));
  }
  if (params.payment_channel) search.set("payment_channel", params.payment_channel);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<CodRemittancesResponse>(`/cod-remittances${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createCodRemittance(
  payload: CreateCodRemittancePayload,
): Promise<CodRemittance> {
  return apiRequest<CodRemittance>("/cod-remittances", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createOpeningBalance(
  payload: CreateOpeningBalancePayload,
): Promise<OpeningBalanceResponse> {
  return apiRequest<OpeningBalanceResponse>("/cashbook/opening-balances", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
