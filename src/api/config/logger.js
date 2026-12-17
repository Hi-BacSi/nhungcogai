import pino from "pino";

/**
 * logger.js — Log có cấu trúc (JSON) cho toàn bộ `src/api`.
 *
 * - Mọi dòng log là JSON một dòng: dễ đọc bằng máy, đẩy thẳng vào Docker log
 *   (`json-file` + `max-size`/`max-file` trong docker-compose.staging.yml).
 * - `redact` tự che cookie, header Authorization và các trường nhạy cảm:
 *   ADR 002 đặt Access JWT trong cookie `HttpOnly` nên cookie luôn bị che,
 *   đồng thời che sẵn `Authorization` cho đường App Mobile sau này.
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
];

const BASE_OPTIONS = Object.freeze({
  redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label) => ({ level: label }),
  },
});

/**
 * Tạo logger riêng (dùng khi cần tiêm cấu hình khác, ví dụ trong test).
 * @param {{ level?: string, env?: string, service?: string }} [options]
 */
export function createLogger(options = {}) {
  const level =
    options.level || process.env.LOG_LEVEL || (process.env.NODE_ENV === "test" ? "silent" : "info");

  return pino({
    ...BASE_OPTIONS,
    level,
    base: {
      service: options.service ?? "api",
      env: options.env ?? process.env.APP_ENV ?? "development",
    },
  });
}

/** Logger dùng chung của tiến trình API. */
export const logger = createLogger();

export default logger;
