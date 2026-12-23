/**
 * api/customers.ts — Tra cứu gợi ý khách hàng (UC-09) & Quản lý hồ sơ/danh bạ khách hàng (UC-35, SCR-16).
 */

import { ApiError, apiDownloadBlob, apiRequest } from "./client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type SourceChannel = "ZALO" | "FACEBOOK" | "TIKTOK" | "REFERRAL" | "WALK_IN" | "OTHER";
export type CustomerCareStatus = "ACTIVE" | "PAUSED";

export interface CustomerSuggestion {
  id: number | string;
  phone: string;
  phone_masked: string;
  full_name: string;
  default_address: string | null;
  note?: string | null;
  loyalty_stamp_count: number;
  care_owner_user_id: number | string;
  last_order_at: string | null;
  last_order_code: string | null;
}

export interface AssignableCareOwner {
  id: number | string;
  full_name: string;
  username: string;
}

export interface CustomerDirectoryItem {
  id: number | string;
  phone: string | null;
  full_name: string;
  default_address: string | null;
  primary_branch_id: number | null;
  primary_branch_name?: string | null;
  care_owner_user_id: number | string;
  care_owner_name?: string | null;
  source_channel: SourceChannel | null;
  tags: string[];
  note: string | null;
  has_prior_delivery_history: boolean;
  care_status: CustomerCareStatus;
  care_pause_reason?: string | null;
  care_paused_at?: string | null;
  has_active_monthly_plan?: boolean;
  loyalty_stamp_count: number;
  is_anonymized: boolean;
  created_at?: string;
  updated_at?: string;
  total_completed_orders?: number;
  total_boxes_purchased?: number;
  total_spent_vnd?: number;
  last_order_at?: string | null;
}

export interface CustomerDirectoryResponse {
  data: CustomerDirectoryItem[];
  meta: PaginationMeta;
}

export interface CustomerStats {
  total_completed_orders: number;
  total_boxes_purchased: number;
  total_spent_vnd: number;
  last_order_at: string | null;
  favorite_product: string | null;
  preferred_delivery_method: string | null;
  freeship_eligible: boolean;
}

export interface CustomerOrderSummary {
  id: number | string;
  order_code: string;
  created_at: string;
  status: string;
  payment_status: string;
  delivery_method: string;
  total_payable_vnd: number;
  branch_name?: string | null;
  total_quantity: number;
  is_historical?: boolean;
}

export interface CustomerLoyaltyLedger {
  id: number | string;
  order_id: number | string | null;
  order_code?: string | null;
  event_type: string;
  delta_stamps: number;
  note: string | null;
  created_at: string;
  actor_name?: string | null;
}

export interface CustomerCareLog {
  id: number | string;
  branch_id?: number | string | null;
  care_reminder_id?: number | string | null;
  actor_user_id: number | string;
  actor_name?: string | null;
  outcome_code: "REORDERED" | "STILL_HAS_STOCK" | "TASTE_MISMATCH" | "UNREACHABLE" | "NOTE_ADDED" | "CARE_RESUMED";
  taste_reason?: string | null;
  next_follow_up_date?: string | null;
  follow_up_reminder_id?: number | string | null;
  note?: string | null;
  contacted_at: string;
}

export interface CustomerDetailResponse {
  customer: CustomerDirectoryItem;
  stats: CustomerStats;
  active_reminder: Record<string, unknown> | null;
  recent_orders: CustomerOrderSummary[];
  loyalty_ledgers: CustomerLoyaltyLedger[];
  recent_care_logs: CustomerCareLog[];
}

