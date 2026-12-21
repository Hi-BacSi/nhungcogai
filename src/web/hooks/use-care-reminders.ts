"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type AuthBranchSummary, type MeResponse } from "@/api/auth";
import {
  fetchCareReminders,
  type CareReminderDueScope,
  type CareReminderItem,
} from "@/api/care-reminders";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

export type CareReminderFilterParams = {
  due_scope: CareReminderDueScope;
  branch_id: string;
  status: string;
  q: string;
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

export function useCareReminders(initial?: Partial<CareReminderFilterParams>) {
  const [params, setParamsState] = useState<CareReminderFilterParams>({
    due_scope: initial?.due_scope ?? "today",
    branch_id: initial?.branch_id ?? "",
    status: initial?.status ?? "",
    q: initial?.q ?? "",
    page: initial?.page ?? 1,
    limit: initial?.limit ?? 20,
  });
  const [me, setMe] = useState<MeResponse | null>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [meError, setMeError] = useState<UiActionError | null>(null);
  const [items, setItems] = useState<CareReminderItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<UiActionError | null>(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setParams = useCallback(
    (next: Partial<CareReminderFilterParams> | ((prev: CareReminderFilterParams) => CareReminderFilterParams)) => {
      setParamsState((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
    },
    [],
  );

  const loadMe = useCallback(async () => {
    setMeError(null);
    setMeLoaded(false);
    setLoading(true);
    try {
      const res = await getMe({ skipUnauthorizedRedirect: true });
      if (!mountedRef.current) return;
      setMe(res);
      setMeLoaded(true);
    } catch (err) {
      if (!mountedRef.current) return;
      setMeError(toUiErrorState(err));
      setMeLoaded(true);
      setLoading(false);
    }
  }, []);

  const loadList = useCallback(async (current: CareReminderFilterParams, silent = false) => {
    const reqId = ++requestIdRef.current;
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetchCareReminders({
        due_scope: current.due_scope,
        branch_id: current.branch_id || undefined,
        status: current.status || undefined,
        q: current.q.trim() || undefined,
        page: current.page,
        limit: current.limit,
      });
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setItems(res.data ?? []);
      setMeta(res.meta ?? DEFAULT_META);
    } catch (err) {
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && reqId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  const hasLoadedRef = useRef(false);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const roleCodes = useMemo(
    () => new Set((me?.roles ?? []).map((r) => r.role_code)),
    [me],
  );
  const isAdmin = roleCodes.has("ADMIN");
  const canView = roleCodes.has("ADMIN") || roleCodes.has("SALE_CSKH");
  const branches: AuthBranchSummary[] = me?.allowed_branches ?? [];

  useEffect(() => {
    if (!meLoaded) return;
    if (meError || !canView) {
      setLoading(false);
      return;
    }
    const silent = hasLoadedRef.current;
    hasLoadedRef.current = true;
    void loadList(params, silent);
  }, [meLoaded, meError, canView, params, loadList]);

  const reload = useCallback(() => {
    void loadList(params, items.length > 0);
  }, [loadList, params, items.length]);

  return {
    me,
    meLoaded,
    meError,
    reloadMe: loadMe,
    isAdmin,
    canView,
    branches,
    params,
    setParams,
    items,
    meta,
    loading,
    refreshing,
    error,
    reload,
  };
}
