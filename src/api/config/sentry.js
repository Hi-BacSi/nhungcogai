import * as Sentry from "@sentry/node";

import { logger, stripQueryString } from "./logger.js";

/**
 * sentry.js — Theo dõi lỗi trên staging/production.
 *
 * Nguyên tắc an toàn:
 *  - Không có `SENTRY_DSN` ⇒ KHÔNG khởi tạo gì (dev/test chạy bình thường).
 *  - `beforeSend` xoá cookie & header Authorization trước khi gửi: ADR 002 đặt
 *    Access JWT trong cookie `HttpOnly`, không được để token rời khỏi hệ thống.
 */

let isInitialized = false;

/**
 * Khởi tạo Sentry từ bộ biến đã kiểm tra (`src/api/config/env.js`).
 * @param {{ SENTRY_DSN?: string, SENTRY_ENVIRONMENT?: string, SENTRY_RELEASE?: string }} env
 * @returns {boolean} đã bật hay chưa
 */
export function initSentry(env = {}) {
  if (isInitialized) return true;
  if (!env.SENTRY_DSN) {
    logger.info("Sentry tắt: chưa cấu hình SENTRY_DSN");
    return false;
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT || "development",
    release: env.SENTRY_RELEASE || undefined,
    // Chỉ gửi lỗi — không gửi breadcrumb chứa dữ liệu người dùng.
    tracesSampleRate: 0,
    beforeSend(event) {
      if (event.request) {
        delete event.request.cookies;
        // Query string có thể chứa SĐT khách (`?q=...`) — bỏ trước khi gửi Sentry.
        delete event.request.query_string;
        if (typeof event.request.url === "string") {
          event.request.url = stripQueryString(event.request.url);
        }
        if (event.request.headers) {
          delete event.request.headers.cookie;
          delete event.request.headers.authorization;
        }
      }
      return event;
    },
  });

  isInitialized = true;
  logger.info({ environment: env.SENTRY_ENVIRONMENT }, "Sentry đã bật");
  return true;
}

/**
 * Gửi một lỗi lên Sentry kèm ngữ cảnh tối thiểu (không kèm payload/cookie).
 * @param {unknown} err
 * @param {{ traceId?: string, code?: string, method?: string, path?: string }} [context]
 */
export function captureApiException(err, context = {}) {
  if (!isInitialized) return;

  Sentry.withScope((scope) => {
    if (context.traceId) scope.setTag("traceId", context.traceId);
    if (context.code) scope.setTag("errorCode", context.code);
    if (context.method) scope.setTag("http.method", context.method);
    if (context.path) {
      scope.setContext("request", {
        method: context.method,
        path: stripQueryString(context.path),
      });
    }
    Sentry.captureException(err);
  });
}

/** Chờ gửi nốt sự kiện đang chờ (dùng khi tắt máy chủ). */
export async function flushSentry(timeoutMs = 2000) {
  if (!isInitialized) return;
  await Sentry.flush(timeoutMs);
}

/** Trạng thái đã bật — hữu ích cho kiểm thử. */
export function isSentryEnabled() {
  return isInitialized;
}
