"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import { fetchIngredients, type IngredientItem } from "@/api/ingredients";
import { fetchProductOptions, type ProductOption } from "@/api/products";
import {
  createRecipe,
  fetchRecipes,
  updateRecipe,
  type CreateRecipeInput,
  type RecipeItem,
  type UpdateRecipeInput,
} from "@/api/recipes";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

export interface RecipeFilterState {
  branch_id: string;
  product_id: string;
  page: number;
  limit: number;
}

function findLockedBranch(me: MeResponse | null): string {
  if (!me) return "";
  const isGlobal = me.roles.some((r) => r.scope_type === "GLOBAL");
  return isGlobal ? "" : String(me.allowed_branches[0]?.id ?? "");
}

function buildRecipePayload(current: RecipeFilterState): Parameters<typeof fetchRecipes>[0] {
  return {
    branch_id: current.branch_id ? Number(current.branch_id) : null,
    product_id: current.product_id ? Number(current.product_id) : null,
    page: current.page,
    limit: current.limit,
  };
}

async function loadRecipeReference() {
  const [meRes, productRes, ingredientRes] = await Promise.allSettled([
    getMe({ skipUnauthorizedRedirect: true }),
    fetchProductOptions(),
    fetchIngredients({ is_active: true, limit: 100 }),
  ]);
  return { meRes, productRes, ingredientRes };
}

function useRecipeReference() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [initError, setInitError] = useState<UiActionError | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const reload = useCallback(async () => {
    setInitError(null);
    const { meRes, productRes, ingredientRes } = await loadRecipeReference();
    if (!mountedRef.current) return;
    if (meRes.status === "fulfilled") setMe(meRes.value);
    if (productRes.status === "fulfilled") setProducts(productRes.value.data ?? []);
    if (ingredientRes.status === "fulfilled") setIngredients(ingredientRes.value.data ?? []);
    const rejected = [meRes, productRes, ingredientRes].find((r) => r.status === "rejected");
    if (rejected && rejected.status === "rejected") setInitError(toUiErrorState(rejected.reason));
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  return { me, products, ingredients, initError, reload };
}

function useRecipeActionRunner() {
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

export function useRecipes() {
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiActionError | null>(null);
  const [params, setParamsState] = useState<RecipeFilterState>({ branch_id: "", product_id: "", page: 1, limit: 20 });
  const reqRef = useRef(0);
  const mountedRef = useRef(true);
  const reference = useRecipeReference();
  const lockedBranchId = findLockedBranch(reference.me);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const effectiveParams = useMemo(
    () => ({ ...params, branch_id: lockedBranchId || params.branch_id }),
    [params, lockedBranchId],
  );

  const loadRecipes = useCallback(async (current: RecipeFilterState) => {
    const reqId = ++reqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchRecipes(buildRecipePayload(current));
      if (!mountedRef.current || reqId !== reqRef.current) return;
      setRecipes(res.data ?? []);
      setMeta(res.meta ?? DEFAULT_META);
    } catch (err) {
      if (mountedRef.current && reqId === reqRef.current) setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && reqId === reqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void loadRecipes(effectiveParams); }, [effectiveParams, loadRecipes]);

  const setParams = useCallback((next: Partial<RecipeFilterState>) => {
    setParamsState((prev) => ({ ...prev, ...next }));
  }, []);

  const refetch = useCallback(async () => { await loadRecipes(effectiveParams); }, [loadRecipes, effectiveParams]);
  const roleSet = useMemo(() => new Set((reference.me?.roles ?? []).map((r) => r.role_code)), [reference.me]);
  const canEdit = roleSet.has("ADMIN");
  const canView = canEdit || roleSet.has("BRANCH_OPS") || roleSet.has("ACCOUNTANT");

  return {
    me: reference.me,
    products: reference.products,
    ingredients: reference.ingredients,
    initError: reference.initError,
    reloadReference: reference.reload,
    recipes, meta, loading, error, params: effectiveParams, setParams,
    canEdit, canView, refetch,
  };
}

export { useRecipeActionRunner, createRecipe, updateRecipe };
export type { CreateRecipeInput, UpdateRecipeInput };
export default useRecipes;
