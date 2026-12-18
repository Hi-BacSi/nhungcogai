/**
 * api/products.ts — Gọi API danh mục sản phẩm & combo dùng cho form tạo đơn (UC-09).
 */

import { apiRequest } from "./client";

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
  unit_sale_price_vnd: number;
  is_loyalty_eligible: boolean;
  combos: ProductComboOption[];
}

export function fetchProductOptions(): Promise<{ data: ProductOption[] }> {
  return apiRequest<{ data: ProductOption[] }>("/products/options", {
    method: "GET",
  });
}
