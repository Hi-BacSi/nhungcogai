/**
 * api/deliveries.ts — Các hàm gọi HTTP cho nhóm Soạn & Giao đơn hàng (`UC-14`, docs/api.md Mục 2.6).
 */

import { apiRequest } from "./client";
import type { PaginationMeta } from "../components/ui/Pagination";

export type DeliveryMethod = "INTERNAL_BIKE" | "SELF_PICKUP";

export interface DeliveryCard {
  id: number | string;
  order_code: string;
  branch_id: number | string;
  branch_code: string;
  customer_name?: string | null;
  customer_name_snapshot: string;
  customer_phone_snapshot: string | null;
  delivery_address?: string | null;
  delivery_address_snapshot: string | null;
  delivery_method: DeliveryMethod;
  delivery_scheduled_at: string;
  status: string;
  payment_status: "UNPAID" | "PAID";
  total_amount_vnd?: number;
  total_payable_vnd: number;
  is_first_order_freeship: boolean;
  note: string | null;
  assigned_picker_user_id?: number | string | null;
  picker_name?: string | null;
  assigned_shipper_user_id: number | string | null;
  shipper_name?: string | null;
  items_summary?: string;
  total_quantity?: number;
  paid_quantity?: number;
  bonus_quantity?: number;
  loyalty_bonus_quantity?: number;
  created_at?: string;
  updated_at?: string;
}

export interface ListDeliveriesParams {
  branch_id?: string | number | null;
  status?: string | null;
  payment_status?: string | null;
  q?: string | null;
  from?: string | null;
  to?: string | null;
  sort?: string | null;
  page?: number;
  limit?: number;
}

export interface ListDeliveriesResponse {
  data: DeliveryCard[];
  meta: PaginationMeta;
}

export interface ClaimPrepResponse {
  id: number | string;
  status: string;
  assigned_picker_user_id: number | string | null;
  picker_name?: string | null;
}

export interface AllocateFefoPayload {
  delivery_method: DeliveryMethod;
  assigned_shipper_user_id?: number | null;
}

export interface AllocateFefoAllocation {
  batch_id: number | string;
  batch_code: string;
  quantity: number;
  allocation_type: "OUTBOUND" | "RETURN_RESTOCK";
}

export interface AllocateFefoResponse {
  id: number | string;
  status: string;
  assigned_shipper_user_id: number | string | null;
  allocations: AllocateFefoAllocation[];
  warning?: { code: string; message: string } | null;
}

export interface StartDeliveryResponse {
  id: number | string;
  status: string;
}

export interface FailDeliveryResponse {
  id: number | string;
  status: string;
}

export interface RestockResponse {
  id: number | string;
  status: string;
  restocked_quantity: number;
  allocations: AllocateFefoAllocation[];
}

export type PaymentMethod = "CASH" | "BANK_TRANSFER";

export interface CollectPaymentPayload {
  payment_method: PaymentMethod;
  amount_paid_vnd: number;
  note?: string | null;
}

export interface CollectPaymentResult {
  id: number | string;
  payment_status: "PAID";
  status: "COMPLETED";
  payment: {
    id: number | string;
    method: PaymentMethod;
    amount_paid_vnd: number;
    paid_at: string;
    note: string | null;
  };
  loyalty: {
    stamp_count: number;
    redeemed: boolean;
  };
}

export function listDeliveries(
  params: ListDeliveriesParams = {},
): Promise<ListDeliveriesResponse> {
  const qs = new URLSearchParams();
  if (params.branch_id) qs.set("branch_id", String(params.branch_id));
  if (params.status) qs.set("status", params.status);
  if (params.payment_status) qs.set("payment_status", params.payment_status);
  if (params.q) qs.set("q", params.q);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.sort) qs.set("sort", params.sort);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));

  const query = qs.toString();
  return apiRequest<ListDeliveriesResponse>(
    `/deliveries${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
}

export function claimPrep(orderId: string | number): Promise<ClaimPrepResponse> {
  return apiRequest<ClaimPrepResponse>(`/orders/${orderId}/claim-prep`, {
    method: "POST",
  });
}

export function allocateFefo(
  orderId: string | number,
  payload: AllocateFefoPayload,
): Promise<AllocateFefoResponse> {
  return apiRequest<AllocateFefoResponse>(`/orders/${orderId}/allocate-fefo`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function startDelivery(
  orderId: string | number,
): Promise<StartDeliveryResponse> {
  return apiRequest<StartDeliveryResponse>(`/orders/${orderId}/start-delivery`, {
    method: "POST",
  });
}

export function failDelivery(
  orderId: string | number,
  payload: { reason: string },
): Promise<FailDeliveryResponse> {
  return apiRequest<FailDeliveryResponse>(`/orders/${orderId}/fail-delivery`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function restockOrder(
  orderId: string | number,
  payload: { note?: string | null } = {},
): Promise<RestockResponse> {
  return apiRequest<RestockResponse>(`/orders/${orderId}/restock`, {
    method: "POST",
    body: JSON.stringify({ note: payload.note ?? null }),
  });
}

export function collectPayment(
  orderId: string | number,
  payload: CollectPaymentPayload,
): Promise<CollectPaymentResult> {
  return apiRequest<CollectPaymentResult>(`/orders/${orderId}/payments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
