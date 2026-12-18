/**
 * routes/product.route.js — Danh mục sản phẩm & combo dùng cho form tạo đơn (UC-09).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Service.
 */

import { Router } from "express";

import { ALL_ROLES } from "../config/roles.js";

/**
 * Tạo router `/api/products`.
 * @param {{
 *   productService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 * }} deps
 */
export function createProductRouter({ productService, authn, authz }) {
  const router = Router();

  router.get(
    "/options",
    authn,
    authz.requireRoles(ALL_ROLES, { entityType: "products" }),
    async (_req, res, next) => {
      try {
        const result = await productService.listProductOptions();
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createProductRouter;
