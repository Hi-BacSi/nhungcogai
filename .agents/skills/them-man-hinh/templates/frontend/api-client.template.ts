/**
 * Template API Client — Đặt tại `src/web/api/<domain>.ts`
 * Quy ước: Mọi request bắt buộc đi qua `apiRequest` từ `@/api/client`, KHÔNG gọi `fetch` trực tiếp.
 */

import { apiRequest } from "@/api/client";

export interface DomainItem {
  id: number;
  branch_id: number;
  name: string;
  amount_vnd: number;
  created_at: string;
}

export interface ListDomainParams {
  branch_id?: number;
  q?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; total_pages: number };
}

export function listDomainItems(params: ListDomainParams = {}) {
  const qs = new URLSearchParams();
  if (params.branch_id) qs.set("branch_id", String(params.branch_id));
  if (params.q) qs.set("q", params.q);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<PaginatedResponse<DomainItem>>(`/api/<domain>${suffix}`);
}

export function getDomainDetail(id: number) {
  return apiRequest<DomainItem>(`/api/<domain>/${id}`);
}
