"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import {
  createCodRemittance,
  createOpeningBalance,
  fetchCashbookEntries,
  fetchCashbookSummary,
  fetchCodRemittances,
  type CashbookDirection,
  type CashbookEntry,
  type CashbookSourceType,
  type CashbookSummary,
  type CodRemittance,
  type CodRemittancesResponse,
  type CreateCodRemittancePayload,
  type CreateOpeningBalancePayload,
  type OpeningBalanceResponse,
  type PaymentChannel,
} from "@/api/cashbook";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";
import { getMonthBoundsVn } from "@/lib/date-vn";

export type UiErrorState = UiActionError;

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

const DEFAULT_REMITTANCES_SUMMARY: CodRemittancesResponse["summary"] = {
  total_remitted_vnd: 0,
  total_variance_vnd: 0,
  pending_by_channel: { CASH: 0, BANK_TRANSFER: 0, total_vnd: 0 },
};

const RANGE_ERROR_MESSAGE =
  "Khoảng thời gian không hợp lệ: ngày bắt đầu không được sau ngày kết thúc và tối đa 366 ngày.";

function resolveRoleFlags(me: MeResponse | null) {
  const roleCodes = new Set((me?.roles ?? []).map((r) => r.role_code));
  const canViewCashbook =
    roleCodes.has("ADMIN") || roleCodes.has("ACCOUNTANT") || roleCodes.has("BRANCH_OPS");
  return {
    canViewCashbook,
    canViewCod: canViewCashbook || roleCodes.has("SHIPPER"),
    canSubmitCod: roleCodes.has("ADMIN") || roleCodes.has("SHIPPER"),
    canReconcile: roleCodes.has("ADMIN") || roleCodes.has("ACCOUNTANT"),
    isAdmin: roleCodes.has("ADMIN"),
  };
}

export function useCashbook() {
  const [bounds] = useState(() => getMonthBoundsVn());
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
  const [remittancesSummary, setRemittancesSummary] = useState(DEFAULT_REMITTANCES_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [codLoading, setCodLoading] = useState(true);
  const [openingSubmitting, setOpeningSubmitting] = useState(false);
  const [error, setError] = useState<UiErrorState | null>(null);
  const [codError, setCodError] = useState<UiErrorState | null>(null);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const codRequestIdRef = useRef(0);
  const openingSubmittingRef = useRef(false);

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
      setInitError(toUiErrorState(err));
    }
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const { canViewCashbook, canViewCod, canSubmitCod, canReconcile, isAdmin } = useMemo(
    () => resolveRoleFlags(me),
    [me],
  );
  const isBranchLocked = Boolean(me && !me.roles.some((r) => r.scope_type === "GLOBAL"));
  const lockedBranchId = String(me?.allowed_branches[0]?.id ?? "");

  const refetchCashbook = useCallback(async () => {
    if (!me || !canViewCashbook) {
      setLoading(false);
      return;
    }
    if (params.from && params.to && params.from > params.to) {
      setLoading(false);
      setError({ code: "VAL-005", message: RANGE_ERROR_MESSAGE });
      return;
    }
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const effectiveBranchId = isBranchLocked ? lockedBranchId : params.branch_id || null;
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
      setError(toUiErrorState(err));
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

  const hasInvalidRange = Boolean(
    canViewCashbook && params.from && params.to && params.from > params.to,
  );

  const refetchCod = useCallback(async () => {
    if (!me || !canViewCod) {
      setCodLoading(false);
      return;
    }
    if (hasInvalidRange) {
      setCodLoading(false);
      return;
    }
    const requestId = ++codRequestIdRef.current;
    setCodLoading(true);
    setCodError(null);
    try {
      const effectiveBranchId = isBranchLocked ? lockedBranchId : params.branch_id || null;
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
      setCodError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && requestId === codRequestIdRef.current) setCodLoading(false);
    }
  }, [
    me,
    canViewCod,
    canViewCashbook,
    hasInvalidRange,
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

  const submitCodRemittance = useCallback(
    async (payload: CreateCodRemittancePayload): Promise<CodRemittance> => {
      const created = await createCodRemittance(payload);
      await refetchCod();
      if (canViewCashbook) await refetchCashbook();
      return created;
    },
    [refetchCod, refetchCashbook, canViewCashbook],
  );

  const submitOpeningBalance = useCallback(
    async (
      payload: CreateOpeningBalancePayload,
    ): Promise<{ entry: OpeningBalanceResponse; outOfRange: boolean } | null> => {
      if (openingSubmittingRef.current) return null;
      openingSubmittingRef.current = true;
      setOpeningSubmitting(true);
      try {
        const entry = await createOpeningBalance(payload);
        const occurredYmd = payload.occurred_at || null;
        const outOfRange = Boolean(
          occurredYmd &&
            ((params.from && occurredYmd < params.from) ||
              (params.to && occurredYmd > params.to)),
        );
        await refetchCashbook();
        return { entry, outOfRange };
      } finally {
        openingSubmittingRef.current = false;
        setOpeningSubmitting(false);
      }
    },
    [params.from, params.to, refetchCashbook],
  );

  return {
    me,
    branches: me?.allowed_branches ?? [],
    isBranchLocked,
    lockedBranchId,
    canViewCashbook,
    canViewCod,
    canSubmitCod,
    canReconcile,
    isAdmin,
    summary,
    entries,
    entriesMeta,
    remittances,
    remittancesMeta,
    remittancesSummary,
    loading,
    codLoading,
    openingSubmitting,
    error,
    codError,
    initError,
    params,
    setParams,
    codParams,
    setCodParams,
    refetchCashbook,
    refetchCod,
    submitCodRemittance,
    submitOpeningBalance,
    reloadMe: loadMe,
  };
}
