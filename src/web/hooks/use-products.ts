"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError } from "@/api/client";
import {
  createCombo,
  createProduct,
  fetchProducts,
  updateCombo,
  updateProduct,
  updateProductStatus,
  type CreateComboPayload,
  type CreateProductPayload,
  type ProductItem,
  type ProductListParams,
  type ProductStatus,
  type UpdateComboPayload,
  type UpdateProductPayload,
} from "@/api/products";
import type { PaginationMeta } from "@/components/ui/Pagination";

export interface UiErrorState {
  code?: string | null;
  message: string;
}

export type ProductFilterParams = {
  q: string;
  status: ProductStatus | "";
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = {
  page: 1,
  limit: 20,
  total: 0,
  total_pages: 1,
};

/**
 * Hook quản lý danh mục sản phẩm & combo cho SCR-02 (UC-02).
 * Đủ 4 UI states (loading/error/empty/data) và các mutation tự refetch sau khi lưu.
 */
export function useProducts(initialParams: Partial<ProductFilterParams> = {}) {
  const [params, setParamsState] = useState<ProductFilterParams>({
    q: initialParams.q ?? "",
    status: initialParams.status ?? "",
    page: initialParams.page ?? 1,
    limit: initialParams.limit ?? 20,
  });
  const [items, setItems] = useState<ProductItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiErrorState | null>(null);

  const setParams = useCallback(
    (
      next:
        | Partial<ProductFilterParams>
        | ((prev: ProductFilterParams) => ProductFilterParams),
    ) => {
      setParamsState((prev) =>
        typeof next === "function" ? next(prev) : { ...prev, ...next },
      );
    },
    [],
  );

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const apiParams: ProductListParams = {
        q: params.q || null,
        status: params.status || null,
        page: params.page,
        limit: params.limit,
      };
      const res = await fetchProducts(apiParams);
      setItems(res.data);
      setMeta(res.meta);
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({
          code: "APP-000",
          message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [params.q, params.status, params.page, params.limit]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const saveProduct = useCallback(
    async (
      payload: CreateProductPayload | UpdateProductPayload,
      productId?: number | string,
    ) => {
      if (productId !== undefined) {
        await updateProduct(productId, payload as UpdateProductPayload);
      } else {
        await createProduct(payload as CreateProductPayload);
      }
      await refetch();
    },
    [refetch],
  );

  const toggleProductStatus = useCallback(
    async (productId: number | string, status: ProductStatus) => {
      await updateProductStatus(productId, status);
      await refetch();
    },
    [refetch],
  );

  const saveCombo = useCallback(
    async (
      payload: CreateComboPayload | UpdateComboPayload,
      comboId?: number | string,
      productId?: number | string,
    ) => {
      if (comboId !== undefined) {
        await updateCombo(comboId, payload as UpdateComboPayload);
      } else {
        if (productId === undefined) {
          throw new Error("Thiếu sản phẩm cho combo.");
        }
        await createCombo(productId, payload as CreateComboPayload);
      }
      await refetch();
    },
    [refetch],
  );

  return {
    items,
    meta,
    loading,
    error,
    params,
    setParams,
    refetch,
    saveProduct,
    toggleProductStatus,
    saveCombo,
  };
}

export default useProducts;
