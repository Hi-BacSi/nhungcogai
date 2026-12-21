"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import { fetchProductOptions, type ProductOption } from "@/api/products";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

export type InventoryUiErrorState = UiActionError;

/**
 * Nạp dữ liệu nền cho `SCR-04`: phiên đăng nhập (`me`) và danh mục sản phẩm
 * cho ô chọn bộ lọc, tách riêng khỏi trạng thái danh sách lô tồn kho.
 */
export function useInventoryReference() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [initError, setInitError] = useState<InventoryUiErrorState | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadReferenceData = useCallback(() => {
    setInitError(null);
    Promise.all([getMe({ skipUnauthorizedRedirect: true }), fetchProductOptions()])
      .then(([meRes, productRes]) => {
        if (!mountedRef.current) return;
        setMe(meRes);
        setProducts(productRes.data);
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        setInitError(toUiErrorState(err));
      });
  }, []);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  return {
    me,
    products,
    initError,
    reloadReferenceData: loadReferenceData,
  };
}

export default useInventoryReference;
