"use client";

import { useCallback, useEffect, useState } from "react";

import { getMe, type MeResponse } from "../api/auth";
import { ApiError } from "../api/client";
import { searchCustomers, type CustomerSuggestion } from "../api/customers";
import {
  createCounterSale,
  createOrder,
  updateOrder,
  type CreateCounterSalePayload,
  type CreateOrderPayload,
  type OrderDetail,
  type UpdateOrderPayload,
} from "../api/orders";
import { fetchProductOptions, type ProductOption } from "../api/products";
import type { UiErrorState } from "./use-orders";

/**
 * Hook nạp dữ liệu nền (chi nhánh được phép, danh mục sản phẩm/combo),
 * tra cứu gợi ý khách hàng và gửi lệnh tạo / sửa / bán tại quầy (`SCR-06`).
 */
export function useOrderForm() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [initLoading, setInitLoading] = useState(true);
  const [initError, setInitError] = useState<UiErrorState | null>(null);

  const [suggestions, setSuggestions] = useState<CustomerSuggestion[]>([]);
  const [searchingCustomer, setSearchingCustomer] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<
    (UiErrorState & { details?: Array<{ field?: string; issue?: string }> }) | null
  >(null);

  const loadReferenceData = useCallback(() => {
    setInitLoading(true);
    setInitError(null);
    Promise.all([getMe(), fetchProductOptions()])
      .then(([meRes, productsRes]) => {
        setMe(meRes);
        setProducts(productsRes.data);
      })
      .catch((err) => {
        if (err instanceof ApiError) {
          setInitError({ code: err.code, message: err.message });
        } else {
          setInitError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
      })
      .finally(() => {
        setInitLoading(false);
      });
  }, []);

  useEffect(() => {
    loadReferenceData();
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
      setSuggestions(res.data);
    } catch {
      setSuggestions([]);
    } finally {
      setSearchingCustomer(false);
    }
  }, []);

  const clearSuggestions = useCallback(() => {
    setSuggestions([]);
  }, []);

  const submitCreate = useCallback(
    async (payload: CreateOrderPayload): Promise<OrderDetail | null> => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        return await createOrder(payload);
      } catch (err) {
        if (err instanceof ApiError) {
          setSubmitError({
            code: err.code,
            message: err.message,
            details: err.details,
          });
        } else {
          setSubmitError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [],
  );

  const submitCounterSale = useCallback(
    async (payload: CreateCounterSalePayload): Promise<OrderDetail | null> => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        return await createCounterSale(payload);
      } catch (err) {
        if (err instanceof ApiError) {
          setSubmitError({
            code: err.code,
            message: err.message,
            details: err.details,
          });
        } else {
          setSubmitError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [],
  );

  const submitUpdate = useCallback(
    async (
      orderId: string | number,
      payload: UpdateOrderPayload,
    ): Promise<OrderDetail | null> => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        return await updateOrder(orderId, payload);
      } catch (err) {
        if (err instanceof ApiError) {
          setSubmitError({
            code: err.code,
            message: err.message,
            details: err.details,
          });
        } else {
          setSubmitError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [],
  );

  return {
    me,
    products,
    initLoading,
    initError,
    reloadReferenceData: loadReferenceData,
    suggestions,
    searchingCustomer,
    lookupCustomers,
    clearSuggestions,
    submitting,
    submitError,
    submitCreate,
    submitCounterSale,
    submitUpdate,
  };
}

export default useOrderForm;
