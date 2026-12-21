/**
 * routes/loss.route.js — Endpoint hao hụt & xuất không thu tiền UC-07 (v1.1).
 *
 * Thứ tự middleware: AuthN → AuthZ (`requireRoles`) → Validate DTO (Zod `.strict()`) → Service.
 * Mount trên `/api/inventory` → đường dẫn đầy đủ:
 *   GET  /api/inventory/losses
 *   POST /api/inventory/losses
 *   POST /api/inventory/losses/:id/adjustments
 */

import { Router } from "express";
import { z } from "zod";

import { ROLES } from "../config/roles.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.js";

const LOSS_READ_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.BRANCH_OPS];
const LOSS_WRITE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_OPS];

const ALLOWED_SORT_FIELDS = new Set(["recorded_at", "quantity", "total_loss_value_vnd"]);
const ALLOWED_LIST_FIELDS = new Set([
  "id",
  "branch_id",
  "branch_code",
  "branch_name",
  "production_batch_id",
  "batch_code",
  "product_id",
  "product_name",
  "recorded_by_user_id",
  "recorded_by_name",
  "adjustment_of_loss_id",
  "quantity",
  "reason_code",
  "unit_actual_cost_vnd",
  "total_loss_value_vnd",
  "note",
  "recorded_at",
  "created_at",
]);

function isValidCalendarYmd(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms)) return false;
  return new Date(ms).toISOString().slice(0, 10) === value;
}

function parseSort(raw) {
  if (!raw) return { sortBy: "recorded_at", sortDir: "DESC" };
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

const listLossesQuerySchema = z
  .object({
    branch_id: z.string().trim().regex(/^[1-9]\d*$/).transform(Number).optional(),
    reason_code: z
      .enum([
        "EXPIRED_DISPOSAL",
        "CUSTOMER_SAMPLE",
        "INTERNAL_CONSUMPTION",
        "DAMAGED_STORAGE_TRANSIT",
      ])
      .optional(),
    q: z.string().trim().max(100).optional(),
    from: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày bắt đầu phải có dạng YYYY-MM-DD hợp lệ.")
      .optional(),
    to: z
      .string()
      .trim()
      .refine(isValidCalendarYmd, "Ngày kết thúc phải có dạng YYYY-MM-DD hợp lệ.")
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
        (list) => list.length > 0 && list.every((item) => ALLOWED_LIST_FIELDS.has(item)),
        "Danh sách trường trả về không hợp lệ.",
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const recordLossBodySchema = z
  .object({
    production_batch_id: z.number().int(),
    // Để số nguyên <= 0 đi qua schema hình thức vào service ném 422 VAL-003.
    quantity: z.number().int(),
    reason_code: z.string().trim().min(1).max(50),
    note: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (val === "" || val === undefined ? null : val)),
  })
  .strict();

const adjustLossBodySchema = z
  .object({
    // Số âm được phép (hoàn lại tồn); số 0 để service ném 422 VAL-003.
    quantity: z.number().int(),
    reason_code: z.string().trim().min(1).max(50),
    // Không chặn rỗng bằng Zod để service ném 422 BIZ-010 (thiếu lý do điều chỉnh).
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

const idParamSchema = z
  .object({
    id: z.string().trim().regex(/^[1-9]\d*$/, "ID không hợp lệ.").transform(Number),
  })
  .strict();

/**
 * Tạo router hao hụt (gắn trên `/api/inventory/losses`).
 * @param {{
 *   lossService: object,
 *   authn: import("express").RequestHandler,
 *   authz: { requireRoles: Function },
 * }} deps
 */
export function createLossRouter({ lossService, authn, authz }) {
  const router = Router();

  router.get(
    "/",
    authn,
    authz.requireRoles(LOSS_READ_ROLES, { entityType: "inventory_losses" }),
    validateQuery(listLossesQuerySchema),
    async (req, res, next) => {
      try {
        const sort = req.query.sort ?? { sortBy: "recorded_at", sortDir: "DESC" };
        const result = await lossService.listLosses({
          authUser: req.user,
          query: {
            branchId: req.query.branch_id ?? null,
            reasonCode: req.query.reason_code ?? null,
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
    "/",
    authn,
    authz.requireRoles(LOSS_WRITE_ROLES, { entityType: "inventory_losses" }),
    validateBody(recordLossBodySchema),
    async (req, res, next) => {
      try {
        const created = await lossService.recordLoss({
          authUser: req.user,
          payload: req.body,
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/:id/adjustments",
    authn,
    authz.requireRoles(LOSS_WRITE_ROLES, { entityType: "inventory_losses" }),
    validateParams(idParamSchema),
    validateBody(adjustLossBodySchema),
    async (req, res, next) => {
      try {
        const created = await lossService.adjustLoss({
          authUser: req.user,
          lossId: req.params.id,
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

export default createLossRouter;
