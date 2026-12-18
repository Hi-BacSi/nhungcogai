"use client";

import { useCallback, useState } from "react";

import { login, logout, getMe, type LoginResponse, type MeResponse } from "../api/auth";
import { ApiError } from "../api/client";

export interface LoginFieldErrors {
  username?: string | null;
  password?: string | null;
}

export interface AuthErrorState {
  code: string;
  message: string;
  lockedUntilText?: string | null;
}

export interface LoadMeOptions {
  /**
   * Khi `true`, lỗi `401` (người dùng thực sự chưa đăng nhập) không hiện lên form.
   * Dùng cho bước dò phiên lúc mở `/login`; các trường hợp hết phiên thật vẫn báo
   * `AUTH-001` qua `showSessionExpired()`.
   */
  silentUnauthorized?: boolean;
}

/** Câu tiếng Việt dùng chung khi phiên đăng nhập đã hết hạn (`AUTH-001`). */
const SESSION_EXPIRED_MESSAGE =
  "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại để tiếp tục.";

/** Định dạng mốc thời gian theo múi giờ Việt Nam (HH:mm DD/MM/YYYY). */
function formatLockedUntil(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/** Chọn đường dẫn mặc định sau khi đăng nhập thành công theo vai trò (SCR-01). */
export function resolveDefaultLandingPath(roles: LoginResponse["roles"]): string {
  const codes = new Set(roles.map((r) => r.role_code));
  if (codes.size === 1 && codes.has("SHIPPER")) {
    return "/giao-hang";
  }
  if (codes.size === 1 && codes.has("ACCOUNTANT")) {
    return "/bao-cao";
  }
  return "/don-hang";
}

/**
 * Hook quản lý trạng thái đăng nhập/phiên làm việc cho SCR-01.
 * Thực hiện kiểm tra tầng frontend (blur/submit) nhưng giữ nguyên dữ liệu khi backend trả lỗi.
 */
export function useAuth() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AuthErrorState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [session, setSession] = useState<LoginResponse | MeResponse | null>(null);

  const validateField = useCallback((field: "username" | "password", value: string) => {
    const trimmed = field === "username" ? value.trim() : value;
    const nextMessage =
      trimmed.length === 0
        ? field === "username"
          ? "Vui lòng nhập tài khoản, số điện thoại hoặc email."
          : "Vui lòng nhập mật khẩu."
        : null;

    setFieldErrors((prev) => ({ ...prev, [field]: nextMessage }));
    return nextMessage === null;
  }, []);

  const submitLogin = useCallback(
    async (username: string, password: string): Promise<LoginResponse | null> => {
      const validUsername = validateField("username", username);
      const validPassword = validateField("password", password);
      if (!validUsername || !validPassword) {
        setError({
          code: "VAL-001",
          message: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        });
        return null;
      }

      setLoading(true);
      setError(null);

      try {
        const result = await login({
          username: username.trim(),
          password,
        });
        setSession(result);
        return result;
      } catch (err) {
        if (err instanceof ApiError) {
          const lockDetail = err.details.find((item) => item.field === "locked_until_at");
          setError({
            code: err.code,
            message: err.message,
            lockedUntilText: formatLockedUntil(lockDetail?.issue),
          });
        } else {
          setError({
            code: "APP-000",
            message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
          });
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [validateField],
  );

  const loadMe = useCallback(async (options: LoadMeOptions = {}) => {
    const { silentUnauthorized = false } = options;
    setLoading(true);
    if (!silentUnauthorized) {
      setError(null);
    }
    try {
      const me = await getMe();
      setSession(me);
      return me;
    } catch (err) {
      if (err instanceof ApiError) {
        const isUnauthorized = err.status === 401 || err.code === "AUTH-001";
        if (!(silentUnauthorized && isUnauthorized)) {
          setError({ code: err.code, message: err.message });
        }
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /** Hiện đúng câu `AUTH-001` khi bị đẩy về `/login` do phiên đã hết hạn. */
  const showSessionExpired = useCallback(() => {
    setError({
      code: "AUTH-001",
      message: SESSION_EXPIRED_MESSAGE,
    });
  }, []);

  const signOut = useCallback(async () => {
    setLoading(true);
    try {
      await logout();
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    fieldErrors,
    session,
    validateField,
    submitLogin,
    loadMe,
    showSessionExpired,
    signOut,
  };
}
