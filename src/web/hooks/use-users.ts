"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getMe, type AuthBranchSummary } from "@/api/auth";
import {
  changeUserStatus,
  createUser,
  fetchBranchOptions,
  fetchUserRoles,
  fetchUsers,
  resetUserPassword,
  revokeUserSessions,
  updateUser,
  type BranchOption,
  type CreateUserInput,
  type ListUsersParams,
  type UpdateUserInput,
  type UserRoleOption,
  type UserSummary,
} from "@/api/users";
import type { PaginationMeta } from "@/components/ui/Pagination";
import { toUiErrorState, type UiActionError } from "@/lib/api-error";

const DEFAULT_META: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 0 };

export interface UserFilterState {
  q: string;
  status: "" | "ACTIVE" | "INACTIVE";
  role_code: string;
  branch_id: string;
  page: number;
  limit: number;
}

export interface ActionFailure {
  ok: false;
  error: UiActionError;
  fieldErrors?: Record<string, string>;
  field?: string;
}

export type ActionOutcome<T> = { ok: true; data: T } | ActionFailure;

function mapActionFailure(err: unknown): ActionFailure {
  const error = toUiErrorState(err);
  const details = (err as { details?: Array<{ field?: string; issue?: string }> })?.details ?? [];
  const fieldErrors: Record<string, string> = {};
  for (const detail of details) {
    if (detail.field && !fieldErrors[detail.field]) fieldErrors[detail.field] = error.message;
  }
  return { ok: false, error, fieldErrors, field: details[0]?.field };
}

function useReferenceData() {
  const [roles, setRoles] = useState<UserRoleOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [referenceError, setReferenceError] = useState<UiActionError | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const loadReference = useCallback(async () => {
    setReferenceError(null);
    const [meRes, roleRes, branchRes] = await Promise.allSettled([
      getMe({ skipUnauthorizedRedirect: true }),
      fetchUserRoles(),
      fetchBranchOptions(),
    ]);
    if (!mountedRef.current) return;
    const me = meRes.status === "fulfilled" ? meRes.value : null;
    if (meRes.status === "fulfilled") {
      setCurrentUserId(me?.user?.id != null ? Number(me.user.id) : null);
    }
    if (roleRes.status === "fulfilled") {
      setRoles(roleRes.value.data ?? []);
    }
    if (branchRes.status === "fulfilled") {
      const fallback = (me?.allowed_branches ?? []).map((b: AuthBranchSummary) => ({
        id: Number(b.id), code: b.code, name: b.name, status: b.status,
      }));
      const normalized = (branchRes.value.data ?? []).map((b) => ({ ...b, id: Number(b.id) }));
      setBranches(normalized.length ? normalized : fallback);
    }
    const rejected = [meRes, roleRes, branchRes].find((r) => r.status === "rejected");
    if (rejected && rejected.status === "rejected") {
      setReferenceError(toUiErrorState(rejected.reason));
    }
  }, []);

  useEffect(() => { void loadReference(); }, [loadReference]);
  return { roles, branches, currentUserId, referenceError, reloadReference: loadReference };
}

function useListState(loadList: (current: UserFilterState) => Promise<void>) {
  const [params, setParamsState] = useState<UserFilterState>({
    q: "", status: "", role_code: "", branch_id: "", page: 1, limit: 20,
  });
  const setParams = useCallback((next: Partial<UserFilterState>) => {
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
  const runAction = useCallback(async <T,>(fn: () => Promise<T>): Promise<ActionOutcome<T>> => {
    if (submittingRef.current) {
      return { ok: false, error: { code: "APP-000", message: "Đang xử lý yêu cầu trước đó." } };
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      return { ok: true, data: await fn() };
    } catch (err) {
      return mapActionFailure(err);
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  }, []);
  return { submitting, runAction };
}

function buildUserActions(
  runAction: ReturnType<typeof useActionRunner>["runAction"],
  loadList: (current: UserFilterState) => Promise<void>,
  params: UserFilterState,
) {
  const after = async <T,>(fn: () => Promise<T>) => {
    const data = await fn();
    await loadList(params);
    return data;
  };
  return {
    submitCreate: (payload: CreateUserInput) => runAction(() => after(() => createUser(payload))),
    submitUpdate: (id: number, payload: UpdateUserInput) =>
      runAction(() => after(() => updateUser(id, payload))),
    submitStatus: (id: number, active: boolean) =>
      runAction(() => after(() => changeUserStatus(id, active))),
    submitResetPassword: (id: number, pwd: string) =>
      runAction(() => after(() => resetUserPassword(id, pwd))),
    submitRevokeSessions: (id: number) =>
      runAction(() => after(() => revokeUserSessions(id))),
  };
}

export function useUsers() {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(DEFAULT_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UiActionError | null>(null);
  const reqRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const loadList = useCallback(async (current: UserFilterState) => {
    const reqId = ++reqRef.current;
    setLoading(true);
    setError(null);
    try {
      const apiParams: ListUsersParams = {
        q: current.q.trim() || undefined, status: current.status || undefined,
        role_code: current.role_code || undefined, branch_id: current.branch_id || undefined,
        page: current.page, limit: current.limit,
      };
      const res = await fetchUsers(apiParams);
      if (!mountedRef.current || reqId !== reqRef.current) return;
      setUsers(res.data ?? []);
      setMeta(res.meta ?? DEFAULT_META);
    } catch (err) {
      if (mountedRef.current && reqId === reqRef.current) setError(toUiErrorState(err));
    } finally {
      if (mountedRef.current && reqId === reqRef.current) setLoading(false);
    }
  }, []);

  const { params, setParams } = useListState(loadList);
  const ref = useReferenceData();
  const { submitting, runAction } = useActionRunner();
  const actions = buildUserActions(runAction, loadList, params);

  return {
    params, setParams, users, meta, ...ref, loading, error, submitting,
    refetch: () => loadList(params), ...actions,
  };
}

export default useUsers;
