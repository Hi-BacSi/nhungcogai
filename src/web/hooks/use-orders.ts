"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError } from "../api/client";
import {
  fetchOrders,
  type ListOrdersParams,
  type OrderSummary,
} from "../api/orders";
import type { PaginationMeta } from "../components/ui/Pagination";

export interface UiErrorState {
  code?: string | null;
  message: string;
}

/**
 * Hook đọc danh sách đơn hàng từ GET /api/orders (`SCR-05`).
 * Mọi con số phân trang đều đọc thẳng từ `meta` API, không tự tính ở client.
 */
export function useOrders(params: ListOrdersParams) {
  const [data, setData] = useState<OrderSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<UiErrorState | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const refetch = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  const branchId = params.branch_id ?? null;
  const status = params.status ?? null;
  const deliveryMethod = params.delivery_method ?? null;
  const paymentStatus = params.payment_status ?? null;
  const q = params.q ?? null;
  const from = params.from ?? null;
  const to = params.to ?? null;
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    fetchOrders({
      branch_id: branchId,
      status,
      delivery_method: deliveryMethod,
      payment_status: paymentStatus,
      q,
      from,
      to,
      page,
      limit,
    })
      .then((res) => {
        if (!active) return;
        setData(res.data);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError) {
          setError({ code: err.code, message: err.message });
        } else {
          setError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    branchId,
    status,
    deliveryMethod,
    paymentStatus,
    q,
    from,
    to,
    page,
    limit,
    reloadTick,
  ]);

  return { data, meta, isLoading, error, refetch };
}

export default useOrders;
