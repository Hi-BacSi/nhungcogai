"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import { ApiError } from "@/api/client";
import {
  fetchBranchesForMarketing,
  fetchMarketingExpenses,
  type BranchOption,
  type MarketingExpenseCategory,
  type MarketingExpenseItem,
  type MarketingExpenseListParams,
  type MarketingExpenseSummary,
} from "@/api/marketing-expenses";
import { getMonthBoundsVn } from "@/components/features/marketing-expenses/marketing-expense-utils";
import type { PaginationMeta } from "@/components/ui/Pagination";

export interface UiErrorState {
  code?: string | null;
  message: string;
}

export type MarketingExpenseFilterParams = {
  branch_id: string;
  category: MarketingExpenseCategory | "";
  from: string;
  to: string;
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };
const DEFAULT_SUMMARY: MarketingExpenseSummary = {
  total_amount_vnd: 0,
  by_branch: [],
};

function toUiError(err: unknown): UiErrorState {
  if (err instanceof ApiError) return { code: err.code, message: err.message };
  return {
    code: "APP-000",
    message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
  };
}

export function useMarketingExpenses(
  initialParams: Partial<MarketingExpenseFilterParams> = {},
) {
  const monthBounds = useMemo(() => getMonthBoundsVn(), []);
  const [params, setParamsState] = useState<MarketingExpenseFilterParams>({
    branch_id: initialParams.branch_id ?? "",
    category: initialParams.category ?? "",
    from: initialParams.from ?? monthBounds.monthStart,
    to: initialParams.to ?? monthBounds.today,
    page: initialParams.page ?? 1,
    limit: initialParams.limit ?? 20,
  });
  const [me, setMe] = useState<MeResponse | null>(null);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [initError, setInitError] = useState<UiErrorState | null>(null);
  const [items, setItems] = useState<MarketingExpenseItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [summary, setSummary] = useState<MarketingExpenseSummary>(DEFAULT_SUMMARY);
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
        | Partial<MarketingExpenseFilterParams>
        | ((prev: MarketingExpenseFilterParams) => MarketingExpenseFilterParams),
    ) => {
      setParamsState((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
    },
    [],
  );

  const loadInit = useCallback(async () => {
    setInitError(null);
    try {
      const meRes = await getMe({ skipUnauthorizedRedirect: true });
      if (!mountedRef.current) return;
      setMe(meRes);

      const hasRole = (meRes.roles ?? []).some(
        (r) => r.role_code === "ADMIN" || r.role_code === "ACCOUNTANT",
      );
      if (!hasRole) {
        setBranches([]);
        return;
      }

      try {
        const branchRes = await fetchBranchesForMarketing();
        if (!mountedRef.current) return;
        if (branchRes.data?.length > 0) {
          setBranches(branchRes.data);
        } else {
          setBranches(meRes.allowed_branches ?? []);
        }
      } catch {
        if (!mountedRef.current) return;
        setBranches(meRes.allowed_branches ?? []);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setInitError(toUiError(err));
    }
  }, []);

  useEffect(() => {
    void loadInit();
  }, [loadInit]);

  const roleCodes = useMemo(() => new Set((me?.roles ?? []).map((r) => r.role_code)), [me]);
  const canView = roleCodes.has("ADMIN") || roleCodes.has("ACCOUNTANT");
  const canCreate = canView;

  const refetch = useCallback(async () => {
    if (!me || !canView) {
      setLoading(false);
      return;
    }
    if (params.from && params.to && params.from > params.to) {
      setLoading(false);
      setError({
        code: "VAL-005",
        message:
          "Khoảng thời gian không hợp lệ: ngày bắt đầu không được sau ngày kết thúc và tối đa 366 ngày.",
      });
      return;
    }
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const apiParams: MarketingExpenseListParams = {
        branch_id: params.branch_id || null,
        category: params.category || null,
        from: params.from || null,
        to: params.to || null,
        page: params.page,
        limit: params.limit,
      };
      const res = await fetchMarketingExpenses(apiParams);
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
  }, [me, canView, params.branch_id, params.category, params.from, params.to, params.page, params.limit]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return {
    me,
    branches,
    canView,
    canCreate,
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    reloadInit: loadInit,
  };
}
