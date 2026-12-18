/**
 * routes/customer.route.js — Tra cứu khách hàng cho ô gợi ý khi tạo đơn (UC-09, SCR-06).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → RateLimit → Validate DTO → Service.
 * Lưu ý: `q` cho phép rỗng/ngắn qua Zod để tầng service ném đúng mã `400 VAL-006`
 * ("Vui lòng nhập ít nhất 3 ký tự...").
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { validateQuery } from "../middlewares/validate.js";

const searchCustomerQuerySchema = z
  .object({
    q: z.string().optional().default(""),
  })
  .strict();

/**
 * Tạo router `/api/customers`.
 * @param {{
 *   customerService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 *   customerSearchRateLimiter: import("express").RequestHandler,
 * }} deps
 */
export function createCustomerRouter({
  customerService,
  authn,
  authz,
  customerSearchRateLimiter,
}) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles([ROLES.ADMIN, ROLES.SALE_CSKH], { entityType: "customers" }),
    customerSearchRateLimiter,
    validateQuery(searchCustomerQuerySchema),
    async (req, res, next) => {
      try {
        const result = await customerService.searchCustomers({ q: req.query.q });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createCustomerRouter;
