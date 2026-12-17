import { Router } from "express";

import { createHealthRouter } from "./health.route.js";
import { createDebugRouter } from "./debug.route.js";

/**
 * Gắn mọi router con dưới tiền tố `/api` (theo docs/api.md Mục 1.1).
 *
 * Chỉ ráp route — không chứa luật nghiệp vụ, không chứa SQL.
 * @param {{ healthService?: object, appEnv?: string, stagingDebugToken?: string }} deps
 *   các service đã khởi tạo (được tiêm từ `app.js`) + cấu hình cho route debug.
 */
export function createApiRouter(deps = {}) {
  const router = Router();

  router.use("/health", createHealthRouter(deps));

  // Chỉ gắn khi APP_ENV = staging và có STAGING_DEBUG_TOKEN (xem debug.route.js).
  router.use(
    "/debug",
    createDebugRouter({ appEnv: deps.appEnv, stagingDebugToken: deps.stagingDebugToken }),
  );

  return router;
}

export default createApiRouter;
