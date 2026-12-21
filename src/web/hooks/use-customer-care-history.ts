"use client";

import { useCallback, useEffect, useState } from "react";

import {
  addCustomerCareNote,
  fetchCustomerCareHistory,
  resumeCustomerCare,
  type CustomerCareHistoryResponse,
} from "@/api/care-reminders";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { mapApiError, toUiErrorState, type UiActionError } from "@/lib/api-error";

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

/**
 * Tải hồ sơ & lịch sử chăm sóc khách (UC-26, `TC-108`), thêm ghi chú và bật lại chăm sóc.
 * Đọc phân trang trực tiếp từ `meta` của API — không tự tính tổng trang.
 */
export function useCustomerCareHistory(customerId: number | string) {
  const [data, setData] = useState<CustomerCareHistoryResponse | null>(null);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiActionError | null>(null);
  const [noteError, setNoteError] = useState<UiActionError | null>(null);
  const [noteFieldError, setNoteFieldError] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<UiActionError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(
    async (targetPage: number, { silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetchCustomerCareHistory(customerId, { page: targetPage, limit: 20 });
        setData(res);
        setMeta(res.meta ?? DEFAULT_META);
      } catch (err) {
        setError(toUiErrorState(err));
      } finally {
        setLoading(false);
      }
    },
    [customerId],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  const addNote = useCallback(
    async (note: string): Promise<boolean> => {
      setSubmitting(true);
      setNoteError(null);
      setNoteFieldError(null);
      try {
        await addCustomerCareNote(customerId, { note });
        setPage(1);
        await load(1, { silent: true });
        return true;
      } catch (err) {
        const mapped = mapApiError(err);
        setNoteError(mapped.general);
        setNoteFieldError(mapped.fieldErrors.note ?? null);
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [customerId, load],
  );

  const resumeCare = useCallback(
    async (note?: string): Promise<boolean> => {
      setSubmitting(true);
      setResumeError(null);
      try {
        await resumeCustomerCare(customerId, { note: note?.trim() || null });
        await load(page, { silent: true });
        return true;
      } catch (err) {
        setResumeError(toUiErrorState(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [customerId, load, page],
  );

  return {
    data,
    meta,
    page,
    setPage,
    loading,
    error,
    noteError,
    noteFieldError,
    resumeError,
    submitting,
    reload: () => void load(page),
    addNote,
    resumeCare,
  };
}