/**
 * api/client.ts — Lớp gọi HTTP DÙNG CHUNG duy nhất của frontend.
 *
 * Quy ước (docs/quy-uoc-giao-dien.md Mục 1):
 *  - Mọi request đi qua đây; component/màn hình KHÔNG tự gọi fetch, KHÔNG hardcode URL.
 *  - `api/<nhom>.ts` chỉ chứa hàm gọi HTTP, dùng lại `apiRequest`.
 *  - Xử lý lỗi tập trung: lỗi mạng → APP-001, hết phiên 401 → AUTH-001.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

/** Lỗi đã chuẩn hóa theo khuôn `{ code, message, details }` của docs/bang-ma-loi.md. */
export type ApiErrorBody = {
  code: string;
  message: string;
  details: Array<{ field?: string; issue?: string }>;
};

export class ApiError extends Error {
  code: string;
  details: ApiErrorBody["details"];
  status: number | null;

  constructor(body: ApiErrorBody, status: number | null = null) {
    super(body.message);
    this.name = "ApiError";
    this.code = body.code;
    this.details = body.details ?? [];
    this.status = status;
  }
}

/** Câu tiếng Việt cho lỗi phía trình duyệt (APP-001: không có phản hồi HTTP). */
const NETWORK_ERROR: ApiErrorBody = {
  code: "APP-001",
  message:
    "Mất kết nối mạng. Dữ liệu bạn vừa nhập vẫn được giữ lại, vui lòng thử lại.",
  details: [],
};

/** Câu tiếng Việt khi phiên hết hạn (AUTH-001). */
const SESSION_EXPIRED: ApiErrorBody = {
  code: "AUTH-001",
  message: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại để tiếp tục.",
  details: [],
};

/**
 * Gọi API và trả JSON đã parse.
 * Tự ném `ApiError` đã chuẩn hóa — nơi gọi chỉ cần bắt `err.code`.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
    });
  } catch {
    // Mất mạng / timeout: không có phản hồi HTTP.
    throw new ApiError(NETWORK_ERROR, null);
  }

  if (response.status === 401) {
    // Hết phiên: một chỗ duy nhất xử lý, không lặp lại ở từng màn hình.
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new ApiError(SESSION_EXPIRED, 401);
  }

  const payload = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    const body = (payload ?? {}) as Partial<ApiErrorBody>;
    throw new ApiError(
      {
        code: body.code ?? "APP-000",
        message:
          body.message ?? "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        details: body.details ?? [],
      },
      response.status,
    );
  }

  return payload as T;
}

export default apiRequest;
