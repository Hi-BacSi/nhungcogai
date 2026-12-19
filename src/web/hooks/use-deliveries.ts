"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "../api/client";
import {
  collectPayment,
  failDelivery,
  listDeliveries,
  startDelivery,
  type CollectPaymentPayload,
  type CollectPaymentResult,
  type DeliveryCard,
} from "../api/deliveries";
import type { PaginationMeta } from "../components/ui/Pagination";
import type { UiErrorState } from "./use-orders";

export type DeliveryTab = "active" | "completed_today" | "failed";

export interface UseDeliveriesParams {
  tab: DeliveryTab;
  branch_id?: string | number | null;
  q?: string | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  limit?: number;
}

function formatDateYmd(date: Date): string {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(0, 10);
}

export function getDefaultDeliveryDateRange(): { from: string; to: string } {
  const today = formatDateYmd(new Date());
  const weekAgo = formatDateYmd(new Date(Date.now() - 7 * 86400000));
  return { from: weekAgo, to: today };
}

function resolveStatusByTab(tab: DeliveryTab): string {
  if (tab === "completed_today") return "COMPLETED";
  if (tab === "failed") return "DELIVERY_FAILED";
  return "READY_FOR_DELIVERY,DELIVERING";
}

/**
 * Hook đọc danh sách đơn giao (`SCR-08` — GET /api/deliveries) + 2 thao tác của Shipper.
 * Dùng `requestIdRef` chống race khi đổi tab/bộ lọc liên tiếp và `mountedRef` chống setState sau unmount.
 */
export function useDeliveries(params: UseDeliveriesParams) {
  const [data, setData] = useState<DeliveryCard[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<UiErrorState | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<UiErrorState | null>(null);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refetch = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  const clearActionError = useCallback(() => setActionError(null), []);

  const today = formatDateYmd(new Date());
  const tab = params.tab;
  const status = resolveStatusByTab(tab);
  const branchId = params.branch_id ?? null;
  const q = params.q ?? null;
  const from = tab === "completed_today" ? today : params.from ?? null;
  const to = tab === "completed_today" ? today : params.to ?? null;
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    listDeliveries({
      branch_id: branchId,
      status,
      q,
      from,
      to,
      page,
      limit,
    })
      .then((res) => {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;
        setData(res.data);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;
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
        if (!mountedRef.current || requestId !== requestIdRef.current) return;
        setIsLoading(false);
      });
  }, [branchId, status, q, from, to, page, limit, reloadTick]);

  const toActionError = useCallback((err: unknown): UiErrorState => {
    if (err instanceof ApiError) {
      return { code: err.code, message: err.message };
    }
    return {
      code: "APP-000",
      message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
    };
  }, []);

  const submitStartDelivery = useCallback(
    async (orderId: string | number): Promise<boolean> => {
      setActionLoadingId(String(orderId));
      setActionError(null);
      try {
        await startDelivery(orderId);
        refetch();
        return true;
      } catch (err) {
        setActionError(toActionError(err));
        return false;
      } finally {
        if (mountedRef.current) setActionLoadingId(null);
      }
    },
    [refetch, toActionError],
  );

  const submitFailDelivery = useCallback(
    async (orderId: string | number, reason: string): Promise<boolean> => {
      setActionLoadingId(String(orderId));
      setActionError(null);
      try {
        await failDelivery(orderId, { reason });
        refetch();
        return true;
      } catch (err) {
        setActionError(toActionError(err));
        return false;
      } finally {
        if (mountedRef.current) setActionLoadingId(null);
      }
    },
    [refetch, toActionError],
  );

  const submitCollectPayment = useCallback(
    async (
      orderId: string | number,
      payload: CollectPaymentPayload,
    ): Promise<CollectPaymentResult | null> => {
      setActionLoadingId(String(orderId));
      setActionError(null);
      try {
        const res = await collectPayment(orderId, payload);
        refetch();
        return res;
      } catch (err) {
        setActionError(toActionError(err));
        return null;
      } finally {
        if (mountedRef.current) setActionLoadingId(null);
      }
    },
    [refetch, toActionError],
  );

  return {
    data,
    meta,
    isLoading,
    error,
    refetch,
    actionLoadingId,
    actionError,
    clearActionError,
    submitStartDelivery,
    submitFailDelivery,
    submitCollectPayment,
  };
}

export default useDeliveries;
