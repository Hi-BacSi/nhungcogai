/**
 * api/recipes.ts — Hàm gọi HTTP cho Định mức công thức (UC-39, SCR-20).
 * Chỉ gọi qua `apiRequest` trong `@/api/client`; không giữ state React.
 */

import { apiRequest } from "./client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export interface RecipeItemLine {
  ingredient_id: number;
  ingredient_code?: string;
  ingredient_name?: string;
  unit?: string;
  quantity_per_batch: number;
}

export interface RecipeItem {
  id: number;
  branch_id: number;
  branch_code?: string;
  branch_name?: string;
  product_id: number;
  product_name?: string;
  name: string;
  standard_output_quantity: number;
  is_active: boolean;
  created_by_user_id?: number;
  created_by_name?: string;
  items: RecipeItemLine[];
  created_at?: string;
  updated_at?: string;
}

export interface RecipeListResponse {
  data: RecipeItem[];
  meta: PaginationMeta;
}

export interface RecipeDetailResponse {
  recipe: RecipeItem;
  items: RecipeItemLine[];
}

export interface CreateRecipeInput {
  branch_id: number;
  product_id: number;
  name: string;
  standard_output_quantity: number;
  items: Array<{ ingredient_id: number; quantity_per_batch: number }>;
}

export interface UpdateRecipeInput {
  name?: string;
  standard_output_quantity?: number;
  items?: Array<{ ingredient_id: number; quantity_per_batch: number }>;
  is_active?: boolean;
}

export function fetchRecipes(params: {
  branch_id?: number | null;
  product_id?: number | null;
  is_active?: boolean;
  page?: number;
  limit?: number;
} = {}): Promise<RecipeListResponse> {
  const search = new URLSearchParams();
  if (params.branch_id) search.set("branch_id", String(params.branch_id));
  if (params.product_id) search.set("product_id", String(params.product_id));
  if (params.is_active !== undefined) search.set("is_active", String(params.is_active));
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<RecipeListResponse>(`/recipes${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function fetchRecipeById(id: number): Promise<RecipeDetailResponse> {
  return apiRequest<RecipeDetailResponse>(`/recipes/${id}`, {
    method: "GET",
  });
}

export function createRecipe(payload: CreateRecipeInput): Promise<RecipeItem> {
  return apiRequest<RecipeItem>("/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateRecipe(id: number, payload: UpdateRecipeInput): Promise<RecipeItem> {
  return apiRequest<RecipeItem>(`/recipes/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
