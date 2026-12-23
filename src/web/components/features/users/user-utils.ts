"use client";

import type { UserAssignment, UserAssignmentInput } from "@/api/users";

const ROLE_CODES = ["ADMIN", "SALE_CSKH", "BRANCH_OPS", "SHIPPER", "ACCOUNTANT"];

export interface UserDraft {
  full_name: string;
  username: string;
  phone: string;
  password: string;
  assignments: UserAssignmentInput[];
}

export function generateRandomPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;
  const bytes = new Uint32Array(length);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 1e9);
  }
  const chars = [upper[bytes[0] % upper.length], lower[bytes[1] % lower.length], digits[bytes[2] % digits.length]];
  for (let i = 3; i < length; i += 1) chars.push(all[bytes[i] % all.length]);
  const shuffleBytes = new Uint32Array(chars.length);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(shuffleBytes);
  } else {
    for (let i = 0; i < shuffleBytes.length; i += 1) {
      shuffleBytes[i] = Math.floor(Math.random() * 1e9);
    }
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffleBytes[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function formatAssignmentLabel(item: {
  role_name: string;
  scope_type: "GLOBAL" | "BRANCH";
  branch_name?: string | null;
}): string {
  if (item.scope_type === "GLOBAL") return `${item.role_name} · Toàn hệ thống`;
  return `${item.role_name} · ${item.branch_name ?? "Chi nhánh"}`;
}

export function validateUserDraft(draft: UserDraft, isEdit: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.full_name.trim()) errors.full_name = "Vui lòng nhập họ và tên nhân sự.";
  if (!isEdit && !draft.username.trim()) errors.username = "Vui lòng nhập tên đăng nhập.";
  if (!isEdit && draft.password.length < 8) {
    errors.password = "Mật khẩu phải có tối thiểu 8 ký tự.";
  }
  if (draft.phone.trim() && !/^0[0-9]{9}$/.test(draft.phone.trim())) {
    errors.phone = "Số điện thoại chưa đúng định dạng (cần đủ 10 chữ số hợp lệ).";
  }
  if (draft.assignments.length === 0) {
    errors.assignments = "Vui lòng chọn ít nhất 1 chức vụ.";
  }
  return errors;
}

export function assignmentsToInput(assignments: UserAssignment[]): UserAssignmentInput[] {
  return assignments.map((a) => ({
    role_code: a.role_code,
    scope_type: a.scope_type,
    branch_id: a.scope_type === "BRANCH" ? Number(a.branch_id) : null,
  }));
}

export function getAllRoleCodes(): string[] {
  return ROLE_CODES;
}
