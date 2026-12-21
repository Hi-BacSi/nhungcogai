"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import {
  fetchCashbookEntries,
  fetchCashbookSummary,
  fetchCodRemittances,
  type CashbookDirection,
  type CashbookEntry,
  type CashbookSourceType,
  type CashbookSummary,
  type CodRemittance,
  type CodRemittancesResponse,
  type PaymentChannel,
} from "@/api/cashbook";
import { ApiError } from "@/api/client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export interface UiErrorState {
  code?: string | null;
  message: string;
}

export type CashbookFilterParams = {
  branch_id: string;
  from: string;
  to: string;
  direction: CashbookDirection | "";
  payment_channel: PaymentChannel | "";
  source_type: CashbookSourceType | "";
  page: number;
  limit: number;
};

export type CodFilterParams = {
  payment_channel: PaymentChannel | "";
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

function getMonthBounds() {
  const now = new Date();
  const vnDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const today = vnDate.toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  return { monthStart, today };
}

function toUiError(err: unknown): UiErrorState {
  if (err instanceof ApiError) return { code: err.code, message: err.message };
  return {
    code: "APP-000",
    message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
  };
}

export function useCashbook() {
  const bounds = useMemo(() => getMonthBounds(), []);
  const [params, setParamsState] = useState<CashbookFilterParams>({
    branch_id: "",
    from: bounds.monthStart,
    to: bounds.today,
    direction: "",
    payment_channel: "",
    source_type: "",
    page: 1,
    limit: 20,
  });
  const [codParams, setCodParamsState] = useState<CodFilterParams>({
    payment_channel: "",
    page: 1,
    limit: 20,
  });

  const [me, setMe] = useState<MeResponse | null>(null);
  const [initError, setInitError] = useState<UiErrorState | null>(null);

  const [summary, setSummary] = useState<CashbookSummary | null>(null);
  const [entries, setEntries] = useState<CashbookEntry[]>([]);
  const [entriesMeta, setEntriesMeta] = useState<PaginationMeta>(DEFAULT_META);

  const [remittances, setRemittances] = useState<CodRemittance[]>([]);
  const [remittancesMeta, setRemittancesMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [remittancesSummary, setRemittancesSummary] = useState<
    CodRemittancesResponse["summary"]
  >({
    total_remitted_vnd: 0,
    total_variance_vnd: 0,
    pending_by_channel: { CASH: 0, BANK_TRANSFER: 0, total_vnd: 0 },
  });

  const [loading, setLoading] = useState(true);
  const [codLoading, setCodLoading] = useState(true);
  const [error, setError] = useState<UiErrorState | null>(null);
  const [codError, setCodError] = useState<UiErrorState | null>(null);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const codRequestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setParams = useCallback(
    (next: Partial<CashbookFilterParams> | ((prev: CashbookFilterParams) => CashbookFilterParams)) => {
      setParamsState((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
    },
    [],
  );

  const setCodParams = useCallback(
    (next: Partial<CodFilterParams> | ((prev: CodFilterParams) => CodFilterParams)) => {
      setCodParamsState((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
    },
    [],
  );

  const loadMe = useCallback(async () => {
    setInitError(null);
    try {
      const meRes = await getMe({ skipUnauthorizedRedirect: true });
      if (!mountedRef.current) return;
      setMe(meRes);
    } catch (err) {
      if (!mountedRef.current) return;
      setInitError(toUiError(err));
    }
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const roleCodes = useMemo(() => new Set((me?.roles ?? []).map((r) => r.role_code)), [me]);
  const canViewCashbook =
    roleCodes.has("ADMIN") || roleCodes.has("ACCOUNTANT") || roleCodes.has("BRANCH_OPS");
  const canViewCod =
    canViewCashbook || roleCodes.has("SHIPPER");
  const canSubmitCod = roleCodes.has("ADMIN") || roleCodes.has("SHIPPER");
  const canReconcile = roleCodes.has("ADMIN") || roleCodes.has("ACCOUNTANT");
  const isBranchLocked = Boolean(me && !me.roles.some((r) => r.scope_type === "GLOBAL"));
  const lockedBranchId = String(me?.allowed_branches[0]?.id ?? "");

  const refetchCashbook = useCallback(async () => {
    if (!me || !canViewCashbook) {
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
      const effectiveBranchId = isBranchLocked
        ? lockedBranchId
        : params.branch_id || null;
      const [sumRes, entriesRes] = await Promise.all([
        fetchCashbookSummary({
          branch_id: effectiveBranchId,
          from: params.from || null,
          to: params.to || null,
        }),
        fetchCashbookEntries({
          branch_id: effectiveBranchId,
          direction: params.direction || null,
          payment_channel: params.payment_channel || null,
          source_type: params.source_type || null,
          from: params.from || null,
          to: params.to || null,
          page: params.page,
          limit: params.limit,
        }),
      ]);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setSummary(sumRes);
      setEntries(entriesRes.data);
      setEntriesMeta(entriesRes.meta);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(toUiError(err));
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) setLoading(false);
    }
  }, [
    me,
    canViewCashbook,
    params.branch_id,
    params.from,
    params.to,
    params.direction,
    params.payment_channel,
    params.source_type,
    params.page,
    params.limit,
    isBranchLocked,
    lockedBranchId,
  ]);

  useEffect(() => {
    void refetchCashbook();
  }, [refetchCashbook]);

  const refetchCod = useCallback(async () => {
    if (!me || !canViewCod) {
      setCodLoading(false);
      return;
    }
    if (canViewCashbook && params.from && params.to && params.from > params.to) {
      setCodLoading(false);
      return;
    }
    const requestId = ++codRequestIdRef.current;
    setCodLoading(true);
    setCodError(null);
    try {
      const effectiveBranchId = isBranchLocked
        ? lockedBranchId
        : params.branch_id || null;
      const res = await fetchCodRemittances({
        branch_id: effectiveBranchId,
        payment_channel: codParams.payment_channel || null,
        from: canViewCashbook ? params.from || null : null,
        to: canViewCashbook ? params.to || null : null,
        page: codParams.page,
        limit: codParams.limit,
      });
      if (!mountedRef.current || requestId !== codRequestIdRef.current) return;
      setRemittances(res.data);
      setRemittancesMeta(res.meta);
      setRemittancesSummary(res.summary);
    } catch (err) {
      if (!mountedRef.current || requestId !== codRequestIdRef.current) return;
      setCodError(toUiError(err));
    } finally {
      if (mountedRef.current && requestId === codRequestIdRef.current) setCodLoading(false);
    }
  }, [
    me,
    canViewCod,
    canViewCashbook,
    params.branch_id,
    params.from,
    params.to,
    codParams.payment_channel,
    codParams.page,
    codParams.limit,
    isBranchLocked,
    lockedBranchId,
  ]);

  useEffect(() => {
    void refetchCod();
  }, [refetchCod]);

  return {
    me,
    branches: me?.allowed_branches ?? [],
    isBranchLocked,
    lockedBranchId,
    canViewCashbook,
    canViewCod,
    canSubmitCod,
    canReconcile,
    summary,
    entries,
    entriesMeta,
    remittances,
    remittancesMeta,
    remittancesSummary,
    loading,
    codLoading,
    error,
    codError,
    initError,
    params,
    setParams,
    codParams,
    setCodParams,
    refetchCashbook,
    refetchCod,
    reloadMe: loadMe,
  };
}