export interface CustomerDirectoryParams {
  branch_id?: number | string;
  care_owner_user_id?: number | string;
  source_channel?: string;
  tag?: string;
  care_status?: string;
  inactive_days?: number | string;
  q?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export interface CreateCustomerPayload {
  phone: string;
  full_name: string;
  default_address?: string | null;
  primary_branch_id?: number | null;
  care_owner_user_id?: number | null;
  source_channel?: SourceChannel | null;
  tags?: string[];
  note?: string | null;
  has_prior_delivery_history?: boolean;
  opening_loyalty_stamps?: number | null;
  opening_loyalty_reason?: string | null;
  initial_care_due_date?: string | null;
}

export interface UpdateCustomerPayload {
  full_name?: string;
  default_address?: string | null;
  primary_branch_id?: number | null;
  care_owner_user_id?: number | null;
  source_channel?: SourceChannel | null;
  tags?: string[];
  note?: string | null;
  has_prior_delivery_history?: boolean;
}

export function searchCustomers(
  q: string,
): Promise<{ data: CustomerSuggestion[] }> {
  const params = new URLSearchParams({ q });
  return apiRequest<{ data: CustomerSuggestion[] }>(
    `/customers?${params.toString()}`,
    { method: "GET" },
  );
}

export function fetchCustomerDirectory(
  params: CustomerDirectoryParams = {},
): Promise<CustomerDirectoryResponse> {
  const search = new URLSearchParams();
  if (params.branch_id) search.set("branch_id", String(params.branch_id));
  if (params.care_owner_user_id) search.set("care_owner_user_id", String(params.care_owner_user_id));
  if (params.source_channel) search.set("source_channel", params.source_channel);
  if (params.tag) search.set("tag", params.tag);
  if (params.care_status) search.set("care_status", params.care_status);
  if (params.inactive_days) search.set("inactive_days", String(params.inactive_days));
  if (params.q) search.set("q", params.q);
  if (params.sort) search.set("sort", params.sort);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));

  const qs = search.toString();
  return apiRequest<CustomerDirectoryResponse>(
    `/customers/directory${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );
}

export function fetchCustomerDetail(
  id: number | string,
): Promise<CustomerDetailResponse> {
  return apiRequest<CustomerDetailResponse>(`/customers/${id}`, { method: "GET" });
}

export function fetchAssignableCareOwners(): Promise<{ data: AssignableCareOwner[] }> {
  return apiRequest<{ data: AssignableCareOwner[] }>("/customers/care-owners", {
    method: "GET",
  });
}

export function createCustomer(payload: CreateCustomerPayload): Promise<{
  customer: CustomerDirectoryItem;
  loyalty_ledger: CustomerLoyaltyLedger | null;
  initial_reminder: Record<string, unknown> | null;
}> {
  return apiRequest("/customers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCustomer(
  id: number | string,
  payload: UpdateCustomerPayload,
): Promise<{ customer: CustomerDirectoryItem }> {
  return apiRequest(`/customers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export interface CustomerImportRowInput {
  phone?: string | number | null;
  full_name?: string | null;
  default_address?: string | null;
  primary_branch_id?: number | string | null;
  care_owner_username?: string | null;
  source_channel?: string | null;
  tags?: string[] | string | null;
  note?: string | null;
  has_prior_delivery_history?: boolean | string | null;
  opening_loyalty_stamps?: number | string | null;
  opening_loyalty_reason?: string | null;
}

export type ImportDuplicateStrategy = "SKIP" | "FILL_EMPTY";

export interface CustomerImportPayload {
  mode: "PREVIEW" | "COMMIT";
  duplicate_strategy?: ImportDuplicateStrategy;
  rows: CustomerImportRowInput[];
}

export interface CustomerImportResultItem {
  row_number: number;
  status: "CREATED" | "UPDATED" | "SKIPPED" | "FAILED";
  phone: string | null;
  issues?: Array<{ field?: string; issue?: string }>;
}

export interface CustomerImportResponse {
  mode: "PREVIEW" | "COMMIT";
  summary: {
    total: number;
    valid: number;
    created: number;
    updated: number;
    skipped: number;
    failed: number;
  };
  results: CustomerImportResultItem[];
}

export interface AnonymizeCustomerResponse {
  customer: {
    id: number | string;
    full_name: string;
    is_anonymized: boolean;
    anonymized_at: string | null;
  };
  cancelled_reminders_count: number;
}

export function importCustomers(
  payload: CustomerImportPayload,
): Promise<CustomerImportResponse> {
  return apiRequest<CustomerImportResponse>("/customers/imports", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function anonymizeCustomer(
  id: number | string,
  reason: string,
): Promise<AnonymizeCustomerResponse> {
  return apiRequest<AnonymizeCustomerResponse>(`/customers/${id}/anonymize`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function downloadCustomerImportTemplate(): Promise<{ filename: string | null }> {
  const { blob, filename } = await apiDownloadBlob("/customers/import-template", {
    method: "GET",
  });
  if (!blob || blob.size === 0) {
    throw new ApiError(
      {
        code: "APP-000",
        message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        details: [],
      },
      500,
    );
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename || "mau-nhap-khach-hang.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
  return { filename };
}
