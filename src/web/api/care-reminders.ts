/**
 * api/care-reminders.ts — Gọi API nhắc gọi khách hàng mua lại (UC-25, SCR-15).
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type CareReminderStatus = "PENDING" | "COMPLETED" | "SUPERSEDED" | "CANCELLED";
export type CareReminderDueScope = "today" | "overdue" | "upcoming" | "all";

export interface CareReminderItem {
  id: number | string;
  branch_id: number | string;
  branch_code?: string | null;
  branch_name?: string | null;
  customer_id: number | string;
  customer_name: string;
  customer_phone: string;
  source_order_id: number | string;
  order_code: string;
  assigned_sale_user_id: number | string;
  assigned_sale_name?: string | null;
  paid_box_quantity: number;
  reminder_days: number;
  due_date: string;
  status: CareReminderStatus;
  is_overdue: boolean;
  superseded_by_reminder_id?: number | string | null;
  closed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CareReminderRecentOrder {
  id: number | string;
  order_code: string;
  status: string;
  paid_at?: string | null;
  paid_box_quantity: number;
  total_quantity: number;
}

export interface CareReminderDetail extends CareReminderItem {
  recent_orders: CareReminderRecentOrder[];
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
