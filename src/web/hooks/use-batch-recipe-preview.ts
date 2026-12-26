"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { IngredientCostSource, RecipePreviewResponse } from "@/api/batches";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

export interface UseBatchRecipePreviewOptions {
  costSource: IngredientCostSource;
  branchId: string;
  productId: string;
  quantityRaw: string;
  previewBatchRecipe: (payload: {
    branch_id?: number;
    product_id: number;
    initial_quantity: number;
    overrides?: Array<{ ingredient_id: number; quantity: number }>;
  }) => Promise<RecipePreviewResponse>;
}

/** Tự động gọi `POST /api/batches/recipe-preview` khi chọn định mức kho và cho sửa lượng dùng. */
export function useBatchRecipePreview({
  costSource, branchId, productId, quantityRaw, previewBatchRecipe,
}: UseBatchRecipePreviewOptions) {
  const [preview, setPreview] = useState<RecipePreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<UiActionError | null>(null);
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const reqIdRef = useRef(0);

  const fetchPreview = useCallback(
    async (payload: Parameters<typeof previewBatchRecipe>[0], updateQuantities: boolean) => {
      const reqId = ++reqIdRef.current;
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const data = await previewBatchRecipe(payload);
        if (reqId !== reqIdRef.current) return;
        setPreview(data);
        if (updateQuantities) {
          setQuantities(Object.fromEntries(data.lines.map((l) => [l.ingredient_id, String(l.quantity)])));
        }
      } catch (err) {
        if (reqId === reqIdRef.current) {
          setPreview(null);
          setPreviewError(toUiErrorState(err));
        }
      } finally {
        if (reqId === reqIdRef.current) setPreviewLoading(false);
      }
    },
    [previewBatchRecipe],
  );

  useEffect(() => {
    const qty = Number(quantityRaw);
    if (costSource !== "RECIPE" || !productId || !branchId) {
      setPreview(null);
      setPreviewError(null);
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setPreview(null);
      return;
    }
    void fetchPreview({ branch_id: Number(branchId), product_id: Number(productId), initial_quantity: qty }, true);
  }, [costSource, branchId, productId, quantityRaw, fetchPreview]);

  const updateLineQuantity = useCallback(
    async (ingredientId: number, rawValue: string) => {
      setQuantities((prev) => ({ ...prev, [ingredientId]: rawValue }));
      const qty = Number(quantityRaw);
      const overrides = Object.entries({ ...quantities, [ingredientId]: rawValue })
        .map(([id, val]) => ({ ingredient_id: Number(id), quantity: Number(val) }))
        .filter((it) => Number.isFinite(it.quantity) && it.quantity > 0);
      if (!branchId || !productId || !Number.isInteger(qty) || qty <= 0 || !overrides.length) return;
      await fetchPreview(
        { branch_id: Number(branchId), product_id: Number(productId), initial_quantity: qty, overrides },
        false,
      );
    },
    [branchId, productId, quantityRaw, quantities, fetchPreview],
  );

  const resetPreview = useCallback(() => {
    setPreview(null);
    setPreviewError(null);
    setQuantities({});
  }, []);

  const buildIngredientUsage = useCallback(() => {
    if (!preview) return undefined;
    return preview.lines.map((line) => ({
      ingredient_id: line.ingredient_id,
      quantity: Number(quantities[line.ingredient_id] ?? line.quantity),
    }));
  }, [preview, quantities]);

  const hasShortage = Boolean(preview?.lines.some((line) => !line.sufficient));

  return {
    preview,
    previewLoading,
    previewError,
    quantities,
    hasShortage,
    updateLineQuantity,
    resetPreview,
    buildIngredientUsage,
  };
}

export default useBatchRecipePreview;
