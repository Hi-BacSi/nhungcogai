/**
 * api/client.ts — Lớp gọi HTTP DÙNG CHUNG duy nhất của frontend.
 *
 * Quy ước (docs/quy-uoc-giao-dien.md Mục 1):
 *  - Mọi request đi qua đây; component/màn hình KHÔNG tự gọi fetch, KHÔNG hardcode URL.
 *  - `api/<nhom>.ts` chỉ chứa hàm gọi HTTP, dùng lại `apiRequest`.
 *  - Xử lý lỗi tập trung: lỗi mạng → APP-001; 401 tự gọi POST /api/auth/refresh
 *    (gom 1 lần duy nhất) rồi thử lại; thất bại mới chuyển /login kèm AUTH-001.
 *  - Mở rộng (Mức B): cho phép caller truyền `skipUnauthorizedRedirect: true` để
 *    việc chuyển /login?reason=expired được báo và trả API error thay vì
 *    tự động rớt qua window.location (dùng cho AdminLayout dò phiên ban đầu).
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

let pendingRefresh: Promise<boolean> | null = null;

function isAuthFlowPath(path: string): boolean {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return normalized === "/auth/login" || normalized === "/auth/refresh";
}

async function performFetch(url: string, options: RequestInit): Promise<Response> {
  try {
    return await fetch(url, {
      ...options,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(NETWORK_ERROR, null);
  }
}

/** Gom mọi lượt refresh 401 đồng thời về một request `POST /api/auth/refresh` duy nhất. */
async function tryRefreshSession(): Promise<boolean> {
  if (!pendingRefresh) {
    pendingRefresh = performFetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        pendingRefresh = null;
      });
  }
  return pendingRefresh;
}

/** Gọi `performFetch`; tự làm mới phiên 1 lần khi gặp `401` (trừ `/auth/login`, `/auth/refresh`). */
async function fetchWithAuthRefresh(
  normalizedPath: string,
  url: string,
  requestOptions: RequestInit,
  skipUnauthorizedRedirect: boolean,
): Promise<Response> {
  let response = await performFetch(url, requestOptions);

  if (response.status === 401 && !isAuthFlowPath(normalizedPath)) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      response = await performFetch(url, requestOptions);
    }
    if (response.status === 401) {
      if (
        !skipUnauthorizedRedirect &&
        typeof window !== "undefined" &&
        window.location.pathname !== "/login"
      ) {
        window.location.href = "/login?reason=expired";
      }
      throw new ApiError(SESSION_EXPIRED, 401);
    }
  }

  return response;
}

/**
 * Gọi API và trả JSON đã parse.
 * Tự động làm mới token khi gặp `401` (ngoại trừ `/auth/login` và `/auth/refresh`)
 * rồi phát lại request gốc đúng 1 lần; luôn ném `ApiError` đã chuẩn hóa.
 *
 * @param skipUnauthorizedRedirect - Khi `true`, lỗi `401` sau khi refresh
 * thất bại sẽ không tự chuyển `/login?reason=expired` mà trả `ApiError(SESSION_EXPIRED, 401)`.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE}${normalizedPath}`;

  const { skipUnauthorizedRedirect = false, ...fetchOptions } = options;
  const response = await fetchWithAuthRefresh(
    normalizedPath,
    url,
    fetchOptions,
    skipUnauthorizedRedirect,
  );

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

function extractFilenameFromDisposition(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/filename="?([^";]+)"?/i);
  return match ? decodeURIComponent(match[1].trim()) : null;
}

/**
 * Gọi API trả tệp nhị phân (CSV/PDF), tự làm mới phiên khi gặp `401`
 * và ném `ApiError` chuẩn khi phản hồi không thành công.
 */
export async function apiDownloadBlob(
  path: string,
  options: ApiRequestOptions = {},
): Promise<{ blob: Blob; filename: string | null; contentType: string }> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE}${normalizedPath}`;
  const { skipUnauthorizedRedirect = false, ...fetchOptions } = options;
  const requestOptions: RequestInit = {
    ...fetchOptions,
    headers: {
      Accept: "*/*",
      ...(fetchOptions.headers ?? {}),
    },
  };

  const response = await fetchWithAuthRefresh(
    normalizedPath,
    url,
    requestOptions,
    skipUnauthorizedRedirect,
  );

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as Partial<ApiErrorBody> | null;
    throw new ApiError(
      {
        code: payload?.code ?? "APP-000",
        message:
          payload?.message ?? "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
        details: payload?.details ?? [],
      },
      response.status,
    );
  }

  const blob = await response.blob();
  return {
    blob,
    filename: extractFilenameFromDisposition(response.headers.get("Content-Disposition")),
    contentType: response.headers.get("Content-Type") ?? "",
  };
}

export default apiRequest;

/** Tùy chọn cho `apiRequest` */
export interface ApiRequestOptions extends RequestInit {
  /**
   * Khi `true`, lỗi `401` sau khi refresh thất bại sẽ không tự chuyển sang
   * `/login?reason=expired` mà chỉ ném `ApiError(SESSION_EXPIRED, 401)` để caller tự xử lý.
   * Dùng cho bước dò phiên lúc mở `/login` hoặc `/don-hang` khi chưa đăng nhập.
   */
  skipUnauthorizedRedirect?: boolean;
}