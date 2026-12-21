"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import { ApiError } from "@/api/client";
import { fetchInventoryBatches, type InventoryBatchItem } from "@/api/inventory";
import {
  fetchLosses,
  type LossItem,
  type LossListParams,
  type LossReasonCode,
  type LossSummary,
} from "@/api/losses";
import type { PaginationMeta } from "@/components/ui/Pagination";

export interface UiErrorState {
  code?: string | null;
  message: string;
}

export type LossFilterParams = {
  branch_id: string;
  reason_code: LossReasonCode | "";
  q: string;
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };
const DEFAULT_SUMMARY: LossSummary = { total_quantity: 0, total_loss_value_vnd: 0 };

function toUiError(err: unknown): UiErrorState {
  if (err instanceof ApiError) return { code: err.code, message: err.message };
  return {
    code: "APP-000",
    message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
  };
}

export function useLosses(initialParams: Partial<LossFilterParams> = {}) {
  const [params, setParamsState] = useState<LossFilterParams>({
    branch_id: initialParams.branch_id ?? "",
    reason_code: initialParams.reason_code ?? "",
    q: initialParams.q ?? "",
    page: initialParams.page ?? 1,
    limit: initialParams.limit ?? 20,
  });
  const [me, setMe] = useState<MeResponse | null>(null);
  const [batches, setBatches] = useState<InventoryBatchItem[]>([]);
  const [initError, setInitError] = useState<UiErrorState | null>(null);
  const [items, setItems] = useState<LossItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [summary, setSummary] = useState<LossSummary>(DEFAULT_SUMMARY);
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
    (next: Partial<LossFilterParams> | ((prev: LossFilterParams) => LossFilterParams)) => {
      setParamsState((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
    },
    [],
  );

  const loadReference = useCallback(async () => {
    setInitError(null);
    try {
      const meRes = await getMe({ skipUnauthorizedRedirect: true });
      if (!mountedRef.current) return;
      setMe(meRes);
      const isShipperOnly =
        meRes.roles.length === 1 && meRes.roles[0]?.role_code === "SHIPPER";
      const hasAccess = meRes.roles.some((r) =>
        ["ADMIN", "BRANCH_OPS", "ACCOUNTANT"].includes(r.role_code),
      );
      if (!isShipperOnly && hasAccess) {
        const batchRes = await fetchInventoryBatches({ include_empty: false, limit: 100 });
        if (!mountedRef.current) return;
        setBatches(batchRes.data);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setInitError(toUiError(err));
    }
  }, []);

  useEffect(() => {
    void loadReference();
  }, [loadReference]);

  const roleCodes = useMemo(() => new Set((me?.roles ?? []).map((r) => r.role_code)), [me]);
  const canWrite = roleCodes.has("ADMIN") || roleCodes.has("BRANCH_OPS");
  const canView = canWrite || roleCodes.has("ACCOUNTANT");

  const refetch = useCallback(async () => {
    if (!me || !canView) {
      setLoading(false);
      return;
    }
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const apiParams: LossListParams = {
        branch_id: params.branch_id || null,
        reason_code: params.reason_code || null,
        q: params.q || null,
        page: params.page,
        limit: params.limit,
      };
      const res = await fetchLosses(apiParams);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setItems(res.data);
      setMeta(res.meta);
      setSummary(res.summary);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(toUiError(err));
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) setLoading(false);
    }
  }, [me, canView, params.branch_id, params.reason_code, params.q, params.page, params.limit]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return {
    me,
    roleCodes,
    branches: me?.allowed_branches ?? [],
    batches,
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    canWrite,
    canView,
    refetch,
    reloadReference: loadReference,
  };
}
