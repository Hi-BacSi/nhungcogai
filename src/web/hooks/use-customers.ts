"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getMe, type AuthBranchSummary, type MeResponse } from "@/api/auth";
import {
  createCustomer,
  fetchAssignableCareOwners,
  fetchCustomerDirectory,
  updateCustomer,
  type AssignableCareOwner,
  type CreateCustomerPayload,
  type CustomerDirectoryItem,
  type CustomerDirectoryParams,
  type UpdateCustomerPayload,
} from "@/api/customers";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { mapApiError, toUiErrorState, type MappedApiError, type UiActionError } from "@/lib/api-error";

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

export type CustomerFilterState = {
  branch_id: string;
  care_owner_user_id: string;
  source_channel: string;
  tag: string;
  care_status: string;
  inactive_days: string;
  q: string;
  page: number;
  limit: number;
};

export function useCustomers() {
  const [params, setParamsState] = useState<CustomerFilterState>({
    branch_id: "",
    care_owner_user_id: "",
    source_channel: "",
    tag: "",
    care_status: "",
    inactive_days: "",
    q: "",
    page: 1,
    limit: 20,
  });
  const [me, setMe] = useState<MeResponse | null>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [meError, setMeError] = useState<UiActionError | null>(null);
  const [careOwners, setCareOwners] = useState<AssignableCareOwner[]>([]);
  const [careOwnersError, setCareOwnersError] = useState<UiActionError | null>(null);
  const [items, setItems] = useState<CustomerDirectoryItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<UiActionError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const reqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setParams = useCallback(
    (next: Partial<CustomerFilterState> | ((prev: CustomerFilterState) => CustomerFilterState)) => {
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

  const loadCareOwners = useCallback(async () => {
    setCareOwnersError(null);
    try {
      const res = await fetchAssignableCareOwners();
      setCareOwners(res.data ?? []);
    } catch (err) {
      setCareOwners([]);
      setCareOwnersError(toUiErrorState(err));
    }
  }, []);

  useEffect(() => {
    if (!meLoaded || meError || !isAdmin) {
      setCareOwners([]);
      setCareOwnersError(null);
      return;
    }
    void loadCareOwners();
  }, [meLoaded, meError, isAdmin, loadCareOwners]);

  const loadList = useCallback(async (current: CustomerFilterState, silent = false) => {
    const reqId = ++reqRef.current;
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const apiParams: CustomerDirectoryParams = {
        branch_id: current.branch_id || undefined,
        care_owner_user_id: current.care_owner_user_id || undefined,
        source_channel: current.source_channel || undefined,
        tag: current.tag || undefined,
        care_status: current.care_status || undefined,
        inactive_days: current.inactive_days || undefined,
        q: current.q.trim() || undefined,
        page: current.page,
        limit: current.limit,
      };
      const res = await fetchCustomerDirectory(apiParams);
      if (!mountedRef.current || reqId !== reqRef.current) return;
      setItems(res.data ?? []);
      setMeta(res.meta ?? DEFAULT_META);
    } catch (err) {
      if (!mountedRef.current || reqId !== reqRef.current) return;
      setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && reqId === reqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!meLoaded) return;
    if (meError || !canView) {
      setLoading(false);
      return;
    }
    void loadList(params, items.length > 0);
  }, [meLoaded, meError, canView, params, loadList]);

  const reload = useCallback(() => {
    void loadList(params, items.length > 0);
  }, [loadList, params, items.length]);

  const saveCustomer = useCallback(
    async (
      id: number | string | null,
      payload: CreateCustomerPayload | UpdateCustomerPayload,
    ): Promise<{ ok: true; customer: CustomerDirectoryItem } | { ok: false; error: MappedApiError }> => {
      if (submittingRef.current) {
        return {
          ok: false,
          error: {
            general: {
              code: null,
              message: "Đang lưu dữ liệu, vui lòng chờ trong giây lát.",
            },
            fieldErrors: {},
          },
        };
      }
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const res = id
          ? await updateCustomer(id, payload as UpdateCustomerPayload)
          : await createCustomer(payload as CreateCustomerPayload);
        void loadList(params, true);
        return { ok: true, customer: res.customer };
      } catch (err) {
        return { ok: false, error: mapApiError(err) };
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [loadList, params],
  );

  return {
    me,
    meLoaded,
    meError,
    reloadMe: loadMe,
    isAdmin,
    canView,
    branches,
    careOwners,
    careOwnersError,
    reloadCareOwners: loadCareOwners,
    params,
    setParams,
    items,
    meta,
    loading,
    refreshing,
    error,
    reload,
    submitting,
    saveCustomer,
  };
}
