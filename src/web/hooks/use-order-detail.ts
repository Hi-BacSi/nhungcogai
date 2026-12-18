"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError } from "../api/client";
import {
  cancelOrder,
  fetchOrderDetail,
  overrideOrderFreeship,
  type OrderDetail,
} from "../api/orders";
import type { UiErrorState } from "./use-orders";

/**
 * Hook quản lý chi tiết một đơn hàng (`SCR-07`) + 2 thao tác nhạy cảm:
 * duyệt miễn phí ship (ADMIN) và hủy đơn.
 */
export function useOrderDetail(orderId: string | number | null) {
  const [data, setData] = useState<OrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(orderId));
  const [error, setError] = useState<UiErrorState | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<UiErrorState | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const refetch = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!orderId) {
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    setError(null);

    fetchOrderDetail(orderId)
      .then((res) => {
        if (active) setData(res);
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
  }, [orderId, reloadTick]);

  const submitOverrideFreeship = useCallback(
    async (reason: string): Promise<boolean> => {
      if (!orderId) return false;
      setActionLoading(true);
      setActionError(null);
      try {
        await overrideOrderFreeship(orderId, reason);
        refetch();
        return true;
      } catch (err) {
        if (err instanceof ApiError) {
          setActionError({ code: err.code, message: err.message });
        } else {
          setActionError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
        return false;
      } finally {
        setActionLoading(false);
      }
    },
    [orderId, refetch],
  );

  const submitCancelOrder = useCallback(
    async (reason?: string | null): Promise<boolean> => {
      if (!orderId) return false;
      setActionLoading(true);
      setActionError(null);
      try {
        await cancelOrder(orderId, reason);
        refetch();
        return true;
      } catch (err) {
        if (err instanceof ApiError) {
          setActionError({ code: err.code, message: err.message });
        } else {
          setActionError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
        return false;
      } finally {
        setActionLoading(false);
      }
    },
    [orderId, refetch],
  );

  const clearActionError = useCallback(() => setActionError(null), []);

  return {
    data,
    isLoading,
    error,
    refetch,
    actionLoading,
    actionError,
    clearActionError,
    submitOverrideFreeship,
    submitCancelOrder,
  };
}

export default useOrderDetail;
