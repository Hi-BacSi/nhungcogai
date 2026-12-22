"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getMe, type AuthBranchSummary, type MeResponse } from "@/api/auth";
import { searchCustomers, type CustomerSuggestion } from "@/api/customers";
import {
  createHistoricalOrder,
  type CreateHistoricalOrderPayload,
  type CreateHistoricalOrderResponse,
} from "@/api/orders";
import { fetchProductOptions, type ProductOption } from "@/api/products";
import {
  mapApiError,
  toUiErrorState,
  type MappedApiError,
  type UiActionError,
} from "@/lib/api-error";

export function useHistoricalOrderForm() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiActionError | null>(null);

  const [suggestions, setSuggestions] = useState<CustomerSuggestion[]>([]);
  const [searchingCustomer, setSearchingCustomer] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<MappedApiError | null>(null);
  const submittingRef = useRef(false);

  const loadReferenceData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, productsRes] = await Promise.all([
        getMe({ skipUnauthorizedRedirect: true }),
        fetchProductOptions(),
      ]);
      setMe(meRes);
      setProducts(productsRes.data ?? []);
    } catch (err) {
      setError(toUiErrorState(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  const lookupCustomers = useCallback(async (keyword: string) => {
    const trimmed = keyword.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    setSearchingCustomer(true);
    try {
      const res = await searchCustomers(trimmed);
      setSuggestions(res.data ?? []);
    } catch {
      setSuggestions([]);
    } finally {
      setSearchingCustomer(false);
    }
  }, []);

  const clearSuggestions = useCallback(() => setSuggestions([]), []);

  const submitHistoricalOrder = useCallback(
    async (
      payload: CreateHistoricalOrderPayload,
    ): Promise<
      | { ok: true; order: CreateHistoricalOrderResponse }
      | { ok: false; error: MappedApiError }
    > => {
      if (submittingRef.current) {
        return {
          ok: false,
          error: {
            general: {
              code: null,
              message: "Đang lưu đơn hàng lịch sử, vui lòng chờ trong giây lát.",
            },
            fieldErrors: {},
          },
        };
      }
      submittingRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      try {
        const order = await createHistoricalOrder(payload);
        return { ok: true, order };
      } catch (err) {
        const mapped = mapApiError(err);
        setSubmitError(mapped);
        return { ok: false, error: mapped };
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [],
  );

  const roleCodes = new Set((me?.roles ?? []).map((r) => r.role_code));
  const isAdmin = roleCodes.has("ADMIN");
  const activeBranches: AuthBranchSummary[] = (me?.allowed_branches ?? []).filter(
    (b) => b.status === "ACTIVE",
  );

  return {
    me,
    isAdmin,
    activeBranches,
    products,
    loading,
    error,
    reload: loadReferenceData,
    suggestions,
    searchingCustomer,
    lookupCustomers,
    clearSuggestions,
    submitting,
    submitError,
    clearSubmitError: () => setSubmitError(null),
    submitHistoricalOrder,
  };
}
