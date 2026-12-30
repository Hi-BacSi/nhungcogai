/**
 * routes/ingredient.route.js — Endpoint Kho nguyên liệu (UC-38, SCR-19).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Mount trên `/api/ingredients`, `/api/ingredient-receipts`, `/api/ingredient-stock`.
 */

import { Router } from "express";
import { z } from "zod";

import { parseSort as parseSortWith } from "../lib/query-helpers.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";
import {
  ADMIN_ONLY_ROLES,
  IDENTITY_READ_ROLES,
  INGREDIENT_ALLOWED_FIELDS,
  INGREDIENT_STOCK_READ_ROLES,
  INGREDIENT_STOCK_WRITE_ROLES,
  RECEIPT_ALLOWED_FIELDS,
  RECEIPT_SORT_FIELDS,
} from "../services/ingredient.service.js";

const idParamSchema = z
  .object({ id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number) })
  .strict();

function parseSort(raw) {
  return parseSortWith(raw, RECEIPT_SORT_FIELDS, {
    sortBy: "received_date",
    sortDir: "DESC",
  });
}

function makeFieldsQuery(allowedSet) {
  return z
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
      (list) => list.length > 0 && list.every((item) => allowedSet.has(item)),
      "Danh sách trường trả về không hợp lệ.",
    )
    .optional();
}

