"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getMe, type MeResponse } from "@/api/auth";
import {
  anonymizeCustomer,
  fetchAssignableCareOwners,
  fetchCustomerDetail,
  updateCustomer,
  type AssignableCareOwner,
  type CustomerDetailResponse,
  type UpdateCustomerPayload,
} from "@/api/customers";
import { mapApiError, toUiErrorState, type MappedApiError, type UiActionError } from "@/lib/api-error";

export function useCustomerDetail(customerId: string) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [careOwners, setCareOwners] = useState<AssignableCareOwner[]>([]);
  const [careOwnersError, setCareOwnersError] = useState<UiActionError | null>(null);
  const [data, setData] = useState<CustomerDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiActionError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const load = useCallback(
    async (silent = false) => {
      if (!customerId) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetchCustomerDetail(customerId);
        setData(res);
      } catch (err) {
        setError(toUiErrorState(err));
      } finally {
        setLoading(false);
      }
    },
    [customerId],
  );

  const loadCareOwners = useCallback(async () => {
    setCareOwnersError(null);
    try {
      const res = await fetchAssignableCareOwners();
      setCareOwners(res.data ?? []);
    } catch (err) {
      setCareOwners([]);
      setCareOwnersError(toUiErrorState(err));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getMe({ skipUnauthorizedRedirect: true })
      .then((res) => {
        if (cancelled) return;
        setMe(res);
        const roles = new Set((res?.roles ?? []).map((r) => r.role_code));
        if (roles.has("ADMIN")) {
          void loadCareOwners();
        } else {
          setCareOwners([]);
          setCareOwnersError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setMe(null);
      });
    void load(false);
    return () => {
      cancelled = true;
    };
  }, [load, loadCareOwners]);

  const roleCodes = new Set((me?.roles ?? []).map((r) => r.role_code));
  const isAdmin = roleCodes.has("ADMIN");
  const canEdit =
    isAdmin ||
    (roleCodes.has("SALE_CSKH") &&
      Boolean(data?.customer) &&
      String(data?.customer.care_owner_user_id) === String(me?.user.id));

  const saveProfile = useCallback(
    async (
      payload: UpdateCustomerPayload,
    ): Promise<{ ok: true } | { ok: false; error: MappedApiError }> => {
      if (submittingRef.current) {
        return {
          ok: false,
          error: {
            general: {
              code: null,
              message: "Đang lưu thay đổi, vui lòng chờ trong giây lát.",
            },
            fieldErrors: {},
          },
        };
      }
      submittingRef.current = true;
      setSubmitting(true);
      try {
        await updateCustomer(customerId, payload);
        await load(true);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapApiError(err) };
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [customerId, load],
  );

  const anonymizeProfile = useCallback(
    async (
      reason: string,
    ): Promise<
      | { ok: true; cancelledRemindersCount: number }
      | { ok: false; error: MappedApiError }
    > => {
      setSubmitting(true);
      try {
        const res = await anonymizeCustomer(customerId, reason);
        await load(true);
        return { ok: true, cancelledRemindersCount: res.cancelled_reminders_count };
      } catch (err) {
        return { ok: false, error: mapApiError(err) };
      } finally {
        setSubmitting(false);
      }
    },
    [customerId, load],
  );

  return {
    me,
    isAdmin,
    canEdit,
    careOwners,
    careOwnersError,
    reloadCareOwners: loadCareOwners,
    data,
    loading,
    error,
    submitting,
    reload: () => void load(false),
    saveProfile,
    anonymizeProfile,
  };
}
