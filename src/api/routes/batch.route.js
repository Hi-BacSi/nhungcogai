/**
 * routes/batch.route.js — Endpoint Ghi nhận mẻ nấu & nhập lô UC-04 (`docs/api.md` Mục 2.3).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Chỉ kiểm tra hình thức DTO ở đây; mọi luật nghiệp vụ (`VAL-003`, `VAL-004`, `VAL-005`,
 * `BIZ-003`, `BIZ-024`, `BIZ-026`) nằm hoàn toàn trong `batchService`.
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { isValidCalendarYmd } from "../lib/date-vn.js";
import { parseSort as parseSortWith } from "../lib/query-helpers.js";
import { validateBody, validateQuery } from "../middlewares/validate.js";

const BATCH_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const BATCH_WRITE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];
const BATCH_PREVIEW_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];

const ALLOWED_SORT_FIELDS = new Set(["expires_at", "cooked_date", "batch_code"]);

const ALLOWED_LIST_FIELDS = new Set([
  "id", "branch_id", "branch_code", "branch_name", "product_id", "product_name",
  "shelf_life_days", "created_by_user_id", "created_by_name", "batch_code",
  "cooked_date", "expires_at", "initial_quantity", "remaining_quantity",
  "ingredient_cost_vnd", "unit_actual_cost_vnd", "funding_source", "purchase_note",
  "recipe_id", "ingredient_cost_source", "ingredients", "created_at", "updated_at",
]);

function parseSort(raw) {
  return parseSortWith(raw, ALLOWED_SORT_FIELDS, { sortBy: "cooked_date", sortDir: "DESC" });
}

const listBatchesQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    product_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    q: z.string().trim().max(100).optional(),
    from: z.string().trim().refine(isValidCalendarYmd, "Ngày bắt đầu phải có dạng YYYY-MM-DD hợp lệ.").optional(),
    to: z.string().trim().refine(isValidCalendarYmd, "Ngày kết thúc phải có dạng YYYY-MM-DD hợp lệ.").optional(),
    sort: z.string().trim().min(1)
      .refine((val) => parseSort(val) !== null, "Cột sắp xếp không nằm trong danh sách trắng.")
      .transform((val) => parseSort(val)).optional(),
    fields: z.string().trim().min(1)
      .transform((val) => val.split(",").map((item) => item.trim()).filter(Boolean))
      .refine((list) => list.length > 0 && list.every((item) => ALLOWED_LIST_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.").optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const ingredientUsageSchema = z
  .object({
    ingredient_id: z.number().int().positive(),
    quantity: z.number(),
  })
  .strict();

const createBatchBodySchema = z
  .object({
    branch_id: z.number().int().positive().optional(),
    product_id: z.number().int().positive(),
    cooked_date: z.string().trim().refine(isValidCalendarYmd, "Ngày nấu phải có dạng YYYY-MM-DD hợp lệ."),
    // Để số nguyên <= 0 đi qua schema hình thức sang service ném 422 VAL-003 (400 vs 422).
    initial_quantity: z.number().int(),
    ingredient_cost_source: z.enum(["MANUAL", "RECIPE"]).default("MANUAL"),
    recipe_id: z.number().int().positive().optional(),
    ingredient_usage: z.array(ingredientUsageSchema).optional(),
    ingredient_cost_vnd: z.number().int().optional(),
    funding_source: z.enum(["BRANCH_FUND", "EXTERNAL_OUT_OF_POCKET", "INGREDIENT_STOCK"]).optional(),
    purchase_note: z.string().trim().max(500).nullable().optional()
      .transform((val) => (val === "" ? null : val ?? null)),
  })
  .strict()
  .superRefine((obj, ctx) => {
    if (obj.ingredient_cost_source !== "RECIPE" && obj.ingredient_cost_vnd === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ingredient_cost_vnd"], message: "Thiếu chi phí nguyên liệu." });
    }
  });

const recipePreviewBodySchema = z
  .object({
    branch_id: z.number().int().positive().optional(),
    product_id: z.number().int().positive(),
    initial_quantity: z.number().int(),
    overrides: z.array(ingredientUsageSchema).optional(),
  })
  .strict();

/** Tạo router `/api/batches`. */
export function createBatchRouter({ batchService, authn, authz }) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles(BATCH_READ_ROLES, { entityType: "production_batches" }),
    validateQuery(listBatchesQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "cooked_date", sortDir: "DESC" };
        const result = await batchService.listBatches({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            productId: req.query.product_id ?? null,
            q: req.query.q ?? null,
            from: req.query.from ?? null,
            to: req.query.to ?? null,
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

  router.post(
    "/recipe-preview",
    authn,
    authz.requireRoles(BATCH_PREVIEW_ROLES, { entityType: "production_batches" }),
    validateBody(recipePreviewBodySchema),
    async (req, res, next) => {
      try {
        const preview = await batchService.recipePreview({
          authUser: req.user,
          payload: req.body,
        });
        res.status(200).json(preview);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/",
    authn,
    authz.requireRoles(BATCH_WRITE_ROLES, { entityType: "production_batches" }),
    validateBody(createBatchBodySchema),
    async (req, res, next) => {
      try {
        const created = await batchService.createBatch({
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

export default createBatchRouter;
