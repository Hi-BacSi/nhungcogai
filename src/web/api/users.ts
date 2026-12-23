/**
 * api/users.ts — Hàm gọi HTTP cho nhóm quản trị tài khoản nhân sự (`UC-33`, `SCR-18`).
 *
 * Chỉ gọi qua `apiRequest` trong `api/client.ts`; không giữ state React.
 */

import { apiRequest } from "./client";
import type { PaginationMeta } from "@/components/ui/Pagination";

export interface UserAssignment {
  role_code: string;
  role_name: string;
  scope_type: "GLOBAL" | "BRANCH";
  branch_id: number | string | null;
  branch_code: string | null;
  branch_name: string | null;
}

export interface UserAssignmentInput {
  role_code: string;
  scope_type: "GLOBAL" | "BRANCH";
  branch_id?: number | null;
}

export interface UserRoleOption {
  id: number;
  code: string;
  name: string;
  is_single_branch_required: boolean;
  is_global_scope_required: boolean;
}

export interface BranchOption {
  id: number;
  code: string;
  name: string;
  status: string;
}

export interface UserSummary {
  id: number;
  username: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  locked_until_at: string | null;
  active_sessions_count: number;
  assignments: UserAssignment[];
  created_at: string;
  updated_at: string;
}

export interface ListUsersParams {
  q?: string;
  status?: "" | "ACTIVE" | "INACTIVE";
  role_code?: string;
  branch_id?: string | number;
  sort?: string;
  page?: number;
  limit?: number;
}

export interface ListUsersResponse {
  data: UserSummary[];
  meta: PaginationMeta;
}

export interface CreateUserInput {
  full_name: string;
  username: string;
  phone?: string | null;
  password: string;
  is_active?: boolean;
  assignments: UserAssignmentInput[];
}

export interface UpdateUserInput {
  full_name?: string;
  phone?: string | null;
  is_active?: boolean;
  assignments?: UserAssignmentInput[];
}

export function fetchUsers(params: ListUsersParams = {}): Promise<ListUsersResponse> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  if (params.role_code) search.set("role_code", params.role_code);
  if (params.branch_id) search.set("branch_id", String(params.branch_id));
  if (params.sort) search.set("sort", params.sort);
  if (params.page) search.set("page", String(params.page));
  if (params.limit) search.set("limit", String(params.limit));
  const qs = search.toString();
  return apiRequest<ListUsersResponse>(`/users${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function fetchUserRoles(): Promise<{ data: UserRoleOption[] }> {
  return apiRequest<{ data: UserRoleOption[] }>("/users/roles", {
    method: "GET",
  });
}

export function fetchUserDetail(userId: number | string): Promise<{ user: UserSummary }> {
  return apiRequest<{ user: UserSummary }>(`/users/${userId}`, {
    method: "GET",
  });
}

export function createUser(payload: CreateUserInput): Promise<{ user: UserSummary }> {
  return apiRequest<{ user: UserSummary }>("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUser(
  userId: number | string,
  payload: UpdateUserInput,
): Promise<{ user: UserSummary }> {
  return apiRequest<{ user: UserSummary }>(`/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function changeUserStatus(
  userId: number | string,
  isActive: boolean,
): Promise<{ user: { id: number; is_active: boolean; revoked_sessions_count: number } }> {
  return apiRequest<{
    user: { id: number; is_active: boolean; revoked_sessions_count: number };
  }>(`/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ is_active: isActive }),
  });
}

export function resetUserPassword(
  userId: number | string,
  newPassword: string,
): Promise<{ updated: boolean; revoked_sessions_count: number }> {
  return apiRequest<{ updated: boolean; revoked_sessions_count: number }>(
    `/users/${userId}/reset-password`,
    {
      method: "POST",
      body: JSON.stringify({ new_password: newPassword }),
    },
  );
}

export function revokeUserSessions(
  userId: number | string,
): Promise<{ revoked: boolean; revoked_sessions_count: number }> {
  return apiRequest<{ revoked: boolean; revoked_sessions_count: number }>(
    `/users/${userId}/revoke-sessions`,
    {
      method: "POST",
    },
  );
}

export function fetchBranchOptions(): Promise<{ data: BranchOption[] }> {
  return apiRequest<{ data: BranchOption[] }>("/branches?limit=100", {
    method: "GET",
  });
}
