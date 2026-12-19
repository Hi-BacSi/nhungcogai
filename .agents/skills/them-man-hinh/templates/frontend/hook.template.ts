/**
 * Template Hook — Đặt tại `src/web/hooks/use-<domain>.ts`
 * Quản lý đủ trạng thái loading / data / error để page chỉ lo render 4 UI states.
 */

"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiClientError } from "@/api/client";
import { listDomainItems, type DomainItem, type ListDomainParams } from "@/api/<domain>";

export function useDomainList(initialParams: ListDomainParams = {}) {
  const [params, setParams] = useState<ListDomainParams>(initialParams);
  const [items, setItems] = useState<DomainItem[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listDomainItems(params);
      setItems(res.data);
      setMeta(res.meta);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({ message: "Không thể tải dữ liệu, vui lòng thử lại." });
      }
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { items, meta, loading, error, params, setParams, refetch };
}
