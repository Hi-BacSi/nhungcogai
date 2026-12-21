"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  fetchInventoryBatches,
  type ExpiryStatus,
  type InventoryBatchItem,
  type InventoryListParams,
  type InventorySummary,
} from "@/api/inventory";
import type { PaginationMeta } from "@/components/ui/Pagination";
import {
  useInventoryReference,
  type InventoryUiErrorState,
} from "@/hooks/use-inventory-reference";
import { toUiErrorState } from "@/lib/api-error";

export type UiErrorState = InventoryUiErrorState;

export type InventoryFilterParams = {
  q: string;
  branch_id: string;
  product_id: string;
  status: ExpiryStatus | "";
  include_empty: boolean;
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

const DEFAULT_SUMMARY: InventorySummary = {
  available_quantity: 0,
  expiring_soon_quantity: 0,
  expired_quantity: 0,
};

/**
 * Nạp dữ liệu nền cho `SCR-04` (qua `useInventoryReference`) và quản lý
 * danh sách lô tồn kho FEFO kèm 3 chỉ số tổng hợp.
 *
 * `requestIdRef` chống race khi người dùng đổi bộ lọc liên tiếp: chỉ phản hồi của
 * lượt gọi mới nhất được ghi vào state.
 */
export function useInventory(initialParams: Partial<InventoryFilterParams> = {}) {
  const [params, setParamsState] = useState<InventoryFilterParams>({
    q: initialParams.q ?? "",
    branch_id: initialParams.branch_id ?? "",
    product_id: initialParams.product_id ?? "",
    status: initialParams.status ?? "",
    include_empty: initialParams.include_empty ?? false,
    from: initialParams.from ?? "",
    to: initialParams.to ?? "",
    page: initialParams.page ?? 1,
    limit: initialParams.limit ?? 20,
  });

  const { me, products, initError, reloadReferenceData } = useInventoryReference();

  const [items, setItems] = useState<InventoryBatchItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [summary, setSummary] = useState<InventorySummary>(DEFAULT_SUMMARY);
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
        | Partial<InventoryFilterParams>
        | ((prev: InventoryFilterParams) => InventoryFilterParams),
    ) => {
      setParamsState((prev) =>
        typeof next === "function" ? next(prev) : { ...prev, ...next },
      );
    },
    [],
  );

  const refetch = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const apiParams: InventoryListParams = {
        branch_id: params.branch_id || null,
        product_id: params.product_id || null,
        status: params.status || null,
        include_empty: params.include_empty,
        q: params.q || null,
        from: params.from || null,
        to: params.to || null,
        page: params.page,
        limit: params.limit,
      };
      const res = await fetchInventoryBatches(apiParams);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setItems(res.data);
      setMeta(res.meta);
      setSummary(res.summary);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [
    params.branch_id,
    params.product_id,
    params.status,
    params.include_empty,
    params.q,
    params.from,
    params.to,
    params.page,
    params.limit,
  ]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const roleCodes = useMemo(
    () => new Set((me?.roles ?? []).map((role) => role.role_code)),
    [me],
  );

  return {
    me,
    roleCodes,
    products,
    branches: me?.allowed_branches ?? [],
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    reloadReferenceData,
  };
}

export default useInventory;
