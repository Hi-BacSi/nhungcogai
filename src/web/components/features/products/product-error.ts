import {
  mapApiError,
  type MappedApiError,
  type UiActionError,
} from "@/lib/api-error";

export type MappedProductError = MappedApiError;
export type { UiActionError };

/** Re-export tương thích ngược — nguồn chính nằm tại `@/lib/api-error`. */
export const mapProductApiError = mapApiError;
