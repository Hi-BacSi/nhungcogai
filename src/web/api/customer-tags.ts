/**
 * api/customer-tags.ts — Gọi HTTP danh mục nhãn khách hàng dùng chung (UC-35, SCR-16).
 */

import { apiRequest } from "./client";

export interface CustomerTagItem {
  id: number;
  name: string;
  is_active: boolean;
  created_by_user_id: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CustomerTagsResponse {
  data: CustomerTagItem[];
}

export interface UpdateCustomerTagResponse {
  tag: CustomerTagItem;
  updated_customers_count: number;
}

export function fetchCustomerTags(isActive?: boolean): Promise<CustomerTagsResponse> {
  const query = isActive === undefined ? "" : `?is_active=${isActive ? "true" : "false"}`;
  return apiRequest<CustomerTagsResponse>(`/customer-tags${query}`);
}

export function createCustomerTag(name: string): Promise<{ tag: CustomerTagItem }> {
  return apiRequest<{ tag: CustomerTagItem }>("/customer-tags", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function updateCustomerTag(
  id: number,
  payload: { name?: string; is_active?: boolean },
): Promise<UpdateCustomerTagResponse> {
  return apiRequest<UpdateCustomerTagResponse>(`/customer-tags/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
