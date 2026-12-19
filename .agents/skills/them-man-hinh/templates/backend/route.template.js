/**
 * Template Route — Đặt tại `src/api/routes/<domain>.route.js`
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Quy ước bắt buộc:
 *  - KHÔNG viết SQL, KHÔNG gọi `res.status(4xx/5xx)` trực tiếp — mọi lỗi đẩy qua `next(err)` về `loi.js`.
 *  - Khai báo route tĩnh (ví dụ `/options`) TRƯỚC route `/:id`.
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { validateBody, validateQuery } from "../middlewares/validate.js";

const listQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    q: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createBodySchema = z
  .object({
    branch_id: z.coerce.number().int().positive(),
    name: z.string().trim().min(1).max(150),
    amount_vnd: z.number().int().nonnegative(),
  })
  .strict();

export function createDomainRouter({ domainService, authn, authz }) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles([ROLES.ADMIN, ROLES.SALE_CSKH], { entityType: "<table_name>" }),
    validateQuery(listQuerySchema),
    async (req, res, next) => {
      try {
        const result = await domainService.listItems({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            q: req.query.q ?? null,
            page: req.query.page,
            limit: req.query.limit,
          },
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/",
    authn,
    authz.requireRoles([ROLES.ADMIN], { entityType: "<table_name>" }),
    validateBody(createBodySchema),
    async (req, res, next) => {
      try {
        const created = await domainService.createItem({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
