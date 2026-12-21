/**
 * lib/api-error.ts — Chuẩn hóa lỗi API -> thông báo UI dùng chung toàn frontend.
 *
 * Câu `message` giữ nguyên văn từ `docs/bang-ma-loi.md`.
 */

import { ApiError } from "@/api/client";

export interface UiActionError {
  code: string | null;
  message: string;
}

export interface MappedApiError {
  general: UiActionError;
  fieldErrors: Record<string, string>;
}

export const GENERIC_SERVER_ERROR: UiActionError = {
  code: "APP-000",
  message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
};

/** Chuẩn hóa lỗi bất kỳ thành `{ code, message }` cho banner lỗi / `StateView`. */
export function toUiErrorState(err: unknown): UiActionError {
  if (err instanceof ApiError) {
    return { code: err.code, message: err.message };
  }
  return { ...GENERIC_SERVER_ERROR };
}

/** Chuẩn hóa lỗi với câu dự phòng tùy biến (`code: null` khi không phải `ApiError`). */
export function toUiErrorWithFallback(
  err: unknown,
  fallbackMessage: string,
): UiActionError {
  if (err instanceof ApiError) {
    return { code: err.code, message: err.message };
  }
  return { code: null, message: fallbackMessage };
}

/** Chuẩn hóa lỗi API thành thông báo chung + lỗi theo từng trường (`details[].field`). */
export function mapApiError(err: unknown): MappedApiError {
  if (err instanceof ApiError) {
    const fieldErrors: Record<string, string> = {};
    for (const detail of err.details ?? []) {
      if (detail.field && !fieldErrors[detail.field]) {
        fieldErrors[detail.field] = err.message;
      }
    }
    return {
      general: { code: err.code, message: err.message },
      fieldErrors,
    };
  }
  return {
    general: { ...GENERIC_SERVER_ERROR },
    fieldErrors: {},
  };
}

/** Chuẩn hóa lỗi API cho dialog / form nhiều trường có kèm `field` cụ thể. */
export function mapApiFieldError(err: unknown): {
  general: UiActionError;
  fieldErrors: Record<string, string>;
  field?: string;
} {
  if (err instanceof ApiError) {
    const field = err.details?.[0]?.field;
    const mapped = mapApiError(err);
    return { ...mapped, field };
  }
  return {
    general: { ...GENERIC_SERVER_ERROR },
    fieldErrors: {},
  };
}
