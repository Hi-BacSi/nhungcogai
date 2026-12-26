/**
 * routes/recipe.route.js — Endpoint Định mức công thức (UC-39, SCR-20).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Mount trên `/api/recipes`.
 */

import { Router } from "express";
import { z } from "zod";

import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";
import { RECIPE_READ_ROLES, RECIPE_WRITE_ROLES } from "../services/recipe.service.js";

const idParamSchema = z
  .object({ id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number) })
  .strict();

const listRecipesQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    product_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    is_active: z.enum(["true", "false"]).transform((val) => val === "true").optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const recipeItemSchema = z
  .object({
    ingredient_id: z.number().int().positive(),
    quantity_per_batch: z.number(),
  })
  .strict();

const createRecipeBodySchema = z
  .object({
    branch_id: z.number().int().positive(),
    product_id: z.number().int().positive(),
    name: z.string().trim().min(1).max(150),
    standard_output_quantity: z.number().int().optional(),
    items: z.array(recipeItemSchema),
  })
  .strict();

const updateRecipeBodySchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    standard_output_quantity: z.number().int().optional(),
    items: z.array(recipeItemSchema).optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, "Cần ít nhất 1 trường để cập nhật.");

/** Tạo router `/api/recipes`. */
export function createRecipeRouter({ recipeService, authn, authz }) {
  const router = Router();
  const readGuard = authz.requireRoles(RECIPE_READ_ROLES, { entityType: "product_recipes" });
  const writeGuard = authz.requireRoles(RECIPE_WRITE_ROLES, { entityType: "product_recipes" });

  router.get("/", authn, readGuard, validateQuery(listRecipesQuerySchema), async (req, res, next) => {
    try {
      const result = await recipeService.listRecipes({
        authUser: req.user,
        query: {
          branchId: req.query.branch_id ?? null,
          productId: req.query.product_id ?? null,
          isActive: req.query.is_active ?? null,
          page: req.query.page,
          limit: req.query.limit,
        },
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post("/", authn, writeGuard, validateBody(createRecipeBodySchema), async (req, res, next) => {
    try {
      const created = await recipeService.createRecipe({
        authUser: req.user,
        payload: req.body,
      });
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/:id",
    authn,
    readGuard,
    validateParams(idParamSchema),
    async (req, res, next) => {
      try {
        const result = await recipeService.getRecipeById({
          authUser: req.user,
          recipeId: req.params.id,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    "/:id",
    authn,
    writeGuard,
    validateParams(idParamSchema),
    validateBody(updateRecipeBodySchema),
    async (req, res, next) => {
      try {
        const updated = await recipeService.updateRecipe({
          authUser: req.user,
          recipeId: req.params.id,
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

export default createRecipeRouter;
