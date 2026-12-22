/**
 * api/care-reminders.ts — Gọi API nhắc gọi khách hàng mua lại (UC-25) & kết quả chăm sóc (UC-26, SCR-15).
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type CareReminderStatus = "PENDING" | "COMPLETED" | "SUPERSEDED" | "CANCELLED";
export type CareReminderDueScope = "today" | "overdue" | "upcoming" | "all";
export type CareOutcomeCode = "REORDERED" | "STILL_HAS_STOCK" | "TASTE_MISMATCH" | "UNREACHABLE";
export type CustomerCareStatus = "ACTIVE" | "PAUSED";
export type CareLogOutcomeCode = CareOutcomeCode | "NOTE_ADDED" | "CARE_RESUMED";

export interface CareReminderItem {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  customer_id: number | string;
  customer_name: string;
  customer_phone: string;
  source_order_id: number | string | null;
  order_code: string | null;
  assigned_sale_user_id: number | string;
  assigned_sale_name?: string | null;
  paid_box_quantity: number | null;
  reminder_days: number;
  due_date: string;
  status: CareReminderStatus;
  is_overdue: boolean;
  superseded_by_reminder_id?: number | string | null;
  parent_reminder_id?: number | string | null;
  customer_care_status?: CustomerCareStatus;
  customer_care_pause_reason?: string | null;
  customer_care_paused_at?: string | null;
  closed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CustomerCareLogItem {
  id: number | string;
  branch_id?: number | string | null;
  branch_name?: string | null;
  customer_id?: number | string;
  care_reminder_id?: number | string | null;
  actor_user_id: number | string;
  actor_name?: string | null;
  outcome_code: CareLogOutcomeCode;
  taste_reason?: string | null;
  next_follow_up_date?: string | null;
  follow_up_reminder_id?: number | string | null;
  note?: string | null;
  contacted_at: string;
  created_at?: string;
}

export interface CareReminderRecentOrder {
  id: number | string;
  order_code: string;
  status: string;
  paid_at?: string | null;
  paid_box_quantity: number | null;
  total_quantity: number;
}

export interface CareReminderDetail extends CareReminderItem {
  customer_care_status: CustomerCareStatus;
  customer_care_pause_reason?: string | null;
  customer_care_paused_at?: string | null;
  care_logs: CustomerCareLogItem[];
  recent_orders: CareReminderRecentOrder[];
}

export interface CustomerCareProfile {
  id: number | string;
  full_name: string;
  phone: string;
  default_address: string | null;
  loyalty_stamp_count: number;
  care_owner_user_id: number | string;
  care_owner_name: string | null;
  care_status: CustomerCareStatus;
  care_pause_reason: string | null;
  care_paused_at: string | null;
  has_active_monthly_plan: boolean;
}

export interface CustomerCareHistoryResponse {
  customer: CustomerCareProfile;
  active_reminder: CareReminderItem | null;
  data: CustomerCareLogItem[];
  meta: PaginationMeta;
}

export interface CareReminderListParams {
  due_scope?: CareReminderDueScope | "";
  branch_id?: number | string | null;
  status?: CareReminderStatus | string | "";
  q?: string | null;
  from?: string | null;
  to?: string | null;
  sort?: string | null;
  page?: number;
  limit?: number;
}

export interface CareReminderListResponse {
  data: CareReminderItem[];
  meta: PaginationMeta;
}

export interface RecordCareOutcomePayload {
  outcome_code: CareOutcomeCode;
  taste_reason?: string | null;
  next_follow_up_date?: string | null;
  note?: string | null;
}

export interface CreateOrderPrefill {
  customer_id: number | string;
  customer_phone: string;
  customer_name: string;
  default_address: string | null;
}

export interface RecordCareOutcomeResponse {
  reminder: CareReminderItem;
  care_log: CustomerCareLogItem;
  follow_up_reminder: CareReminderItem | null;
  customer_care_status: CustomerCareStatus;
  create_order_prefill: CreateOrderPrefill | null;
}

export interface AddCustomerCareNotePayload {
  note: string;
  care_reminder_id?: number | string | null;
}

export interface AddCustomerCareNoteResponse {
  care_log: CustomerCareLogItem;
}

export interface ResumeCustomerCareResponse {
  customer: {
    id: number | string;
    full_name: string;
    phone: string;
    care_status: CustomerCareStatus;
    care_pause_reason: string | null;
    care_paused_at: string | null;
  };
  care_log: CustomerCareLogItem;
}

const inflightCareReminderLists = new Map<string, Promise<CareReminderListResponse>>();

export function fetchCareReminders(
  params: CareReminderListParams = {},
): Promise<CareReminderListResponse> {
  const search = new URLSearchParams();
  if (params.due_scope) search.set("due_scope", params.due_scope);
  if (params.branch_id != null && params.branch_id !== "") {
    search.set("branch_id", String(params.branch_id));
  }
  if (params.status) search.set("status", params.status);
  if (params.q) search.set("q", params.q);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.sort) search.set("sort", params.sort);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));

  const qs = search.toString();
  const path = `/care-reminders${qs ? `?${qs}` : ""}`;
  const existing = inflightCareReminderLists.get(path);
  if (existing) return existing;
  const promise = apiRequest<CareReminderListResponse>(path, { method: "GET" }).finally(() => {
    inflightCareReminderLists.delete(path);
  });
  inflightCareReminderLists.set(path, promise);
  return promise;
}

export function fetchCareReminderDetail(
  id: number | string,
): Promise<CareReminderDetail> {
  return apiRequest<CareReminderDetail>(`/care-reminders/${id}`, {
    method: "GET",
  });
}

export function recordCareOutcome(
  id: number | string,
  payload: RecordCareOutcomePayload,
): Promise<RecordCareOutcomeResponse> {
  return apiRequest<RecordCareOutcomeResponse>(`/care-reminders/${id}/outcomes`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchCustomerCareHistory(
  customerId: number | string,
  params: { page?: number; limit?: number } = {},
): Promise<CustomerCareHistoryResponse> {
  const search = new URLSearchParams();
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<CustomerCareHistoryResponse>(
    `/customers/${customerId}/care-history${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );
}

export function addCustomerCareNote(
  customerId: number | string,
  payload: AddCustomerCareNotePayload,
): Promise<AddCustomerCareNoteResponse> {
  return apiRequest<AddCustomerCareNoteResponse>(`/customers/${customerId}/care-notes`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function resumeCustomerCare(
  customerId: number | string,
  payload: { note?: string | null } = {},
): Promise<ResumeCustomerCareResponse> {
  return apiRequest<ResumeCustomerCareResponse>(`/customers/${customerId}/resume-care`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
