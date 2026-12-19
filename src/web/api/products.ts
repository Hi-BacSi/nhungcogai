/**
 * api/products.ts — Gọi API danh mục sản phẩm & combo (UC-02, UC-09).
 *
 * Chỉ gọi qua `apiRequest` trong `@/api/client`; không giữ state React.
 */

import { apiRequest } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export type ProductStatus = "ACTIVE" | "DISCONTINUED";

export interface ProductComboOption {
  id: number | string;
  product_id: number | string;
  name: string;
  paid_quantity: number;
  bonus_quantity: number;
  combo_price_vnd: number;
}

export interface ProductOption {
  id: number | string;
  name: string;
  shelf_life_days: number;
  unit_sale_price_vnd: number;
  is_loyalty_eligible: boolean;
  /** Chỉ trả cho `ADMIN`/`BRANCH_OPS`/`ACCOUNTANT`; ẩn hoàn toàn với `SALE_CSKH`. */
  unit_ref_cost_vnd?: number;
  combos: ProductComboOption[];
}

export interface ProductComboItem {
  id: number | string;
  product_id: number | string;
  name: string;
  paid_quantity: number;
  bonus_quantity: number;
  combo_price_vnd: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProductComboRow extends ProductComboItem {
  product_name: string;
}

export interface ProductItem {
  id: number | string;
  name: string;
  shelf_life_days: number;
  expiring_soon_days: number;
  unit_sale_price_vnd: number;
  /** Có thể vắng mặt với `SALE_CSKH` do backend lược bỏ hoàn toàn. */
  unit_ref_cost_vnd?: number;
  status: ProductStatus;
  is_loyalty_eligible: boolean;
  combos: ProductComboItem[];
  created_at?: string;
  updated_at?: string;
}

export interface ProductListParams {
  q?: string | null;
  status?: ProductStatus | null;
  sort?: string;
  fields?: string;
  page?: number;
  limit?: number;
}

export interface ProductListResponse {
  data: ProductItem[];
  meta: PaginationMeta;
}

export interface CreateProductPayload {
  name: string;
  shelf_life_days: number;
  expiring_soon_days?: number;
  unit_sale_price_vnd: number;
  unit_ref_cost_vnd: number;
  is_loyalty_eligible?: boolean;
}

export type UpdateProductPayload = Partial<CreateProductPayload>;

export interface CreateComboPayload {
  name: string;
  paid_quantity: number;
  bonus_quantity: number;
  combo_price_vnd: number;
  is_active?: boolean;
}

export type UpdateComboPayload = Partial<CreateComboPayload>;

export function fetchProductOptions(): Promise<{ data: ProductOption[] }> {
  return apiRequest<{ data: ProductOption[] }>("/products/options", {
    method: "GET",
  });
}

export function fetchProducts(
  params: ProductListParams = {},
): Promise<ProductListResponse> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  if (params.sort) search.set("sort", params.sort);
  if (params.fields) search.set("fields", params.fields);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<ProductListResponse>(`/products${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function createProduct(
  payload: CreateProductPayload,
): Promise<ProductItem> {
  return apiRequest<ProductItem>("/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProduct(
  productId: number | string,
  payload: UpdateProductPayload,
): Promise<ProductItem> {
  return apiRequest<ProductItem>(`/products/${productId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function updateProductStatus(
  productId: number | string,
  status: ProductStatus,
): Promise<{ id: number | string; status: ProductStatus }> {
  return apiRequest<{ id: number | string; status: ProductStatus }>(
    `/products/${productId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

export function createCombo(
  productId: number | string,
  payload: CreateComboPayload,
): Promise<ProductComboItem> {
  return apiRequest<ProductComboItem>(`/products/${productId}/combos`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCombo(
  comboId: number | string,
  payload: UpdateComboPayload,
): Promise<ProductComboItem> {
  return apiRequest<ProductComboItem>(`/combos/${comboId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
