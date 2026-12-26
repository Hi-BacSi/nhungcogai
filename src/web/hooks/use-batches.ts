"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import {
  createBatch,
  fetchBatches,
  previewRecipeBatch,
  type BatchItem,
  type BatchListParams,
  type CreateBatchPayload,
  type RecipePreviewResponse,
} from "@/api/batches";
import { ApiError } from "@/api/client";
import { fetchProductOptions, type ProductOption } from "@/api/products";
import type { PaginationMeta } from "@/components/ui/Pagination";

export interface UiErrorState {
  code?: string | null;
  message: string;
}

export type BatchFilterParams = {
  q: string;
  branch_id: string;
  product_id: string;
  from: string;
  to: string;
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = {
  page: 1,
  limit: 20,
  total: 0,
  total_pages: 0,
};

function toUiError(err: unknown): UiErrorState {
  if (err instanceof ApiError) return { code: err.code, message: err.message };
  return {
    code: "APP-000",
    message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
  };
}

/**
 * Nạp dữ liệu nền cho `SCR-03` (phiên đăng nhập + danh mục sản phẩm cho ô chọn)
 * và quản lý danh sách mẻ nấu có lọc + phân trang (đọc `meta` từ API).
 *
 * `initError` (dữ liệu nền) tách riêng khỏi `error` (danh sách) để một lỗi phụ
 * không che mất bảng lịch sử đang có dữ liệu.
 */
export function useBatches(initialParams: Partial<BatchFilterParams> = {}) {
  const [params, setParamsState] = useState<BatchFilterParams>({
    q: initialParams.q ?? "",
    branch_id: initialParams.branch_id ?? "",
    product_id: initialParams.product_id ?? "",
    from: initialParams.from ?? "",
    to: initialParams.to ?? "",
    page: initialParams.page ?? 1,
    limit: initialParams.limit ?? 20,
  });

  const [me, setMe] = useState<MeResponse | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [initError, setInitError] = useState<UiErrorState | null>(null);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiErrorState | null>(null);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setParams = useCallback(
    (
      next:
        | Partial<BatchFilterParams>
        | ((prev: BatchFilterParams) => BatchFilterParams),
    ) => {
      setParamsState((prev) =>
        typeof next === "function" ? next(prev) : { ...prev, ...next },
      );
    },
    [],
  );

  const loadReferenceData = useCallback(() => {
    setInitError(null);
    Promise.all([getMe({ skipUnauthorizedRedirect: true }), fetchProductOptions()])
      .then(([meRes, productRes]) => {
        if (!mountedRef.current) return;
        setMe(meRes);
        setProducts(productRes.data);
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        setInitError(toUiError(err));
      });
  }, []);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  const refetch = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const apiParams: BatchListParams = {
        branch_id: params.branch_id || null,
        product_id: params.product_id || null,
        q: params.q || null,
        from: params.from || null,
        to: params.to || null,
        page: params.page,
        limit: params.limit,
      };
      const res = await fetchBatches(apiParams);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setItems(res.data);
      setMeta(res.meta);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(toUiError(err));
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [
    params.branch_id,
    params.product_id,
    params.q,
    params.from,
    params.to,
    params.page,
    params.limit,
  ]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const createNewBatch = useCallback(
    async (payload: CreateBatchPayload): Promise<BatchItem> => {
      const created = await createBatch(payload);
      await refetch();
      return created;
    },
    [refetch],
  );

  const roleCodes = useMemo(
    () => new Set((me?.roles ?? []).map((role) => role.role_code)),
    [me],
  );

  const previewBatchRecipe = useCallback(
    (
      payload: Parameters<typeof previewRecipeBatch>[0],
    ): Promise<RecipePreviewResponse> => previewRecipeBatch(payload),
    [],
  );

  return {
    me,
    roleCodes,
    products,
    branches: me?.allowed_branches ?? [],
    items,
    meta,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    reloadReferenceData: loadReferenceData,
    createNewBatch,
    previewBatchRecipe,
  };
}

export default useBatches;