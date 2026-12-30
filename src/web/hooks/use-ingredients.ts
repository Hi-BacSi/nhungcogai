"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import {
  adjustIngredientStock,
  createIngredient,
  createIngredientReceipt,
  deleteIngredientReceipt,
  fetchIngredientReceipts,
  fetchIngredients,
  fetchIngredientStock,
  updateIngredient,
  updateIngredientReceipt,
  type AdjustStockInput,
  type CreateReceiptInput,
  type IngredientItem,
  type IngredientReceiptItem,
  type IngredientStockRow,
  type UpdateReceiptInput,
} from "@/api/ingredients";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

export interface IngredientFilterState {
  branch_id: string;
  from: string;
  to: string;
  page: number;
  limit: number;
}

function findLockedBranch(me: MeResponse | null): string {
  if (!me) return "";
  const isGlobal = me.roles.some((r) => r.scope_type === "GLOBAL");
  return isGlobal ? "" : String(me.allowed_branches[0]?.id ?? "");
}

function useReference(loadStock: (branchId: string) => Promise<void>) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [initError, setInitError] = useState<UiActionError | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const reload = useCallback(async () => {
    setInitError(null);
    const [meRes, ingredientRes] = await Promise.allSettled([
      getMe({ skipUnauthorizedRedirect: true }),
      fetchIngredients({ limit: 100 }),
    ]);
    if (!mountedRef.current) return;
    const loadedMe = meRes.status === "fulfilled" ? meRes.value : null;
    if (meRes.status === "fulfilled") setMe(loadedMe);
    if (ingredientRes.status === "fulfilled") setIngredients(ingredientRes.value.data ?? []);
    const rejected = [meRes, ingredientRes].find((r) => r.status === "rejected");
    if (rejected && rejected.status === "rejected") setInitError(toUiErrorState(rejected.reason));
    const locked = findLockedBranch(loadedMe);
    await loadStock(locked);
  }, [loadStock]);

  useEffect(() => { void reload(); }, [reload]);
  return { me, ingredients, initError, reload };
}

function useListState(loadList: (current: IngredientFilterState) => Promise<void>) {
  const [params, setParamsState] = useState<IngredientFilterState>({
    branch_id: "", from: "", to: "", page: 1, limit: 20,
  });
  const setParams = useCallback((next: Partial<IngredientFilterState>) => {
    setParamsState((prev) => ({ ...prev, ...next }));
  }, []);
  useEffect(() => { void loadList(params); }, [params, loadList]);
  return { params, setParams };
}

function useActionRunner() {
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const runAction = useCallback(async <T,>(fn: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: UiActionError }> => {
    if (submittingRef.current) {
      return { ok: false, error: { code: "APP-000", message: "Đang xử lý yêu cầu trước đó." } };
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      return { ok: true, data: await fn() };
    } catch (err) {
      return { ok: false, error: toUiErrorState(err) };
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  }, []);
  return { submitting, runAction };
}

function buildReceiptPayload(current: IngredientFilterState): Parameters<typeof fetchIngredientReceipts>[0] {
  return {
    branch_id: current.branch_id ? Number(current.branch_id) : null,
    from: current.from || undefined,
    to: current.to || undefined,
    page: current.page,
    limit: current.limit,
  };
}

export function useIngredients() {
  const [receipts, setReceipts] = useState<IngredientReceiptItem[]>([]);
  const [receiptMeta, setReceiptMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [stock, setStock] = useState<IngredientStockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiActionError | null>(null);
  const reqRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const loadStock = useCallback(async (branchId: string) => {
    try {
      const res = await fetchIngredientStock({ branch_id: branchId ? Number(branchId) : null });
      if (mountedRef.current) setStock(res.data ?? []);
    } catch {
      // Stock is reloaded with receipts in main refetch.
    }
  }, []);

  const loadReceipts = useCallback(async (current: IngredientFilterState) => {
    const reqId = ++reqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchIngredientReceipts(buildReceiptPayload(current));
      if (!mountedRef.current || reqId !== reqRef.current) return;
      setReceipts(res.data ?? []);
      setReceiptMeta(res.meta ?? DEFAULT_META);
    } catch (err) {
      if (mountedRef.current && reqId === reqRef.current) setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && reqId === reqRef.current) setLoading(false);
    }
  }, []);

  const { params, setParams } = useListState(loadReceipts);
  const reference = useReference(loadStock);
  const { submitting, runAction } = useActionRunner();
  const lockedBranchId = findLockedBranch(reference.me);
  const roleSet = useMemo(() => new Set((reference.me?.roles ?? []).map((r) => r.role_code)), [reference.me]);
  const isAdmin = roleSet.has("ADMIN");
  const canWrite = isAdmin || roleSet.has("BRANCH_OPS");
  const canView = canWrite || roleSet.has("ACCOUNTANT");

  const refetch = useCallback(async () => {
    const effectiveBranch = lockedBranchId || params.branch_id;
    await Promise.all([loadReceipts(params), loadStock(effectiveBranch)]);
  }, [loadReceipts, loadStock, lockedBranchId, params]);

  const actions = buildActions(runAction, reference.reload, refetch);
  return {
    me: reference.me,
    ingredients: reference.ingredients,
    initError: reference.initError,
    reloadReference: reference.reload,
    receipts, receiptMeta, stock, loading, error,
    params: { ...params, branch_id: lockedBranchId || params.branch_id },
    setParams, isAdmin, canWrite, canView, submitting, refetch, ...actions,
  };
}

function buildActions(
  runAction: ReturnType<typeof useActionRunner>["runAction"],
  reloadReference: () => Promise<void>,
  refetch: () => Promise<void>,
) {
  return {
    submitCreateIngredient: (payload: { code: string; name: string; unit: string }) =>
      runAction(async () => { const r = await createIngredient(payload); await reloadReference(); return r; }),
    submitUpdateIngredient: (id: number, payload: { name?: string; unit?: string; is_active?: boolean }) =>
      runAction(async () => { const r = await updateIngredient(id, payload); await reloadReference(); return r; }),
    submitCreateReceipt: (payload: CreateReceiptInput) =>
      runAction(async () => { const r = await createIngredientReceipt(payload); await refetch(); return r; }),
    submitUpdateReceipt: (id: number, payload: UpdateReceiptInput) =>
      runAction(async () => { const r = await updateIngredientReceipt(id, payload); await refetch(); return r; }),
    submitDeleteReceipt: (id: number) =>
      runAction(async () => { const r = await deleteIngredientReceipt(id); await refetch(); return r; }),
    submitAdjustStock: (payload: AdjustStockInput) =>
      runAction(async () => { const r = await adjustIngredientStock(payload); await refetch(); return r; }),
  };
}

export default useIngredients;
