import { Router } from "express";
import { z } from "zod";
import { fromZodError } from "../loi.js";

/**
 * Route/Controller `health` — TẦNG GIAO TIẾP HTTP.
 *
 * Ranh giới (bắt buộc):
 *  - Chỉ nhận yêu cầu, kiểm tra định dạng DTO, gọi service, trả phản hồi HTTP.
 *  - TUYỆT ĐỐI không chứa luật nghiệp vụ.
 *  - TUYỆT ĐỐI không truy vấn cơ sở dữ liệu (không import pool/repository).
 */

/** DTO cho query string của `GET /api/health`. */
const healthQuerySchema = z
  .object({
    check_db: z.enum(["true", "false"]).optional(),
  })
  .strict();

/**
 * Tạo router với service được tiêm vào.
 * @param {{ healthService: { getHealthStatus: (opts: { checkDb?: boolean }) => Promise<object> } }} deps
 */
export function createHealthRouter({ healthService }) {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      // 1. Kiểm tra định dạng DTO — sai định dạng do `loi.js` dịch thành 400 VAL-001.
      const parsed = healthQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return next(fromZodError(parsed.error));
      }

      // 2. Gọi service — không có SQL, không có luật nghiệp vụ ở đây.
      const result = await healthService.getHealthStatus({
        checkDb: parsed.data.check_db === "true",
      });

      // 3. Trả phản hồi HTTP.
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createHealthRouter;
