import { Router } from "express";
import { createHealthRouter } from "./health.route.js";

/**
 * Gắn mọi router con dưới tiền tố `/api` (theo docs/api.md Mục 1.1).
 *
 * Chỉ ráp route — không chứa luật nghiệp vụ, không chứa SQL.
 * @param {object} deps các service đã khởi tạo (được tiêm từ `app.js`)
 */
export function createApiRouter(deps) {
  const router = Router();

  router.use("/health", createHealthRouter(deps));

  return router;
}

export default createApiRouter;
