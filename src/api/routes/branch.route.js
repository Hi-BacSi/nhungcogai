/**
 * routes/branch.route.js — Endpoint danh mục chi nhánh (GET /api/branches, UC-01).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO → Service.
 */

import { Router } from "express";
import { z } from "zod";

import { ALL_ROLES } from "../config/roles.js";
import { parseSort as parseSortWith, pickFields } from "../lib/query-helpers.js";
import { validateQuery } from "../middlewares/validate.js";

const ALLOWED_STATUSES = new Set(["NOT_OPENED", "ACTIVE", "PAUSED"]);
const ALLOWED_SORT_FIELDS = new Set(["code", "name", "created_at"]);
const ALLOWED_RETURN_FIELDS = new Set([
  "id",
  "code",
  "name",
  "address",
  "status",
  "created_at",
  "updated_at",
]);

function parseSort(raw) {
  return parseSortWith(raw, ALLOWED_SORT_FIELDS, { sortBy: "code", sortDir: "ASC" });
}

const listBranchesQuerySchema = z
  .object({
    branch_id: z
      .string()
      .trim()
      .regex(/^[1-9]\d*$/)
      .transform(Number)
      .optional(),
    status: z
      .string()
      .trim()
      .min(1)
      .transform((val) =>
        val
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .refine(
        (list) => list.length > 0 && list.every((item) => ALLOWED_STATUSES.has(item)),
        "Trạng thái chi nhánh không hợp lệ.",
      )
      .optional(),
    sort: z
      .string()
      .trim()
      .min(1)
      .refine((val) => parseSort(val) !== null, "Cột sắp xếp không nằm trong danh sách trắng.")
      .transform((val) => parseSort(val))
      .optional(),
    fields: z
      .string()
      .trim()
      .min(1)
      .transform((val) =>
        val
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .refine(
        (list) => list.length > 0 && list.every((item) => ALLOWED_RETURN_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.",
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

/**
 * Tạo router `/api/branches`.
 * @param {{
 *   branchService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 * }} deps
 */
export function createBranchRouter({ branchService, authn, authz }) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles(ALL_ROLES, { entityType: "branches" }),
    validateQuery(listBranchesQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "code", sortDir: "ASC" };
        const result = await branchService.listBranches({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            statuses: req.query.status ?? [],
            sortBy: sort.sortBy,
            sortDir: sort.sortDir,
            page: req.query.page,
            limit: req.query.limit,
          },
        });
        res.status(200).json({
          data: pickFields(result.data, req.query.fields),
          meta: result.meta,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createBranchRouter;
