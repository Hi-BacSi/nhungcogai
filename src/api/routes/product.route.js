/**
 * routes/product.route.js — Danh mục sản phẩm & combo dùng cho form tạo đơn (UC-09).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Service.
 */

import { Router } from "express";

import { ROLES } from "../config/roles.js";

/**
 * Danh sách vai trò được gọi `/api/products/options` theo `docs/api.md` Mục 2.2:
 * ADMIN, SALE_CSKH (đã lược bỏ giá vốn), BRANCH_OPS, ACCOUNTANT — SHIPPER bị cấm.
 */
const PRODUCT_OPTION_ROLES = [
  ROLES.ADMIN,
  ROLES.SALE_CSKH,
  ROLES.BRANCH_OPS,
  ROLES.ACCOUNTANT,
];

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
    authz.requireRoles(PRODUCT_OPTION_ROLES, { entityType: "products" }),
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
