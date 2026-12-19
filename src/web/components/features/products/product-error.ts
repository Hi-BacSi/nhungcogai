import { ApiError } from "@/api/client";

export interface UiActionError {
  code: string | null;
  message: string;
}

export interface MappedProductError {
  general: UiActionError;
  fieldErrors: Record<string, string>;
}

/** Chuẩn hóa lỗi API thành thông báo chung + lỗi theo từng trường (details[].field). */
export function mapProductApiError(err: unknown): MappedProductError {
  if (err instanceof ApiError) {
    const fieldErrors: Record<string, string> = {};
    for (const detail of err.details) {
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
    general: {
      code: "APP-000",
      message: "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
    },
    fieldErrors: {},
  };
}
