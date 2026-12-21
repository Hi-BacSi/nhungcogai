/**
 * api/auth.ts — Hàm gọi HTTP cho nhóm xác thực (`UC-01`).
 *
 * Chỉ gọi qua `apiRequest` trong `api/client.ts`; không giữ state React.
 */

import { apiRequest } from "./client";
import type { ApiRequestOptions } from "./client";

export interface AuthUserSummary {
  id: number | string;
  username: string;
  full_name: string;
}

export interface AuthRoleAssignment {
  role_code: "ADMIN" | "SALE_CSKH" | "BRANCH_OPS" | "SHIPPER" | "ACCOUNTANT";
  role_name: string;
  scope_type: "GLOBAL" | "BRANCH";
  branch_id: number | string | null;
  branch_code: string | null;
  branch_name: string | null;
}

export interface AuthBranchSummary {
  id: number | string;
  code: string;
  name: string;
  status: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUserSummary;
  roles: AuthRoleAssignment[];
  branches: AuthBranchSummary[];
}

export interface MeResponse {
  user: AuthUserSummary;
  roles: AuthRoleAssignment[];
  allowed_branches: AuthBranchSummary[];
}

export function login(payload: LoginPayload): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function refreshSession(): Promise<{ refreshed: boolean }> {
  return apiRequest<{ refreshed: boolean }>("/auth/refresh", {
    method: "POST",
  });
}

export function logout(): Promise<{ revoked: boolean }> {
  return apiRequest<{ revoked: boolean }>("/auth/logout", {
    method: "POST",
  });
}

let pendingGetMe: { key: string; promise: Promise<MeResponse> } | null = null;

export function getMe(
  options: Pick<ApiRequestOptions, "skipUnauthorizedRedirect"> = {},
): Promise<MeResponse> {
  const key = options.skipUnauthorizedRedirect ? "skip" : "default";
  if (pendingGetMe && pendingGetMe.key === key) {
    return pendingGetMe.promise;
  }
  const promise = apiRequest<MeResponse>("/auth/me", {
    method: "GET",
    skipUnauthorizedRedirect: options.skipUnauthorizedRedirect,
  }).finally(() => {
    if (pendingGetMe?.promise === promise) pendingGetMe = null;
  });
  pendingGetMe = { key, promise };
  return promise;
}
