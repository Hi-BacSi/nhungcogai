"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import {
  approveOperatingExpense,
  createOperatingExpense,
  deleteOperatingExpense,
  fetchOperatingExpenses,
  rejectOperatingExpense,
  updateOperatingExpense,
  type CreateOperatingExpensePayload,
  type DeleteOperatingExpenseResponse,
  type OperatingExpenseCategory,
  type OperatingExpenseItem,
  type OperatingExpenseListParams,
  type OperatingExpenseStatus,
  type OperatingExpenseSummary,
  type UpdateOperatingExpensePayload,
  type UpdateOperatingExpenseResponse,
} from "@/api/operating-expenses";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";
import { getMonthBoundsVn, isValidDateRangeYmd } from "@/lib/date-vn";

export type UiErrorState = UiActionError;

export type OperatingExpenseFilterParams = {
  branch_id: string;
  status: OperatingExpenseStatus | "";
  category: OperatingExpenseCategory | "";
  from: string;
  to: string;
  page: number;
  limit: number;
};

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };
const DEFAULT_SUMMARY: OperatingExpenseSummary = {
  pending_amount_vnd: 0,
  approved_amount_vnd: 0,
  missing_electricity_or_fuel_in_month: false,
};

export function useOperatingExpenses(
  initialParams: Partial<OperatingExpenseFilterParams> = {},
) {
  const [monthBounds] = useState(() => getMonthBoundsVn());
  const [params, setParamsState] = useState<OperatingExpenseFilterParams>({
    branch_id: initialParams.branch_id ?? "",
    status: initialParams.status ?? "",
    category: initialParams.category ?? "",
    from: initialParams.from ?? monthBounds.monthStart,
    to: initialParams.to ?? monthBounds.today,
    page: initialParams.page ?? 1,
    limit: initialParams.limit ?? 20,
  });
  const [me, setMe] = useState<MeResponse | null>(null);
  const [initError, setInitError] = useState<UiErrorState | null>(null);
  const [items, setItems] = useState<OperatingExpenseItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [summary, setSummary] = useState<OperatingExpenseSummary>(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiErrorState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const submittingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setParams = useCallback(
    (
      next:
        | Partial<OperatingExpenseFilterParams>
        | ((prev: OperatingExpenseFilterParams) => OperatingExpenseFilterParams),
    ) => {
      setParamsState((prev) => (typeof next === "function" ? next(prev) : { ...prev, ...next }));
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

  const roleCodes = useMemo(() => new Set((me?.roles ?? []).map((r) => r.role_code)), [me]);
  const isBranchLocked = Boolean(me && !me.roles.some((r) => r.scope_type === "GLOBAL"));
  const lockedBranchId = String(me?.allowed_branches[0]?.id ?? "");
  const canView =
    roleCodes.has("ADMIN") || roleCodes.has("ACCOUNTANT") || roleCodes.has("BRANCH_OPS");
  const canCreate = roleCodes.has("ADMIN") || roleCodes.has("BRANCH_OPS");
  const canReview = roleCodes.has("ADMIN") || roleCodes.has("ACCOUNTANT");
  const isAdmin = roleCodes.has("ADMIN");

  const refetch = useCallback(async () => {
    if (!me || !canView) {
      setLoading(false);
      return;
    }
    if (!params.from || !params.to) {
      setLoading(false);
      return;
    }
    if (!isValidDateRangeYmd(params.from, params.to)) {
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
      const effectiveBranchId = isBranchLocked ? lockedBranchId : params.branch_id || null;
      const apiParams: OperatingExpenseListParams = {
        branch_id: effectiveBranchId || null,
        status: params.status || null,
        category: params.category || null,
        from: params.from || null,
        to: params.to || null,
        page: params.page,
        limit: params.limit,
      };
      const res = await fetchOperatingExpenses(apiParams);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setItems(res.data);
      setMeta(res.meta);
      setSummary(res.summary);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) setLoading(false);
    }
  }, [
    me,
    canView,
    params.branch_id,
    params.status,
    params.category,
    params.from,
    params.to,
    params.page,
    params.limit,
    isBranchLocked,
    lockedBranchId,
  ]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const createExpense = useCallback(
    async (payload: CreateOperatingExpensePayload): Promise<OperatingExpenseItem> => {
      const created = await createOperatingExpense(payload);
      await refetch();
      return created;
    },
    [refetch],
  );

  const approveExpense = useCallback(
    async (expenseId: number | string): Promise<OperatingExpenseItem> => {
      const updated = await approveOperatingExpense(expenseId);
      await refetch();
      return updated;
    },
    [refetch],
  );

  const rejectExpense = useCallback(
    async (expenseId: number | string, reason: string): Promise<OperatingExpenseItem> => {
      const updated = await rejectOperatingExpense(expenseId, reason);
      await refetch();
      return updated;
    },
    [refetch],
  );

  const updateExpense = useCallback(
    async (
      expenseId: number | string,
      payload: UpdateOperatingExpensePayload,
    ): Promise<
      | { ok: true; data: UpdateOperatingExpenseResponse }
      | { ok: false; error: UiErrorState }
    > => {
      if (submittingRef.current) {
        return {
          ok: false,
          error: { code: null, message: "Yêu cầu đang được xử lý, vui lòng chờ." },
        };
      }
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const updated = await updateOperatingExpense(expenseId, payload);
        await refetch();
        return { ok: true, data: updated };
      } catch (err) {
        return { ok: false, error: toUiErrorState(err) };
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [refetch],
  );

  const deleteExpense = useCallback(
    async (
      expenseId: number | string,
    ): Promise<
      | { ok: true; data: DeleteOperatingExpenseResponse }
      | { ok: false; error: UiErrorState }
    > => {
      if (submittingRef.current) {
        return {
          ok: false,
          error: { code: null, message: "Yêu cầu đang được xử lý, vui lòng chờ." },
        };
      }
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const deleted = await deleteOperatingExpense(expenseId);
        await refetch();
        return { ok: true, data: deleted };
      } catch (err) {
        return { ok: false, error: toUiErrorState(err) };
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [refetch],
  );

  return {
    me,
    roleCodes,
    branches: me?.allowed_branches ?? [],
    isBranchLocked,
    lockedBranchId,
    canView,
    canCreate,
    canReview,
    isAdmin,
    submitting,
    items,
    meta,
    summary,
    loading,
    error,
    initError,
    params,
    setParams,
    refetch,
    createExpense,
    approveExpense,
    rejectExpense,
    updateExpense,
    deleteExpense,
    reloadMe: loadMe,
  };
}
