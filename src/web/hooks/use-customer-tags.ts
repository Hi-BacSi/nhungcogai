"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  createCustomerTag,
  fetchCustomerTags,
  updateCustomerTag,
  type CustomerTagItem,
  type UpdateCustomerTagResponse,
} from "@/api/customer-tags";
import { mapApiError, toUiErrorState, type MappedApiError, type UiActionError } from "@/lib/api-error";

export function useCustomerTags(enabled: boolean) {
  const [tags, setTags] = useState<CustomerTagItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiActionError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const loadedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const reloadTags = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetchCustomerTags();
      if (!mountedRef.current) return;
      setTags(res.data ?? []);
      loadedRef.current = true;
    } catch (err) {
      if (mountedRef.current) setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled || loadedRef.current) return;
    void reloadTags(false);
  }, [enabled, reloadTags]);

  const createTag = useCallback(
    async (name: string): Promise<{ ok: true; tag: CustomerTagItem } | { ok: false; error: MappedApiError }> => {
      if (submittingRef.current) {
        return { ok: false, error: { general: { code: null, message: "Đang xử lý, vui lòng chờ giây lát." }, fieldErrors: {} } };
      }
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const res = await createCustomerTag(name);
        await reloadTags(true);
        return { ok: true, tag: res.tag };
      } catch (err) {
        return { ok: false, error: mapApiError(err) };
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [reloadTags],
  );

  const updateTag = useCallback(
    async (
      id: number,
      payload: { name?: string; is_active?: boolean },
    ): Promise<{ ok: true; res: UpdateCustomerTagResponse } | { ok: false; error: MappedApiError }> => {
      if (submittingRef.current) {
        return { ok: false, error: { general: { code: null, message: "Đang xử lý, vui lòng chờ giây lát." }, fieldErrors: {} } };
      }
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const res = await updateCustomerTag(id, payload);
        await reloadTags(true);
        return { ok: true, res };
      } catch (err) {
        return { ok: false, error: mapApiError(err) };
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [reloadTags],
  );

  return {
    tags,
    activeTags: tags.filter((t) => t.is_active),
    loading,
    error,
    submitting,
    reloadTags,
    createTag,
    updateTag,
  };
}
