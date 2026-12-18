/**
 * api/customers.ts — Tra cứu gợi ý khách hàng theo SĐT/tên (tối đa 5 dòng, UC-09).
 */

import { apiRequest } from "./client";

export interface CustomerSuggestion {
  id: number | string;
  phone: string;
  phone_masked: string;
  full_name: string;
  default_address: string | null;
  loyalty_stamp_count: number;
  care_owner_user_id: number | string;
  last_order_at: string | null;
  last_order_code: string | null;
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
