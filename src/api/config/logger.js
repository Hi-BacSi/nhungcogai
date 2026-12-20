import pino from "pino";

/**
 * logger.js — Log có cấu trúc (JSON) cho toàn bộ `src/api`.
 *
 * - Mọi dòng log là JSON một dòng: dễ đọc bằng máy, đẩy thẳng vào Docker log
 *   (`json-file` + `max-size`/`max-file` trong docker-compose.staging.yml).
 * - `redact` tự che cookie, header Authorization và các trường nhạy cảm:
 *   ADR 002 đặt Access JWT trong cookie `HttpOnly` nên cookie luôn bị che,
 *   đồng thời che sẵn `Authorization` cho đường App Mobile sau này.
 * - Che cả số điện thoại khách (Nghị định 13/2023/NĐ-CP): `phone`, `customer_phone`
 *   và `customer_phone_snapshot` — cả dạng phẳng lẫn lồng một cấp.
 */

const REDACT_PATHS = [
  "req.headers.cookie",
  "req.headers.authorization",
  "headers.cookie",
  "headers.authorization",
  "cookie",
  "authorization",
  "password",
  "token",
  "secret",
  "*.password",
  "*.token",
  "*.secret",
  "phone",
  "*.phone",
  "customer_phone",
  "*.customer_phone",
  "customer_phone_snapshot",
  "*.customer_phone_snapshot",
];

/**
 * Bỏ query string khỏi URL trước khi ghi log / audit / gửi Sentry.
 *
 * Lý do: `GET /api/customers?q=0909888777` đưa SĐT khách vào `req.originalUrl`,
 * mà SĐT là dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP — không được ghi vào
 * log, Sentry hay bảng `audit_logs` (append-only, không xóa được).
 *
 * @param {unknown} url
 * @returns {string} path không kèm `?query`
 */
export function stripQueryString(url) {
  if (typeof url !== "string" || url === "") return "";
  const queryIndex = url.indexOf("?");
  return queryIndex === -1 ? url : url.slice(0, queryIndex);
}

const BASE_OPTIONS = Object.freeze({
  redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label) => ({ level: label }),
  },
});

/**
 * Tạo logger riêng (dùng khi cần tiêm cấu hình khác, ví dụ trong test).
 * @param {{
 *   level?: string,
 *   env?: string,
 *   service?: string,
 *   destination?: import("node:stream").Writable,
 * }} [options] `destination` cho phép test ghi log vào bộ đệm để kiểm tra che dữ liệu
 */
export function createLogger(options = {}) {
  const level =
    options.level || process.env.LOG_LEVEL || (process.env.NODE_ENV === "test" ? "silent" : "info");

  const pinoOptions = {
    ...BASE_OPTIONS,
    level,
    base: {
      service: options.service ?? "api",
      env: options.env ?? process.env.APP_ENV ?? "development",
    },
  };

  return options.destination ? pino(pinoOptions, options.destination) : pino(pinoOptions);
}

/** Logger dùng chung của tiến trình API. */
export const logger = createLogger();

export default logger;
