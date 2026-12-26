/**
 * api/orders.ts — Các hàm gọi HTTP cho nhóm Đơn hàng (`UC-09`, `docs/api.md` Mục 2.5).
 */

import { apiRequest } from "./client";
import type { PaginationMeta } from "../components/ui/Pagination";

export interface OrderSummary {
  id: number | string;
  order_code: string;
  branch_id: number | string;
  branch_code: string;
  customer_id: number | string | null;
  customer_name_snapshot: string;
  customer_phone_snapshot: string | null;
  delivery_address_snapshot: string | null;
  delivery_method: "INTERNAL_BIKE" | "SELF_PICKUP";
  status: string;
  payment_status: "UNPAID" | "PAID";
  delivery_scheduled_at: string;
  subtotal_vnd: number;
  shipping_fee_customer_vnd: number;
  total_payable_vnd: number;
  is_first_order_freeship: boolean;
  is_historical?: boolean;
  historical_cogs_vnd?: number | null;
  note: string | null;
  assigned_picker_user_id: number | string | null;
  assigned_shipper_user_id: number | string | null;
  picker_name?: string | null;
  items_summary?: string;
  total_quantity?: number;
  paid_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItemDetail {
  id: number | string;
  product_id: number | string;
  product_combo_id: number | string | null;
  product_name_snapshot: string;
  paid_quantity: number;
  bonus_quantity: number;
  loyalty_bonus_quantity: number;
  total_quantity: number;
  unit_sale_price_vnd: number;
  line_total_vnd: number;
}

export interface OrderAvailableShipper {
  id: number | string;
  full_name: string;
  phone?: string | null;
}

export interface OrderFefoPreviewBatch {
  batch_id: number | string;
  batch_code: string;
  expires_at: string;
  remaining_quantity: number;
  take_quantity: number;
}

export interface OrderFefoPreviewItem {
  product_id: number | string;
  product_name: string;
  required_quantity: number;
  batches: OrderFefoPreviewBatch[];
}

export interface OrderFefoPreview {
  sufficient: boolean;
  items: OrderFefoPreviewItem[];
}

export interface OrderDetail extends OrderSummary {
  shipper_name?: string | null;
  available_shippers?: OrderAvailableShipper[];
  fefo_preview?: OrderFefoPreview | null;
  is_freeship_overridden: boolean;
  freeship_override_reason: string | null;
  cancel_reason: string | null;
  items: OrderItemDetail[];
  status_histories: Array<{
    id: number | string;
    from_status: string | null;
    to_status: string;
    reason: string | null;
    changed_at: string;
    changed_by_user_id: number | string;
    changed_by_name: string | null;
  }>;
  allocations: Array<{
    id: number | string;
    order_item_id: number | string;
    production_batch_id: number | string;
    batch_code: string;
    expires_at: string;
    allocation_type: "OUTBOUND" | "RETURN_RESTOCK";
    quantity: number;
    allocated_at: string;
  }>;
  payment: {
    id: number | string;
    payment_method: "CASH" | "BANK_TRANSFER";
    amount_paid_vnd: number;
    paid_at: string;
    note: string | null;
  } | null;
}

export interface ListOrdersParams {
  branch_id?: string | number | null;
  status?: string | null;
  delivery_method?: string | null;
  payment_status?: string | null;
  q?: string | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  limit?: number;
}

export interface ListOrdersResponse {
  data: OrderSummary[];
  meta: PaginationMeta;
}

export interface OrderItemInput {
  product_id: number;
  product_combo_id?: number | null;
  paid_quantity: number;
}

export interface CreateOrderPayload {
  branch_id: number;
  customer_phone: string;
  customer_name: string;
  delivery_method: "INTERNAL_BIKE" | "SELF_PICKUP";
  delivery_address?: string | null;
  delivery_scheduled_at: string;
  allow_wait_next_batch?: boolean;
  force_loyalty_redeem?: boolean;
  note?: string | null;
  items: OrderItemInput[];
}

export interface CreateCounterSalePayload {
  branch_id: number;
  is_walk_in: boolean;
  customer_phone?: string | null;
  customer_name?: string | null;
  payment_method: "CASH" | "BANK_TRANSFER";
  amount_paid_vnd: number;
  force_loyalty_redeem?: boolean;
  note?: string | null;
  items: OrderItemInput[];
}

export interface CreateHistoricalOrderPayload {
  branch_id: number;
  paid_date: string;
  payment_method: "CASH" | "BANK_TRANSFER";
  delivery_method?: "INTERNAL_BIKE" | "SELF_PICKUP";
  is_walk_in?: boolean;
  customer_phone?: string | null;
  customer_name?: string | null;
  delivery_address?: string | null;
  care_owner_user_id?: number | null;
  apply_loyalty?: boolean;
  force_loyalty_redeem?: boolean;
  historical_cogs_vnd?: number | null;
  create_care_reminder?: boolean;
  note?: string | null;
  items: OrderItemInput[];
}

export interface CreateHistoricalOrderResponse {
  id: number | string;
  order_code: string;
  branch_code: string;
  status: "COMPLETED";
  payment_status: "PAID";
  is_historical: true;
  historical_cogs_vnd: number;
  items: OrderItemDetail[];
  payment: {
    id: number | string;
    payment_method: "CASH" | "BANK_TRANSFER";
    amount_paid_vnd: number;
    paid_at: string;
    note: string | null;
  } | null;
  totals: {
    total_quantity: number;
    bonus_quantity: number;
    subtotal_vnd: number;
    total_amount_vnd: number;
  };
  customer: {
    id: number | string;
    full_name: string;
    phone: string | null;
    created: boolean;
  } | null;
  loyalty: {
    applied: boolean;
    stamp_count: number;
    redeemed: boolean;
  };
}

export interface UpdateOrderPayload {
  customer_name?: string;
  delivery_address?: string | null;
  delivery_scheduled_at?: string;
  delivery_method?: "INTERNAL_BIKE" | "SELF_PICKUP";
  allow_wait_next_batch?: boolean;
  force_loyalty_redeem?: boolean;
  note?: string | null;
  items?: OrderItemInput[];
}

export function fetchOrders(
  params: ListOrdersParams = {},
): Promise<ListOrdersResponse> {
  const qs = new URLSearchParams();
  if (params.branch_id) qs.set("branch_id", String(params.branch_id));
  if (params.status) qs.set("status", params.status);
  if (params.delivery_method) qs.set("delivery_method", params.delivery_method);
  if (params.payment_status) qs.set("payment_status", params.payment_status);
  if (params.q) qs.set("q", params.q);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));

  const query = qs.toString();
  return apiRequest<ListOrdersResponse>(`/orders${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export function fetchOrderDetail(id: string | number): Promise<OrderDetail> {
  return apiRequest<OrderDetail>(`/orders/${id}`, { method: "GET" });
}

export function createOrder(
  payload: CreateOrderPayload,
): Promise<OrderDetail> {
  return apiRequest<OrderDetail>("/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createCounterSale(
  payload: CreateCounterSalePayload,
): Promise<OrderDetail> {
  return apiRequest<OrderDetail>("/orders/counter-sales", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateOrder(
  id: string | number,
  payload: UpdateOrderPayload,
): Promise<OrderDetail> {
  return apiRequest<OrderDetail>(`/orders/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function overrideOrderFreeship(
  id: string | number,
  reason: string,
): Promise<{
  id: number | string;
  shipping_fee_customer_vnd: number;
  total_payable_vnd: number;
  is_freeship_overridden: boolean;
}> {
  return apiRequest(`/orders/${id}/override-freeship`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function cancelOrder(
  id: string | number,
  reason?: string | null,
): Promise<{
  id: number | string;
  status: string;
  payment_status: string;
  restocked_quantity: number;
  loyalty_reverted: boolean;
}> {
  return apiRequest(`/orders/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason: reason ?? null }),
  });
}

export function createHistoricalOrder(
  payload: CreateHistoricalOrderPayload,
): Promise<CreateHistoricalOrderResponse> {
  return apiRequest<CreateHistoricalOrderResponse>("/orders/historical", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
