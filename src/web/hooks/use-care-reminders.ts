"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getMe, type AuthBranchSummary, type MeResponse } from "@/api/auth";
import {
  fetchCareReminders,
  recordCareOutcome,
  type CareReminderDueScope,
  type CareReminderItem,
  type RecordCareOutcomePayload,
  type RecordCareOutcomeResponse,
} from "@/api/care-reminders";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { mapApiError, toUiErrorState, type UiActionError } from "@/lib/api-error";

export type CareReminderFilterParams = {
  due_scope: CareReminderDueScope;
  branch_id: string;
  status: string;
  q: string;
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

/** Tải danh sách nhắc mua lại (đọc phân trang từ `meta` của API). */
function useCareReminderList(
  params: CareReminderFilterParams,
  enabled: boolean,
  loadMe: () => void,
  meError: UiActionError | null,
) {
  const [items, setItems] = useState<CareReminderItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<UiActionError | null>(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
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

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    if (meError) return;
    const silent = hasLoadedRef.current;
    hasLoadedRef.current = true;
    void loadList(params, silent);
  }, [enabled, meError, params, loadList, loadMe]);

  const reload = useCallback(() => {
    void loadList(params, items.length > 0);
  }, [loadList, params, items.length]);

  return { items, meta, loading, refreshing, error, reload };
}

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
  const [outcomeSubmitting, setOutcomeSubmitting] = useState(false);

  const setParams = useCallback(
    (
      next:
        | Partial<CareReminderFilterParams>
        | ((prev: CareReminderFilterParams) => CareReminderFilterParams),
    ) => {
      setParamsState((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
    },
    [],
  );

  const loadMe = useCallback(async () => {
    setMeError(null);
    setMeLoaded(false);
    try {
      const res = await getMe({ skipUnauthorizedRedirect: true });
      setMe(res);
      setMeLoaded(true);
    } catch (err) {
      setMeError(toUiErrorState(err));
      setMeLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const roleCodes = new Set((me?.roles ?? []).map((r) => r.role_code));
  const isAdmin = roleCodes.has("ADMIN");
  const canView = isAdmin || roleCodes.has("SALE_CSKH");
  const branches: AuthBranchSummary[] = me?.allowed_branches ?? [];

  const list = useCareReminderList(params, meLoaded && canView, loadMe, meError);

  const submitCareOutcome = useCallback(
    async (
      reminderId: number | string,
      payload: RecordCareOutcomePayload,
    ): Promise<RecordCareOutcomeResponse | null> => {
      setOutcomeSubmitting(true);
      try {
        const res = await recordCareOutcome(reminderId, payload);
        list.reload();
        return res;
      } catch (err) {
        const mapped = mapApiError(err);
        throw Object.assign(new Error(mapped.general.message), {
          code: mapped.general.code,
          fieldErrors: mapped.fieldErrors,
        });
      } finally {
        setOutcomeSubmitting(false);
      }
    },
    [list.reload],
  );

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
    items: list.items,
    meta: list.meta,
    loading: list.loading,
    refreshing: list.refreshing,
    error: list.error,
    reload: list.reload,
    submitCareOutcome,
    outcomeSubmitting,
  };
}