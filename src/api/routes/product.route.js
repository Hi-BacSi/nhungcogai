/**
 * routes/product.route.js — Danh mục sản phẩm & combo (UC-02, UC-09, SCR-02).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Route tĩnh `/options` phải khai báo TRƯỚC các route có `/:id`.
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";

const PRODUCT_OPTION_ROLES = [
  ROLES.ADMIN,
  ROLES.SALE_CSKH,
  ROLES.BRANCH_OPS,
  ROLES.ACCOUNTANT,
];
const PRODUCT_READ_ROLES = [ROLES.ADMIN, ROLES.SALE_CSKH, ROLES.ACCOUNTANT];
const ADMIN_ONLY_ROLES = [ROLES.ADMIN];

const ALLOWED_SORT_FIELDS = new Set([
  "name",
  "shelf_life_days",
  "unit_sale_price_vnd",
  "unit_ref_cost_vnd",
  "status",
  "created_at",
  "updated_at",
]);
const ALLOWED_RETURN_FIELDS = new Set([
  "id",
  "name",
  "shelf_life_days",
  "expiring_soon_days",
  "unit_sale_price_vnd",
  "unit_ref_cost_vnd",
  "status",
  "is_loyalty_eligible",
  "combos",
  "created_at",
  "updated_at",
]);

function parseSort(raw) {
  if (!raw) return { sortBy: "created_at", sortDir: "DESC" };
  const text = String(raw).trim();
  if (text.startsWith("-")) {
    const col = text.slice(1);
    if (!ALLOWED_SORT_FIELDS.has(col)) return null;
    return { sortBy: col, sortDir: "DESC" };
  }
  const [col, dirRaw] = text.split(":");
  if (!ALLOWED_SORT_FIELDS.has(col)) return null;
  if (!dirRaw) return { sortBy: col, sortDir: "ASC" };
  const dir = dirRaw.toUpperCase();
  if (dir !== "ASC" && dir !== "DESC") return null;
  return { sortBy: col, sortDir: dir };
}

const idParamSchema = z.object({
  id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number),
});

const listProductsQuerySchema = z
  .object({
    q: z.string().trim().max(150).optional(),
    status: z.enum(["ACTIVE", "DISCONTINUED"]).optional(),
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

const createProductBodySchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    shelf_life_days: z.number().int(),
    expiring_soon_days: z.number().int().optional(),
    unit_sale_price_vnd: z.number().int(),
    unit_ref_cost_vnd: z.number().int(),
    is_loyalty_eligible: z.boolean().optional(),
  })
  .strict();

const updateProductBodySchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    shelf_life_days: z.number().int().optional(),
    expiring_soon_days: z.number().int().optional(),
    unit_sale_price_vnd: z.number().int().optional(),
    unit_ref_cost_vnd: z.number().int().optional(),
    is_loyalty_eligible: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, "Cần ít nhất 1 trường để cập nhật.");

const updateProductStatusBodySchema = z
  .object({
    status: z.enum(["ACTIVE", "DISCONTINUED"]),
  })
  .strict();

const createComboBodySchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    paid_quantity: z.number().int(),
    bonus_quantity: z.number().int(),
    combo_price_vnd: z.number().int(),
    is_active: z.boolean().optional(),
  })
  .strict();

const updateComboBodySchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    paid_quantity: z.number().int().optional(),
    bonus_quantity: z.number().int().optional(),
    combo_price_vnd: z.number().int().optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, "Cần ít nhất 1 trường để cập nhật.");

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
    "/",
    authn,
    authz.requireRoles(PRODUCT_READ_ROLES, { entityType: "products" }),
    validateQuery(listProductsQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "created_at", sortDir: "DESC" };
        const result = await productService.listProducts({
          authUser: req.user,
          query: {
            q: req.query.q ?? null,
            status: req.query.status ?? null,
            sortBy: sort.sortBy,
            sortDir: sort.sortDir,
            fields: req.query.fields ?? null,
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

  router.get(
    "/options",
    authn,
    authz.requireRoles(PRODUCT_OPTION_ROLES, { entityType: "products" }),
    async (req, res, next) => {
      try {
        const result = await productService.listProductOptions(req.user);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/",
    authn,
    authz.requireRoles(ADMIN_ONLY_ROLES, { entityType: "products" }),
    validateBody(createProductBodySchema),
    async (req, res, next) => {
      try {
        const created = await productService.createProduct({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    "/:id",
    authn,
    authz.requireRoles(ADMIN_ONLY_ROLES, { entityType: "products" }),
    validateParams(idParamSchema),
    validateBody(updateProductBodySchema),
    async (req, res, next) => {
      try {
        const updated = await productService.updateProduct({
          authUser: req.user,
          productId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    "/:id/status",
    authn,
    authz.requireRoles(ADMIN_ONLY_ROLES, { entityType: "products" }),
    validateParams(idParamSchema),
    validateBody(updateProductStatusBodySchema),
    async (req, res, next) => {
      try {
        const result = await productService.updateProductStatus({
          authUser: req.user,
          productId: req.params.id,
          status: req.body.status,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/combos",
    authn,
    authz.requireRoles(ADMIN_ONLY_ROLES, { entityType: "product_combos" }),
    validateParams(idParamSchema),
    validateBody(createComboBodySchema),
    async (req, res, next) => {
      try {
        const created = await productService.createCombo({
          authUser: req.user,
          productId: req.params.id,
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

/**
 * Tạo router `/api/combos` (lồng nông theo docs/api.md Mục 3.2).
 */
export function createComboRouter({ productService, authn, authz }) {
  const router = Router();

  router.patch(
    "/:id",
    authn,
    authz.requireRoles(ADMIN_ONLY_ROLES, { entityType: "product_combos" }),
    validateParams(idParamSchema),
    validateBody(updateComboBodySchema),
    async (req, res, next) => {
      try {
        const updated = await productService.updateCombo({
          authUser: req.user,
          comboId: req.params.id,
          payload: req.body,
        });
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createProductRouter;
