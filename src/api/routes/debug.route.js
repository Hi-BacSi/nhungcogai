import { timingSafeEqual } from "node:crypto";
import { Router } from "express";

import { AppError } from "../loi.js";

/**
 * debug.route.js — Endpoint bắn lỗi mẫu để kiểm chứng Sentry trên STAGING.
 *
 * Quy tắc an toàn:
 *  - Chỉ gắn route khi `APP_ENV === "staging"` VÀ có `STAGING_DEBUG_TOKEN`.
 *  - Mọi môi trường khác (kể cả `production`) nhận router rỗng ⇒ `404 APP-002`.
 *  - Sai/thiếu `X-Debug-Token` ⇒ `403 AUTH-002`.
 *  - So sánh token bằng `timingSafeEqual` để không lộ thông tin qua thời gian.
 */

/** So sánh 2 chuỗi theo thời gian hằng số. */
function safeEqual(expected, received) {
  const a = Buffer.from(String(expected), "utf8");
  const b = Buffer.from(String(received ?? ""), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * @param {{ appEnv?: string, stagingDebugToken?: string }} [options]
 */
export function createDebugRouter({ appEnv, stagingDebugToken } = {}) {
  const router = Router();

  const enabled = appEnv === "staging" && Boolean(stagingDebugToken);
  if (!enabled) return router;

  router.post("/sentry-test", (req, res, next) => {
    if (!safeEqual(stagingDebugToken, req.headers["x-debug-token"])) {
      next(new AppError("AUTH-002"));
      return;
    }

    // Lỗi có chủ đích: đi qua `errorHandler` ⇒ 500 APP-000 + gửi Sentry.
    next(new Error("Sentry staging smoke test error (cố ý)"));
  });

  return router;
}

export default createDebugRouter;