const listIngredientsQuerySchema = z
  .object({
    q: z.string().trim().max(150).optional(),
    is_active: z.enum(["true", "false"]).transform((val) => val === "true").optional(),
    fields: makeFieldsQuery(INGREDIENT_ALLOWED_FIELDS),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createIngredientBodySchema = z
  .object({
    code: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(150),
    unit: z.string().trim().min(1).max(30),
  })
  .strict();

const updateIngredientBodySchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, "Cần ít nhất 1 trường để cập nhật.");

const listReceiptsQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    ingredient_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    from: z.string().trim().min(1).optional(),
    to: z.string().trim().min(1).optional(),
    sort: z
      .string()
      .trim()
      .min(1)
      .refine((val) => parseSort(val) !== null, "Cột sắp xếp không nằm trong danh sách trắng.")
      .optional(),
    fields: makeFieldsQuery(RECEIPT_ALLOWED_FIELDS),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createReceiptBodySchema = z
  .object({
    branch_id: z.number().int().positive().optional(),
    ingredient_id: z.number().int().positive(),
    received_date: z.string().trim().min(1),
    quantity_received: z.number(),
    unit_cost_vnd: z.number().int(),
    funding_source: z.enum(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"]).optional(),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]).optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

const updateReceiptBodySchema = z
  .object({
    ingredient_id: z.number().int().positive().optional(),
    received_date: z.string().trim().min(1).optional(),
    quantity_received: z.number().optional(),
    unit_cost_vnd: z.number().int().optional(),
    funding_source: z.enum(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET"]).optional(),
    payment_channel: z.enum(["CASH", "BANK_TRANSFER"]).optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, "Cần ít nhất 1 trường để cập nhật.");

const listStockQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    ingredient_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
  })
  .strict();

const adjustStockBodySchema = z
  .object({
    branch_id: z.number().int().positive().optional(),
    ingredient_id: z.number().int().positive(),
    actual_quantity: z.number(),
    reason: z.string().optional(),
    ingredient_receipt_id: z.number().int().positive().optional(),
    unit_cost_vnd: z.number().int().positive().nullable().optional(),
  })
  .strict();

/** Tạo router `/api/ingredients`. */
export function createIngredientRouter({ ingredientService, authn, authz }) {
  const router = Router();
  const readGuard = authz.requireRoles(IDENTITY_READ_ROLES, { entityType: "ingredients" });
  const adminGuard = authz.requireRoles(ADMIN_ONLY_ROLES, { entityType: "ingredients" });

  router.get("/", authn, readGuard, validateQuery(listIngredientsQuerySchema), async (req, res, next) => {
    try {
      const result = await ingredientService.listIngredients({
        authUser: req.user,
        query: {
          q: req.query.q ?? null,
          isActive: req.query.is_active ?? null,
          fields: req.query.fields ?? null,
          page: req.query.page,
          limit: req.query.limit,
        },
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post("/", authn, adminGuard, validateBody(createIngredientBodySchema), async (req, res, next) => {
    try {
      const created = await ingredientService.createIngredient({
        authUser: req.user,
        payload: req.body,
      });
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/:id",
    authn,
    adminGuard,
    validateParams(idParamSchema),
    validateBody(updateIngredientBodySchema),
    async (req, res, next) => {
      try {
        const updated = await ingredientService.updateIngredient({
          authUser: req.user,
          ingredientId: req.params.id,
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

/** Tạo router `/api/ingredient-receipts`. */
export function createIngredientReceiptRouter({ ingredientService, authn, authz }) {
  const router = Router();
  const readGuard = authz.requireRoles(IDENTITY_READ_ROLES, { entityType: "ingredient_receipts" });
  const writeGuard = authz.requireRoles(INGREDIENT_STOCK_WRITE_ROLES, {
    entityType: "ingredient_receipts",
  });

  // GET danh sách phiếu nhập
  router.get("/", authn, readGuard, validateQuery(listReceiptsQuerySchema), async (req, res, next) => {
    try {
      const result = await ingredientService.listReceipts({
        authUser: req.user,
        query: {
          branchId: req.query.branch_id ?? null,
          ingredientId: req.query.ingredient_id ?? null,
          from: req.query.from ?? null,
          to: req.query.to ?? null,
          sortRaw: req.query.sort ?? null,
          fields: req.query.fields ?? null,
          page: req.query.page,
          limit: req.query.limit,
        },
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // POST tạo phiếu nhập mới
  router.post("/", authn, writeGuard, validateBody(createReceiptBodySchema), async (req, res, next) => {
    try {
      const created = await ingredientService.createReceipt({
        authUser: req.user,
        payload: req.body,
      });
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  // PATCH sửa phiếu nhập
  router.patch(
    "/:id",
    authn,
    writeGuard,
    validateParams(idParamSchema),
    validateBody(updateReceiptBodySchema),
    makeUpdateReceiptHandler(ingredientService),
  );

  // DELETE xóa mềm phiếu nhập
  router.delete(
    "/:id",
    authn,
    writeGuard,
    validateParams(idParamSchema),
    makeDeleteReceiptHandler(ingredientService),
  );

  return router;
}

function makeUpdateReceiptHandler(ingredientService) {
  return async (req, res, next) => {
    try {
      const result = await ingredientService.updateReceipt({
        authUser: req.user,
        receiptId: req.params.id,
        payload: req.body,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}

function makeDeleteReceiptHandler(ingredientService) {
  return async (req, res, next) => {
    try {
      const result = await ingredientService.deleteReceipt({
        authUser: req.user,
        receiptId: req.params.id,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}

/** Tạo router `/api/ingredient-stock`. */
export function createIngredientStockRouter({ ingredientService, authn, authz }) {
  const router = Router();
  const readGuard = authz.requireRoles(INGREDIENT_STOCK_READ_ROLES, {
    entityType: "ingredient_stock",
  });
  const writeGuard = authz.requireRoles(INGREDIENT_STOCK_WRITE_ROLES, {
    entityType: "ingredient_stock_movements",
  });

  router.get("/", authn, readGuard, validateQuery(listStockQuerySchema), async (req, res, next) => {
    try {
      const result = await ingredientService.listStock({
        authUser: req.user,
        query: {
          branchId: req.query.branch_id ?? null,
          ingredientId: req.query.ingredient_id ?? null,
        },
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/adjustments",
    authn,
    writeGuard,
    validateBody(adjustStockBodySchema),
    async (req, res, next) => {
      try {
        const result = await ingredientService.adjustStock({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export default createIngredientRouter;
